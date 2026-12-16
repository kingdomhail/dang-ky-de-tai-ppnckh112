import { NextResponse } from "next/server";
import {
  readTopics,
  readUsers,
  withDbLock,
  writeTopics,
  writeUsers,
} from "@/lib/db";
import { getSessionMssv, toPublicUser } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const mssv = await getSessionMssv();
    if (!mssv) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập để sửa đề tài." },
        { status: 401 }
      );
    }

    const { id } = await context.params;
    if (!id) {
      return NextResponse.json(
        { error: "Thiếu mã đề tài cần sửa." },
        { status: 400 }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Dữ liệu cập nhật không hợp lệ." },
        { status: 400 }
      );
    }

    const title = String(body.title ?? "").trim();
    const description = String(body.description ?? "").trim();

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
      const [users, topics] = await Promise.all([readUsers(), readTopics()]);

      const userExists = users.some((u) => u.mssv === mssv);
      if (!userExists) {
        return {
          error: "Tài khoản không tồn tại hoặc phiên đăng nhập đã hết hạn.",
          status: 401 as const,
        };
      }

      const topicIndex = topics.findIndex((t) => t.id === id);
      if (topicIndex === -1) {
        return { error: "Không tìm thấy đề tài.", status: 404 as const };
      }

      const topic = topics[topicIndex];
      if (topic.creatorMssv !== mssv) {
        return {
          error: "Chỉ người tạo đề tài (nhóm trưởng) mới có quyền sửa đề tài này.",
          status: 403 as const,
        };
      }

      const duplicateTitle = topics.some(
        (t) =>
          t.id !== id &&
          t.classId === topic.classId &&
          t.title.trim().toLowerCase() === title.toLowerCase()
      );
      if (duplicateTitle) {
        return {
          error: "Tên đề tài này đã tồn tại trong lớp. Vui lòng chọn tên khác.",
          status: 409 as const,
        };
      }

      const updatedTopic = {
        ...topic,
        title,
        description,
        updatedAt: new Date().toISOString(),
      };

      const nextTopics = [...topics];
      nextTopics[topicIndex] = updatedTopic;
      await writeTopics(nextTopics);

      return { topic: updatedTopic, status: 200 as const };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json(
      {
        topic: result.topic,
        message: "Cập nhật đề tài thành công!",
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("PATCH /api/topics/[id] error:", error);
    return NextResponse.json(
      { error: "Đã xảy ra lỗi hệ thống khi cập nhật đề tài." },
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
        { error: "Vui lòng đăng nhập để thực hiện thao tác này." },
        { status: 401 }
      );
    }

    const { id } = await context.params;
    if (!id) {
      return NextResponse.json(
        { error: "Thiếu mã đề tài cần xóa." },
        { status: 400 }
      );
    }

    const result = await withDbLock(async () => {
      const [users, topics] = await Promise.all([readUsers(), readTopics()]);

      const userIndex = users.findIndex((u) => u.mssv === mssv);
      if (userIndex === -1) {
        return {
          error: "Tài khoản không tồn tại hoặc phiên đăng nhập đã hết hạn.",
          status: 401 as const,
        };
      }

      const topicIndex = topics.findIndex((t) => t.id === id);
      if (topicIndex === -1) {
        return { error: "Không tìm thấy đề tài.", status: 404 as const };
      }

      const topic = topics[topicIndex];
      if (topic.creatorMssv !== mssv) {
        return {
          error: "Chỉ người tạo đề tài (nhóm trưởng) mới có quyền xóa đề tài này.",
          status: 403 as const,
        };
      }

      const memberMssvSet = new Set(topic.members.map((m) => m.mssv));

      const nextTopics = topics.filter((t) => t.id !== id);
      const nextUsers = users.map((u) => {
        const hasCreatedThis = u.createdTopicsByClass[topic.classId] === id;
        const hasJoinedThis =
          u.joinedTopicsByClass[topic.classId] === id ||
          memberMssvSet.has(u.mssv);

        if (!hasCreatedThis && !hasJoinedThis) {
          return u;
        }

        const nextCreated = { ...u.createdTopicsByClass };
        const nextJoined = { ...u.joinedTopicsByClass };
        if (nextCreated[topic.classId] === id) {
          delete nextCreated[topic.classId];
        }
        if (nextJoined[topic.classId] === id) {
          delete nextJoined[topic.classId];
        }

        return {
          ...u,
          createdTopicsByClass: nextCreated,
          joinedTopicsByClass: nextJoined,
        };
      });

      await writeTopics(nextTopics);
      await writeUsers(nextUsers);

      const updatedCreator = nextUsers[userIndex];
      return {
        deletedTopicId: id,
        deletedTitle: topic.title,
        user: toPublicUser(updatedCreator),
        status: 200 as const,
      };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json(
      {
        deletedTopicId: result.deletedTopicId,
        user: result.user,
        message: `Đã xóa đề tài "${result.deletedTitle}" thành công.`,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("DELETE /api/topics/[id] error:", error);
    return NextResponse.json(
      { error: "Đã xảy ra lỗi hệ thống khi xóa đề tài." },
      { status: 500 }
    );
  }
}
