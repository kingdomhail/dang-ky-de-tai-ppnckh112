import { NextResponse } from "next/server";
import { readUsers, withDbLock, writeUsers } from "@/lib/db";
import {
  createSessionToken,
  getSessionCookieOptions,
  hashPassword,
  SESSION_COOKIE_NAME,
  toPublicUser,
} from "@/lib/auth";
import type { UserRecord } from "@/types";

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
    const name = String(body.name ?? "").trim();
    const password = String(body.password ?? "");

    if (!mssv || !/^[A-Z0-9_-]{3,20}$/.test(mssv)) {
      return NextResponse.json(
        {
          error:
            "MSSV phải từ 3–20 ký tự, chỉ gồm chữ cái, chữ số, dấu gạch ngang hoặc gạch dưới.",
        },
        { status: 400 }
      );
    }

    if (name.length < 2 || name.length > 80) {
      return NextResponse.json(
        { error: "Họ và tên phải từ 2 đến 80 ký tự." },
        { status: 400 }
      );
    }

    if (password.length < 4 || password.length > 100) {
      return NextResponse.json(
        { error: "Mật khẩu phải có ít nhất 4 ký tự." },
        { status: 400 }
      );
    }

    const result = await withDbLock(async () => {
      const users = await readUsers();
      const exists = users.some((u) => u.mssv === mssv);
      if (exists) {
        return { error: "MSSV này đã tồn tại trong hệ thống.", status: 409 as const };
      }

      const newUser: UserRecord = {
        mssv,
        name,
        password: hashPassword(password),
        createdTopicsByClass: {},
        joinedTopicsByClass: {},
      };

      users.push(newUser);
      await writeUsers(users);

      return { user: toPublicUser(newUser), status: 201 as const };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    const token = createSessionToken(result.user.mssv);
    const response = NextResponse.json(
      {
        user: result.user,
        message: "Đăng ký tài khoản thành công!",
      },
      { status: 201 }
    );
    response.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
    return response;
  } catch (error) {
    console.error("Register error:", error);
    return NextResponse.json(
      { error: "Đã xảy ra lỗi hệ thống khi đăng ký." },
      { status: 500 }
    );
  }
}
