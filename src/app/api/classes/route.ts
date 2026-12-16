import crypto from "crypto";
import { NextResponse } from "next/server";
import {
  ensureDatabaseFiles,
  readClasses,
  readTopics,
  readUsers,
  withDbLock,
  writeClasses,
} from "@/lib/db";
import { getSessionMssv } from "@/lib/auth";
import {
  DEFAULT_MAX_MEMBERS_PER_TOPIC,
  DEFAULT_MAX_TOPICS,
  type Classroom,
  type ClassroomSummary,
} from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") ?? "").trim().toLowerCase();

    const summaries = await withDbLock(async () => {
      await ensureDatabaseFiles();
      const [classes, topics] = await Promise.all([readClasses(), readTopics()]);

      const statsByClass = new Map<
        string,
        { topicCount: number; memberCount: number }
      >();
      for (const t of topics) {
        const current = statsByClass.get(t.classId) ?? {
          topicCount: 0,
          memberCount: 0,
        };
        current.topicCount += 1;
        current.memberCount += t.members.length;
        statsByClass.set(t.classId, current);
      }

      const list: ClassroomSummary[] = classes.map((c) => {
        const s = statsByClass.get(c.id) ?? { topicCount: 0, memberCount: 0 };
        return {
          ...c,
          topicCount: s.topicCount,
          memberCount: s.memberCount,
        };
      });

      if (!q) return list;
      return list.filter(
        (c) =>
          c.code.toLowerCase().includes(q) ||
          c.name.toLowerCase().includes(q) ||
          c.description.toLowerCase().includes(q) ||
          c.creatorName.toLowerCase().includes(q) ||
          c.creatorMssv.toLowerCase().includes(q)
      );
    });

    return NextResponse.json({ classes: summaries }, { status: 200 });
  } catch (error) {
    console.error("GET /api/classes error:", error);
    return NextResponse.json(
      { error: "Không thể tải danh sách lớp học." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const mssv = await getSessionMssv();
    if (!mssv) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập để tạo lớp học mới." },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Dữ liệu tạo lớp không hợp lệ." },
        { status: 400 }
      );
    }

    const code = String(body.code ?? "")
      .trim()
      .toUpperCase();
    const name = String(body.name ?? "").trim();
    const description = String(body.description ?? "").trim();

    const maxTopicsRaw =
      body.maxTopics !== undefined && body.maxTopics !== ""
        ? Number(body.maxTopics)
        : DEFAULT_MAX_TOPICS;
    const maxMembersRaw =
      body.maxMembersPerTopic !== undefined && body.maxMembersPerTopic !== ""
        ? Number(body.maxMembersPerTopic)
        : DEFAULT_MAX_MEMBERS_PER_TOPIC;

    if (!code || !/^[A-Z0-9_-]{2,24}$/.test(code)) {
      return NextResponse.json(
        {
          error:
            "Mã lớp phải từ 2–24 ký tự, chỉ gồm chữ cái, chữ số, dấu gạch ngang hoặc gạch dưới (không dấu cách).",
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

    if (
      !Number.isInteger(maxTopicsRaw) ||
      maxTopicsRaw < 1 ||
      maxTopicsRaw > 100
    ) {
      return NextResponse.json(
        { error: "Số lượng đề tài tối đa của lớp phải từ 1 đến 100." },
        { status: 400 }
      );
    }

    if (
      !Number.isInteger(maxMembersRaw) ||
      maxMembersRaw < 1 ||
      maxMembersRaw > 100
    ) {
      return NextResponse.json(
        { error: "Số lượng thành viên tối đa mỗi đề tài phải từ 1 đến 100." },
        { status: 400 }
      );
    }

    const result = await withDbLock(async () => {
      const [users, classes] = await Promise.all([readUsers(), readClasses()]);

      const user = users.find((u) => u.mssv === mssv);
      if (!user) {
        return {
          error: "Tài khoản không tồn tại hoặc phiên đăng nhập đã hết hạn.",
          status: 401 as const,
        };
      }

      const duplicateCode = classes.some(
        (c) => c.code.toUpperCase() === code
      );
      if (duplicateCode) {
        return {
          error: `Mã lớp "${code}" đã tồn tại. Vui lòng chọn mã lớp khác.`,
          status: 409 as const,
        };
      }

      const newClass: Classroom = {
        id: crypto.randomUUID(),
        code,
        name,
        description,
        creatorMssv: user.mssv,
        creatorName: user.name,
        maxTopics: maxTopicsRaw,
        maxMembersPerTopic: maxMembersRaw,
        createdAt: new Date().toISOString(),
      };

      await writeClasses([newClass, ...classes]);
      return {
        classroom: {
          ...newClass,
          topicCount: 0,
          memberCount: 0,
        } as ClassroomSummary,
        status: 201 as const,
      };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json(
      {
        classroom: result.classroom,
        message: `Tạo lớp "${result.classroom.name}" (Mã: ${result.classroom.code}) thành công!`,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/classes error:", error);
    return NextResponse.json(
      { error: "Đã xảy ra lỗi hệ thống khi tạo lớp." },
      { status: 500 }
    );
  }
}
