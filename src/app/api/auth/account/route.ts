import { NextResponse } from "next/server";
import {
  readTopics,
  readUsers,
  withDbLock,
  writeTopics,
  writeUsers,
} from "@/lib/db";
import {
  getSessionCookieOptions,
  getSessionMssv,
  SESSION_COOKIE_NAME,
  verifyPassword,
} from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(request: Request) {
  try {
    const mssv = await getSessionMssv();
    if (!mssv) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập để xóa tài khoản." },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => null);
    const password = String(body?.password ?? "");
    if (!password) {
      return NextResponse.json(
        { error: "Vui lòng nhập mật khẩu hiện tại để xác nhận xóa tài khoản." },
        { status: 400 }
      );
    }

    const result = await withDbLock(async () => {
      const [users, topics] = await Promise.all([readUsers(), readTopics()]);

      const user = users.find((u) => u.mssv === mssv);
      if (!user) {
        return {
          error: "Tài khoản không tồn tại hoặc đã bị xóa.",
          status: 404 as const,
        };
      }

      if (!verifyPassword(password, user.password)) {
        return {
          error: "Mật khẩu xác nhận không chính xác.",
          status: 401 as const,
        };
      }

      // Tìm tất cả đề tài mà user này là nhóm trưởng (ở bất kỳ lớp nào)
      const ownedTopics = topics.filter((t) => t.creatorMssv === mssv);
      const ownedTopicIds = new Set(ownedTopics.map((t) => t.id));
      for (const topicId of Object.values(user.createdTopicsByClass)) {
        ownedTopicIds.add(topicId);
      }

      // Map topicId -> classId cho các đề tài bị xóa để giải phóng thành viên đúng lớp
      const deletedTopicClassPairs = ownedTopics.map((t) => ({
        topicId: t.id,
        classId: t.classId,
      }));

      // Xóa đề tài do user tạo, và rút user khỏi các đề tài còn lại
      const nextTopics = topics
        .filter((t) => !ownedTopicIds.has(t.id))
        .map((t) => {
          if (!t.members.some((m) => m.mssv === mssv)) {
            return t;
          }
          return {
            ...t,
            members: t.members.filter((m) => m.mssv !== mssv),
          };
        });

      // Xóa user và giải phóng joinedTopicsByClass cho các thành viên thuộc đề tài vừa bị xóa
      const nextUsers = users
        .filter((u) => u.mssv !== mssv)
        .map((u) => {
          let changed = false;
          const nextJoined = { ...u.joinedTopicsByClass };

          for (const { topicId, classId } of deletedTopicClassPairs) {
            if (nextJoined[classId] === topicId) {
              delete nextJoined[classId];
              changed = true;
            }
          }

          // Fallback cleanup in case any key points to an ownedTopicId
          for (const [cId, tId] of Object.entries(nextJoined)) {
            if (ownedTopicIds.has(tId)) {
              delete nextJoined[cId];
              changed = true;
            }
          }

          return changed ? { ...u, joinedTopicsByClass: nextJoined } : u;
        });

      await writeTopics(nextTopics);
      await writeUsers(nextUsers);

      return {
        deletedMssv: mssv,
        deletedTopicIds: Array.from(ownedTopicIds),
        status: 200 as const,
      };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    const response = NextResponse.json(
      {
        deletedMssv: result.deletedMssv,
        deletedTopicIds: result.deletedTopicIds,
        message: "Tài khoản của bạn đã được xóa vĩnh viễn.",
      },
      { status: 200 }
    );
    response.cookies.set(SESSION_COOKIE_NAME, "", {
      ...getSessionCookieOptions(),
      maxAge: 0,
    });
    return response;
  } catch (error) {
    console.error("DELETE /api/auth/account error:", error);
    return NextResponse.json(
      { error: "Đã xảy ra lỗi hệ thống khi xóa tài khoản." },
      { status: 500 }
    );
  }
}
