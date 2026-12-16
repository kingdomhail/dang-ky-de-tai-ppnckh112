"use client";

import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  GraduationCap,
  Lock,
  LogIn,
  LogOut,
  Plus,
  UserCheck,
  UserPlus,
  UserX,
} from "lucide-react";
import type { Classroom, PublicUser } from "@/types";

interface NavbarProps {
  user: PublicUser | null;
  mode: "home" | "class";
  // Home mode props
  totalClasses?: number;
  onOpenCreateClassModal?: () => void;
  // Class mode props
  classroom?: Classroom;
  totalTopics?: number;
  onOpenCreateTopicModal?: () => void;
  // Shared auth actions
  onOpenDeleteAccountModal: () => void;
  onLogout: () => void;
  isLoggingOut: boolean;
}

export function Navbar({
  user,
  mode,
  totalClasses = 0,
  onOpenCreateClassModal,
  classroom,
  totalTopics = 0,
  onOpenCreateTopicModal,
  onOpenDeleteAccountModal,
  onLogout,
  isLoggingOut,
}: NavbarProps) {
  const maxTopics = classroom?.maxTopics ?? 16;
  const isClassFull = mode === "class" && totalTopics >= maxTopics;
  const hasCreatedInClass = Boolean(
    classroom && user?.createdTopicsByClass?.[classroom.id]
  );
  const hasJoinedOtherInClass = Boolean(
    classroom &&
      user?.joinedTopicsByClass?.[classroom.id] &&
      !user?.createdTopicsByClass?.[classroom.id]
  );

  const canCreateTopic = Boolean(
    user && !isClassFull && !hasCreatedInClass && !hasJoinedOtherInClass
  );

  let createTopicDisabledReason = "";
  if (isClassFull) {
    createTopicDisabledReason = `Lớp đã đạt giới hạn tối đa ${maxTopics}/${maxTopics} đề tài`;
  } else if (!user) {
    createTopicDisabledReason = "Vui lòng đăng nhập để tạo đề tài mới";
  } else if (hasCreatedInClass) {
    createTopicDisabledReason =
      "Bạn đã tạo 1 đề tài trong lớp này rồi (tối đa 1 đề tài/lớp)";
  } else if (hasJoinedOtherInClass) {
    createTopicDisabledReason =
      "Bạn đang tham gia 1 đề tài khác trong lớp này. Hãy rời đề tài hiện tại trước khi tạo đề tài mới";
  }

  const topicBadgeClass = isClassFull
    ? "border-rose-200 bg-rose-50 text-rose-700"
    : totalTopics >= maxTopics - 3
      ? "border-amber-200 bg-amber-50 text-amber-700"
      : "border-indigo-200 bg-indigo-50 text-indigo-700";

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Brand + Context Pill */}
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          {mode === "class" && (
            <Link
              href="/"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-indigo-600 sm:text-sm"
              title="Quay lại danh sách lớp"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Danh sách lớp</span>
            </Link>
          )}

          <Link
            href="/"
            className="flex items-center gap-2.5 text-slate-900 transition hover:opacity-90"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-600/20">
              {mode === "home" ? (
                <GraduationCap className="h-5 w-5" />
              ) : (
                <BookOpen className="h-5 w-5" />
              )}
            </div>
            <div>
              <h1 className="text-base font-bold leading-tight tracking-tight sm:text-lg">
                Đăng Ký Đề Tài
              </h1>
              <p className="hidden text-xs text-slate-500 sm:block">
                {mode === "home"
                  ? "Cổng quản lý lớp học & đề tài nhóm"
                  : classroom
                    ? `Lớp: ${classroom.code}`
                    : "Danh sách đề tài trong lớp"}
              </p>
            </div>
          </Link>

          {mode === "home" ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              {totalClasses} lớp học
            </span>
          ) : (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${topicBadgeClass}`}
              title={`Hiện có ${totalTopics} trên tổng số tối đa ${maxTopics} đề tài của lớp`}
            >
              {totalTopics}/{maxTopics} đề tài
            </span>
          )}
        </div>

        {/* Actions & User Info */}
        <div className="flex flex-wrap items-center gap-2.5">
          {mode === "home" ? (
            <button
              type="button"
              onClick={onOpenCreateClassModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition hover:bg-indigo-700 active:scale-[0.99]"
            >
              <Plus className="h-4 w-4" />
              <span>Tạo lớp mới</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenCreateTopicModal}
              disabled={isClassFull || Boolean(user && !canCreateTopic)}
              title={createTopicDisabledReason || "Tạo đề tài nhóm mới trong lớp"}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
                isClassFull || (user && !canCreateTopic)
                  ? "cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-400"
                  : "bg-indigo-600 text-white shadow-sm shadow-indigo-600/20 hover:bg-indigo-700 active:scale-[0.99]"
              }`}
            >
              {isClassFull ? (
                <>
                  <Lock className="h-4 w-4" />
                  <span>
                    Đã đủ {maxTopics}/{maxTopics}
                  </span>
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  <span>Tạo đề tài mới</span>
                </>
              )}
            </button>
          )}

          {/* Auth Controls */}
          {user ? (
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-100 text-indigo-700">
                  <UserCheck className="h-4 w-4" />
                </div>
                <div className="leading-tight">
                  <p className="max-w-[130px] truncate text-xs font-semibold text-slate-900 sm:max-w-[170px] sm:text-sm">
                    {user.name}
                  </p>
                  <p className="text-[11px] font-medium text-slate-500">
                    MSSV: {user.mssv}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onLogout}
                disabled={isLoggingOut}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50"
                title="Đăng xuất"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Đăng xuất</span>
              </button>

              <button
                type="button"
                onClick={onOpenDeleteAccountModal}
                disabled={isLoggingOut}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-2 text-sm font-medium text-rose-700 transition hover:border-rose-300 hover:bg-rose-100 disabled:opacity-50"
                title="Xóa tài khoản"
              >
                <UserX className="h-4 w-4" />
                <span className="hidden lg:inline">Xóa tài khoản</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <LogIn className="h-4 w-4" />
                <span>Đăng nhập</span>
              </Link>
              <Link
                href="/register"
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100"
              >
                <UserPlus className="h-4 w-4" />
                <span className="hidden sm:inline">Đăng ký</span>
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
