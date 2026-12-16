import { NextResponse } from "next/server";
import {
  readClasses,
  readTopics,
  readUsers,
  withDbLock,
  writeClasses,
  writeTopics,
  writeUsers,
} from "@/lib/db";
import { getSessionMssv, toPublicUser } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const key = decodeURIComponent(id).trim();
    if (!key) {
      return NextResponse.json(
        { error: "Thiếu mã lớp cần tìm." },
        { status: 400 }
      );
    }

    const result = await withDbLock(async () => {
      const [classes, topics] = await Promise.all([readClasses(), readTopics()]);
      const classroom = classes.find(
        (c) =>
          c.id === key || c.code.toUpperCase() === key.toUpperCase()
      );
      if (!classroom) {
        return null;
      }

      const classTopics = topics.filter((t) => t.classId === classroom.id);
      return { classroom, topics: classTopics };
    });

    if (!result) {
      return NextResponse.json(
        { error: `Không tìm thấy lớp học với mã "${key.toUpperCase()}".` },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        classroom: result.classroom,
        topics: result.topics,
        meta: {
          totalTopics: result.topics.length,
          maxTopics: result.classroom.maxTopics,
          maxMembersPerTopic: result.classroom.maxMembersPerTopic,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("GET /api/classes/[id] error:", error);
    return NextResponse.json(
      { error: "Đã xảy ra lỗi khi tải thông tin lớp học." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const mssv = await getSessionMssv();
    if (!mssv) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập để sửa thông tin lớp." },
        { status: 401 }
      );
    }

    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Dữ liệu cập nhật lớp không hợp lệ." },
        { status: 400 }
      );
    }

    const code = String(body.code ?? "")
      .trim()
      .toUpperCase();
    const name = String(body.name ?? "").trim();
    const description = String(body.description ?? "").trim();
    const maxTopics = Number(body.maxTopics);
    const maxMembersPerTopic = Number(body.maxMembersPerTopic);

    if (!code || !/^[A-Z0-9_-]{2,24}$/.test(code)) {
      return NextResponse.json(
        {
          error:
            "Mã lớp phải từ 2–24 ký tự, chỉ gồm chữ cái, chữ số, dấu gạch ngang hoặc gạch dưới.",
        },
        { status: 400 }
      );
    }

    if (name.length < 3 || name.length > 120) {
      return NextResponse.json(
        { error: "Tên lớp phải từ 3 đến 120 ký tự." },
        { status: 400 }
      );
    }

    if (description.length > 500) {
      return NextResponse.json(
        { error: "Mô tả lớp không được vượt quá 500 ký tự." },
        { status: 400 }
      );
    }

    if (!Number.isInteger(maxTopics) || maxTopics < 1 || maxTopics > 100) {
      return NextResponse.json(
        { error: "Số lượng đề tài tối đa phải từ 1 đến 100." },
        { status: 400 }
      );
    }

    if (
      !Number.isInteger(maxMembersPerTopic) ||
      maxMembersPerTopic < 1 ||
      maxMembersPerTopic > 100
    ) {
      return NextResponse.json(
        { error: "Số thành viên tối đa mỗi đề tài phải từ 1 đến 100." },
        { status: 400 }
      );
    }

    const result = await withDbLock(async () => {
      const [classes, topics] = await Promise.all([readClasses(), readTopics()]);

      const classIndex = classes.findIndex((c) => c.id === id);
      if (classIndex === -1) {
        return { error: "Không tìm thấy lớp học.", status: 404 as const };
      }

      const classroom = classes[classIndex];
      if (classroom.creatorMssv !== mssv) {
        return {
          error: "Chỉ người tạo lớp mới có quyền chỉnh sửa lớp học này.",
          status: 403 as const,
        };
      }

      const duplicateCode = classes.some(
        (c) => c.id !== id && c.code.toUpperCase() === code
      );
      if (duplicateCode) {
        return {
          error: `Mã lớp "${code}" đã được sử dụng bởi lớp khác.`,
          status: 409 as const,
        };
      }

      const classTopics = topics.filter((t) => t.classId === id);
      if (maxTopics < classTopics.length) {
        return {
          error: `Lớp hiện đã có ${classTopics.length} đề tài, không thể đặt giới hạn thấp hơn.`,
          status: 400 as const,
        };
      }

      const highestMembers = classTopics.reduce(
        (max, t) => Math.max(max, t.members.length),
        0
      );
      if (maxMembersPerTopic < highestMembers) {
        return {
          error: `Đề tài đông nhất trong lớp hiện có ${highestMembers} thành viên, không thể đặt giới hạn thấp hơn.`,
          status: 400 as const,
        };
      }

      const updatedClass = {
        ...classroom,
        code,
        name,
        description,
        maxTopics,
        maxMembersPerTopic,
        updatedAt: new Date().toISOString(),
      };

      const nextClasses = [...classes];
      nextClasses[classIndex] = updatedClass;
      await writeClasses(nextClasses);

      const memberCount = classTopics.reduce((sum, t) => sum + t.members.length, 0);

      return {
        classroom: {
          ...updatedClass,
          topicCount: classTopics.length,
          memberCount,
        },
        status: 200 as const,
      };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json(
      {
        classroom: result.classroom,
        message: "Cập nhật thông tin lớp thành công!",
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("PATCH /api/classes/[id] error:", error);
    return NextResponse.json(
      { error: "Đã xảy ra lỗi hệ thống khi cập nhật lớp." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const mssv = await getSessionMssv();
    if (!mssv) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập để xóa lớp học." },
        { status: 401 }
      );
    }

    const { id } = await context.params;
    const result = await withDbLock(async () => {
      const [users, classes, topics] = await Promise.all([
        readUsers(),
        readClasses(),
        readTopics(),
      ]);

      const userIndex = users.findIndex((u) => u.mssv === mssv);
      if (userIndex === -1) {
        return {
          error: "Tài khoản không tồn tại hoặc phiên đăng nhập đã hết hạn.",
          status: 401 as const,
        };
      }

      const classroom = classes.find((c) => c.id === id);
      if (!classroom) {
        return { error: "Không tìm thấy lớp học.", status: 404 as const };
      }

      if (classroom.creatorMssv !== mssv) {
        return {
          error: "Chỉ người tạo lớp mới có quyền xóa lớp học này.",
          status: 403 as const,
        };
      }

      const nextClasses = classes.filter((c) => c.id !== id);
      const nextTopics = topics.filter((t) => t.classId !== id);
      const nextUsers = users.map((u) => {
        const hasCreated = Boolean(u.createdTopicsByClass[id]);
        const hasJoined = Boolean(u.joinedTopicsByClass[id]);
        if (!hasCreated && !hasJoined) return u;

        const nextCreated = { ...u.createdTopicsByClass };
        const nextJoined = { ...u.joinedTopicsByClass };
        delete nextCreated[id];
        delete nextJoined[id];

        return {
          ...u,
          createdTopicsByClass: nextCreated,
          joinedTopicsByClass: nextJoined,
        };
      });

      await writeClasses(nextClasses);
      await writeTopics(nextTopics);
      await writeUsers(nextUsers);

      return {
        deletedClassId: id,
        deletedName: classroom.name,
        user: toPublicUser(nextUsers[userIndex]),
        status: 200 as const,
      };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json(
      {
        deletedClassId: result.deletedClassId,
        user: result.user,
        message: `Đã xóa lớp "${result.deletedName}" thành công.`,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("DELETE /api/classes/[id] error:", error);
    return NextResponse.json(
      { error: "Đã xảy ra lỗi hệ thống khi xóa lớp." },
      { status: 500 }
    );
  }
}
