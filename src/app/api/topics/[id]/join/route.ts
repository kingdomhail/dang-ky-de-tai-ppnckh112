import { NextResponse } from "next/server";
import {
  readTopics,
  readUsers,
  withDbLock,
  writeTopics,
  writeUsers,
} from "@/lib/db";
import { getSessionMssv, toPublicUser } from "@/lib/auth";
import { MAX_MEMBERS_PER_TOPIC } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const mssv = await getSessionMssv();
    if (!mssv) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập để tham gia đề tài." },
        { status: 401 }
      );
    }

    const { id } = await context.params;
    if (!id) {
      return NextResponse.json(
        { error: "Thiếu mã đề tài." },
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

      const user = users[userIndex];
      const topic = topics[topicIndex];

      if (topic.members.some((m) => m.mssv === user.mssv)) {
        return {
          error: "Bạn đã là thành viên của đề tài này rồi.",
          status: 400 as const,
        };
      }

      // Ràng buộc: Một sinh viên tại một thời điểm chỉ được tham gia 1 đề tài duy nhất
      if (user.joinedTopicId !== null) {
        return {
          error:
            "Bạn đã tham gia một đề tài khác. Hãy rời đề tài hiện tại trước khi chọn đề tài mới.",
          status: 400 as const,
        };
      }

      // Ràng buộc: Mỗi đề tài tối đa 12 thành viên (tính cả người tạo)
      if (topic.members.length >= MAX_MEMBERS_PER_TOPIC) {
        return {
          error: `Đề tài đã đủ ${MAX_MEMBERS_PER_TOPIC} người.`,
          status: 400 as const,
        };
      }

      const updatedTopic = {
        ...topic,
        members: [...topic.members, { mssv: user.mssv, name: user.name }],
      };
      const updatedUser = {
        ...user,
        joinedTopicId: topic.id,
      };

      const nextTopics = [...topics];
      nextTopics[topicIndex] = updatedTopic;
      const nextUsers = [...users];
      nextUsers[userIndex] = updatedUser;

      await writeTopics(nextTopics);
      await writeUsers(nextUsers);

      return {
        topic: updatedTopic,
        user: toPublicUser(updatedUser),
        status: 200 as const,
      };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json(
      {
        topic: result.topic,
        user: result.user,
        message: `Đã tham gia đề tài "${result.topic.title}" thành công!`,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("POST /api/topics/[id]/join error:", error);
    return NextResponse.json(
      { error: "Đã xảy ra lỗi hệ thống khi tham gia đề tài." },
      { status: 500 }
    );
  }
}
