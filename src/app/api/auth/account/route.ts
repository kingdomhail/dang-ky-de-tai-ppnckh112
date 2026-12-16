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

      // Tìm các đề tài do user này tạo (nếu có) để xóa đồng thời và giải phóng thành viên
      const ownedTopicIds = new Set(
        topics.filter((t) => t.creatorMssv === mssv).map((t) => t.id)
      );
      if (user.createdTopicId) {
        ownedTopicIds.add(user.createdTopicId);
      }

      // Xóa đề tài do user tạo, và loại bỏ user khỏi danh sách members của các đề tài còn lại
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

      // Xóa tài khoản khỏi users và giải phóng joinedTopicId của các sinh viên thuộc đề tài vừa bị xóa
      const nextUsers = users
        .filter((u) => u.mssv !== mssv)
        .map((u) => {
          if (u.joinedTopicId && ownedTopicIds.has(u.joinedTopicId)) {
            return { ...u, joinedTopicId: null };
          }
          return u;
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
