import { NextResponse } from "next/server";
import { readUsers, withDbLock } from "@/lib/db";
import {
  createSessionToken,
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
  toPublicUser,
  verifyPassword,
} from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Dữ liệu gửi lên không hợp lệ." },
        { status: 400 }
      );
    }

    const mssv = String(body.mssv ?? "")
      .trim()
      .toUpperCase();
    const password = String(body.password ?? "");

    if (!mssv || !password) {
      return NextResponse.json(
        { error: "Vui lòng nhập đầy đủ MSSV và mật khẩu." },
        { status: 400 }
      );
    }

    const result = await withDbLock(async () => {
      const users = await readUsers();
      const user = users.find((u) => u.mssv === mssv);
      if (!user || !verifyPassword(password, user.password)) {
        return { error: "MSSV hoặc mật khẩu không chính xác.", status: 401 as const };
      }

      return { user: toPublicUser(user), status: 200 as const };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    const token = createSessionToken(result.user.mssv);
    const response = NextResponse.json(
      {
        user: result.user,
        message: "Đăng nhập thành công!",
      },
      { status: 200 }
    );
    response.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
    return response;
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json(
      { error: "Đã xảy ra lỗi hệ thống khi đăng nhập." },
      { status: 500 }
    );
  }
}
