import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import {
  ensureDatabaseFiles,
  readClasses,
  readTopics,
  withDbLock,
} from "@/lib/db";
import { TopicsDashboard } from "@/components/TopicsDashboard";

export const dynamic = "force-dynamic";

export default async function ClassDetailPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const decoded = decodeURIComponent(code).trim();

  const [user, data] = await Promise.all([
    getCurrentUser(),
    withDbLock(async () => {
      await ensureDatabaseFiles();
      const [classes, topics] = await Promise.all([readClasses(), readTopics()]);
      const classroom = classes.find(
        (c) =>
          c.code.toUpperCase() === decoded.toUpperCase() || c.id === decoded
      );
      if (!classroom) return null;
      const classTopics = topics.filter((t) => t.classId === classroom.id);
      return { classroom, topics: classTopics };
    }),
  ]);

  if (!data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 text-center">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <svg
              className="h-7 w-7"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M21 21l-4.35-4.35M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15zM8.5 8.5l4 4m0-4l-4 4"
              />
            </svg>
          </div>
          <h1 className="mt-4 text-xl font-bold text-slate-900">
            Không tìm thấy lớp học
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Không có lớp học nào với mã{" "}
            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono font-semibold text-slate-900">
              {decoded.toUpperCase()}
            </span>
            . Vui lòng kiểm tra lại mã lớp hoặc quay về trang chủ.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition hover:bg-indigo-700"
          >
            ← Quay về danh sách lớp
          </Link>
        </div>
      </div>
    );
  }

  return (
    <TopicsDashboard
      classroom={data.classroom}
      initialUser={user}
      initialTopics={data.topics}
    />
  );
}
