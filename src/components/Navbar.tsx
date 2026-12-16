"use client";

import Link from "next/link";
import {
  BookOpen,
  Lock,
  LogIn,
  LogOut,
  Plus,
  UserCheck,
  UserPlus,
  UserX,
} from "lucide-react";
import { MAX_TOPICS, type PublicUser } from "@/types";

interface NavbarProps {
  user: PublicUser | null;
  totalTopics: number;
  onOpenCreateModal: () => void;
  onOpenDeleteAccountModal: () => void;
  onLogout: () => void;
  isLoggingOut: boolean;
}

export function Navbar({
  user,
  totalTopics,
  onOpenCreateModal,
  onOpenDeleteAccountModal,
  onLogout,
  isLoggingOut,
}: NavbarProps) {
  const isSystemFull = totalTopics >= MAX_TOPICS;
  const hasCreatedTopic = Boolean(user?.createdTopicId);
  const hasJoinedOtherTopic = Boolean(user?.joinedTopicId && !user?.createdTopicId);

  const canCreate = Boolean(
    user && !isSystemFull && !hasCreatedTopic && !hasJoinedOtherTopic
  );

  let createDisabledReason = "";
  if (isSystemFull) {
    createDisabledReason = `Hệ thống đã đạt giới hạn tối đa ${MAX_TOPICS}/${MAX_TOPICS} đề tài`;
  } else if (!user) {
    createDisabledReason = "Vui lòng đăng nhập để tạo đề tài mới";
  } else if (hasCreatedTopic) {
    createDisabledReason = "Bạn đã tạo 1 đề tài rồi (tối đa 1 đề tài/sinh viên)";
  } else if (hasJoinedOtherTopic) {
    createDisabledReason =
      "Bạn đang tham gia 1 đề tài khác. Hãy rời đề tài hiện tại trước khi tạo đề tài mới";
  }

  const counterBadgeClass = isSystemFull
    ? "border-rose-200 bg-rose-50 text-rose-700"
    : totalTopics >= MAX_TOPICS - 3
      ? "border-amber-200 bg-amber-50 text-amber-700"
      : "border-indigo-200 bg-indigo-50 text-indigo-700";

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Brand + Topic Counter */}
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-slate-900 transition hover:opacity-90"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-600/20">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold leading-tight tracking-tight sm:text-lg">
                Đăng Ký Đề Tài
              </h1>
              <p className="hidden text-xs text-slate-500 sm:block">
                Hệ thống quản lý đề tài nhóm sinh viên
              </p>
            </div>
          </Link>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${counterBadgeClass}`}
            title={`Hiện có ${totalTopics} trên tổng số tối đa ${MAX_TOPICS} đề tài`}
          >
            <span>
              {totalTopics}/{MAX_TOPICS} đề tài
            </span>
          </span>
        </div>

        {/* Actions & User Info */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Create Topic Button */}
          <button
            type="button"
            onClick={onOpenCreateModal}
            disabled={isSystemFull || Boolean(user && !canCreate)}
            title={createDisabledReason || "Tạo đề tài nhóm mới"}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
              isSystemFull || (user && !canCreate)
                ? "cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-400"
                : "bg-indigo-600 text-white shadow-sm shadow-indigo-600/20 hover:bg-indigo-700 active:scale-[0.99]"
            }`}
          >
            {isSystemFull ? (
              <>
                <Lock className="h-4 w-4" />
                <span>Đã đủ {MAX_TOPICS}/{MAX_TOPICS}</span>
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" />
                <span>Tạo đề tài mới</span>
              </>
            )}
          </button>

          {/* Auth Controls */}
          {user ? (
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-100 text-indigo-700">
                  <UserCheck className="h-4 w-4" />
                </div>
                <div className="leading-tight">
                  <p className="max-w-[140px] truncate text-xs font-semibold text-slate-900 sm:max-w-[180px] sm:text-sm">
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
                <span className="hidden md:inline">Xóa tài khoản</span>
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
