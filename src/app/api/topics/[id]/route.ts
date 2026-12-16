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
        const isCreator = u.createdTopicId === id || u.mssv === topic.creatorMssv;
        const isInTopic = u.joinedTopicId === id || memberMssvSet.has(u.mssv);

        if (!isCreator && !isInTopic) {
          return u;
        }

        return {
          ...u,
          createdTopicId: u.createdTopicId === id ? null : u.createdTopicId,
          joinedTopicId: u.joinedTopicId === id ? null : u.joinedTopicId,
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
