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

export async function POST(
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

      // Người tạo đề tài không được rời đề tài của mình
      if (
        topic.creatorMssv === user.mssv ||
        user.createdTopicsByClass[topic.classId] === topic.id
      ) {
        return {
          error: "Người tạo đề tài (nhóm trưởng) không thể rời khỏi đề tài của mình.",
          status: 400 as const,
        };
      }

      const isMember = topic.members.some((m) => m.mssv === user.mssv);
      if (!isMember && user.joinedTopicsByClass[topic.classId] !== topic.id) {
        return {
          error: "Bạn không phải là thành viên của đề tài này.",
          status: 400 as const,
        };
      }

      const updatedTopic = {
        ...topic,
        members: topic.members.filter((m) => m.mssv !== user.mssv),
      };
      const nextJoined = { ...user.joinedTopicsByClass };
      if (nextJoined[topic.classId] === topic.id) {
        delete nextJoined[topic.classId];
      }
      const updatedUser = {
        ...user,
        joinedTopicsByClass: nextJoined,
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
        message: `Bạn đã rời khỏi đề tài "${result.topic.title}".`,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("POST /api/topics/[id]/leave error:", error);
    return NextResponse.json(
      { error: "Đã xảy ra lỗi hệ thống khi rời đề tài." },
      { status: 500 }
    );
  }
}
