import crypto from "crypto";
import { NextResponse } from "next/server";
import {
  ensureDatabaseFiles,
  readClasses,
  readTopics,
  readUsers,
  withDbLock,
  writeTopics,
  writeUsers,
} from "@/lib/db";
import { getSessionMssv, toPublicUser } from "@/lib/auth";
import {
  DEFAULT_MAX_MEMBERS_PER_TOPIC,
  DEFAULT_MAX_TOPICS,
  type Topic,
} from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const classId = searchParams.get("classId")?.trim() || "";
    const classCode = searchParams.get("classCode")?.trim() || "";

    const result = await withDbLock(async () => {
      await ensureDatabaseFiles();
      const [classes, topics] = await Promise.all([readClasses(), readTopics()]);

      if (!classId && !classCode) {
        return {
          classroom: null,
          topics,
          meta: {
            totalTopics: topics.length,
            maxTopics: DEFAULT_MAX_TOPICS,
            maxMembersPerTopic: DEFAULT_MAX_MEMBERS_PER_TOPIC,
          },
        };
      }

      const classroom = classes.find((c) =>
        classId
          ? c.id === classId
          : c.code.toUpperCase() === classCode.toUpperCase()
      );
      if (!classroom) {
        return { error: "Không tìm thấy lớp học.", status: 404 as const };
      }

      const classTopics = topics.filter((t) => t.classId === classroom.id);
      return {
        classroom,
        topics: classTopics,
        meta: {
          totalTopics: classTopics.length,
          maxTopics: classroom.maxTopics,
          maxMembersPerTopic: classroom.maxMembersPerTopic,
        },
      };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    console.error("GET /api/topics error:", error);
    return NextResponse.json(
      { error: "Không thể tải danh sách đề tài." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const mssv = await getSessionMssv();
    if (!mssv) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập để tạo đề tài mới." },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Dữ liệu đề tài không hợp lệ." },
        { status: 400 }
      );
    }

    const classId = String(body.classId ?? "").trim();
    const title = String(body.title ?? "").trim();
    const description = String(body.description ?? "").trim();

    if (!classId) {
      return NextResponse.json(
        { error: "Thiếu thông tin lớp học để tạo đề tài." },
        { status: 400 }
      );
    }

    if (title.length < 3 || title.length > 150) {
      return NextResponse.json(
        { error: "Tên đề tài phải từ 3 đến 150 ký tự." },
        { status: 400 }
      );
    }

    if (description.length > 1000) {
      return NextResponse.json(
        { error: "Mô tả đề tài không được vượt quá 1000 ký tự." },
        { status: 400 }
      );
    }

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

      const classroom = classes.find((c) => c.id === classId);
      if (!classroom) {
        return { error: "Không tìm thấy lớp học.", status: 404 as const };
      }

      const user = users[userIndex];

      // Ràng buộc 1: Mỗi tài khoản chỉ tạo tối đa 1 đề tài trong 1 lớp
      if (user.createdTopicsByClass[classId]) {
        return {
          error:
            "Bạn đã tạo 1 đề tài trong lớp này rồi. Mỗi sinh viên chỉ được tạo tối đa 1 đề tài mỗi lớp.",
          status: 400 as const,
        };
      }

      // Ràng buộc 2: Mỗi tài khoản chỉ đăng ký/tham gia 1 đề tài trong 1 lớp
      if (user.joinedTopicsByClass[classId]) {
        return {
          error:
            "Bạn đang tham gia một đề tài khác trong lớp này. Hãy rời đề tài hiện tại trước khi tạo đề tài mới.",
          status: 400 as const,
        };
      }

      const classTopics = topics.filter((t) => t.classId === classId);

      // Ràng buộc 3: Tổng số đề tài trong lớp không vượt quá giới hạn (mặc định 16)
      if (classTopics.length >= classroom.maxTopics) {
        return {
          error: `Lớp học đã đủ ${classroom.maxTopics} đề tài. Không thể tạo thêm đề tài mới.`,
          status: 400 as const,
        };
      }

      const duplicateTitle = classTopics.some(
        (t) => t.title.trim().toLowerCase() === title.toLowerCase()
      );
      if (duplicateTitle) {
        return {
          error: "Tên đề tài này đã tồn tại trong lớp. Vui lòng chọn tên khác.",
          status: 409 as const,
        };
      }

      const newTopic: Topic = {
        id: crypto.randomUUID(),
        classId: classroom.id,
        title,
        description,
        creatorMssv: user.mssv,
        creatorName: user.name,
        members: [{ mssv: user.mssv, name: user.name }],
        createdAt: new Date().toISOString(),
      };

      const updatedUser = {
        ...user,
        createdTopicsByClass: {
          ...user.createdTopicsByClass,
          [classroom.id]: newTopic.id,
        },
        joinedTopicsByClass: {
          ...user.joinedTopicsByClass,
          [classroom.id]: newTopic.id,
        },
      };

      const nextTopics = [newTopic, ...topics];
      const nextUsers = [...users];
      nextUsers[userIndex] = updatedUser;

      await writeTopics(nextTopics);
      await writeUsers(nextUsers);

      return {
        topic: newTopic,
        user: toPublicUser(updatedUser),
        status: 201 as const,
      };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json(
      {
        topic: result.topic,
        user: result.user,
        message: "Tạo đề tài thành công! Bạn là nhóm trưởng của đề tài này.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/topics error:", error);
    return NextResponse.json(
      { error: "Đã xảy ra lỗi hệ thống khi tạo đề tài." },
      { status: 500 }
    );
  }
}
