"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Crown,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Pencil,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import type { PublicUser, Topic } from "@/types";

interface TopicCardProps {
  topic: Topic;
  maxMembers: number;
  user: PublicUser | null;
  busyTopicId: string | null;
  onJoin: (topicId: string) => void;
  onLeave: (topicId: string) => void;
  onRequestEdit: (topic: Topic) => void;
  onRequestDelete: (topic: Topic) => void;
}

export function TopicCard({
  topic,
  maxMembers,
  user,
  busyTopicId,
  onJoin,
  onLeave,
  onRequestEdit,
  onRequestDelete,
}: TopicCardProps) {
  const [showMembers, setShowMembers] = useState(false);

  const memberCount = topic.members.length;
  const remainingSlots = Math.max(0, maxMembers - memberCount);
  const isFull = memberCount >= maxMembers;
  const progressPercent = Math.min(
    100,
    Math.round((memberCount / maxMembers) * 100)
  );

  const isCreator = Boolean(user && topic.creatorMssv === user.mssv);
  const isMember = Boolean(
    user && topic.members.some((m) => m.mssv === user.mssv)
  );
  const joinedTopicIdInThisClass =
    user?.joinedTopicsByClass?.[topic.classId] ?? null;
  const hasJoinedAnotherTopic = Boolean(
    user &&
      joinedTopicIdInThisClass !== null &&
      joinedTopicIdInThisClass !== topic.id
  );
  const isBusy = busyTopicId === topic.id;

  const progressBarColor = isFull
    ? "bg-rose-500"
    : progressPercent >= 75
      ? "bg-amber-500"
      : "bg-indigo-600";

  const formattedDate = new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(topic.createdAt));

  return (
    <article
      className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-sm transition duration-200 hover:shadow-md ${
        isMember
          ? "border-indigo-300 ring-2 ring-indigo-500/15"
          : isFull
            ? "border-slate-200 bg-slate-50/40"
            : "border-slate-200 hover:border-indigo-200"
      }`}
    >
      <div>
        {/* Top Row: Status Badge + Date */}
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {isCreator ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                <Crown className="h-3.5 w-3.5" />
                Nhóm trưởng
              </span>
            ) : isMember ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Đã tham gia
              </span>
            ) : null}

            {isFull ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                <Lock className="h-3 w-3" />
                Đã đầy
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50/70 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                Còn {remainingSlots} chỗ
              </span>
            )}
          </div>

          <span className="inline-flex items-center gap-1 text-xs text-slate-400">
            <Calendar className="h-3.5 w-3.5" />
            {formattedDate}
          </span>
        </div>

        {/* Title & Description */}
        <h3 className="text-base font-bold leading-snug text-slate-900 sm:text-lg">
          {topic.title}
        </h3>
        {topic.description ? (
          <p className="mt-2 line-clamp-3 whitespace-pre-line text-sm leading-relaxed text-slate-600">
            {topic.description}
          </p>
        ) : (
          <p className="mt-2 text-sm italic text-slate-400">
            Chưa có mô tả chi tiết cho đề tài này.
          </p>
        )}

        {/* Creator Info */}
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs text-slate-700">
          <Crown className="h-4 w-4 shrink-0 text-amber-500" />
          <div className="min-w-0">
            <span className="text-slate-500">Người tạo: </span>
            <span className="font-semibold text-slate-900">
              {topic.creatorMssv} - {topic.creatorName}
            </span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5 text-slate-700">
              <Users className="h-3.5 w-3.5 text-slate-500" />
              {memberCount}/{maxMembers} thành viên
            </span>
            <span
              className={
                isFull
                  ? "text-rose-600"
                  : progressPercent >= 75
                    ? "text-amber-600"
                    : "text-indigo-600"
              }
            >
              {progressPercent}%
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full transition-all duration-300 ${progressBarColor}`}
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Collapsible Member List */}
        <div className="mt-3">
          <button
            type="button"
            onClick={() => setShowMembers((prev) => !prev)}
            className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <span>
              {showMembers
                ? "Thu gọn danh sách thành viên"
                : `Xem danh sách thành viên (${memberCount})`}
            </span>
            {showMembers ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>

          {showMembers && (
            <ul className="mt-2 max-h-48 space-y-1.5 overflow-y-auto rounded-xl border border-slate-100 bg-slate-50/70 p-2.5">
              {topic.members.map((member, idx) => {
                const memberIsCreator = member.mssv === topic.creatorMssv;
                const memberIsMe = Boolean(user && member.mssv === user.mssv);
                return (
                  <li
                    key={member.mssv}
                    className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs ${
                      memberIsMe
                        ? "bg-indigo-50 font-semibold text-indigo-900"
                        : "bg-white text-slate-700"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[11px] font-semibold text-slate-600">
                        {idx + 1}
                      </span>
                      <span className="truncate">
                        <span className="font-mono font-semibold">
                          {member.mssv}
                        </span>{" "}
                        – {member.name}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {memberIsCreator && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                          Nhóm trưởng
                        </span>
                      )}
                      {memberIsMe && (
                        <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                          Bạn
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Footer Action */}
      <div className="mt-5 border-t border-slate-100 pt-4">
        {!user ? (
          isFull ? (
            <button
              type="button"
              disabled
              className="flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-400"
            >
              <Lock className="h-4 w-4" />
              Đã đầy ({maxMembers}/{maxMembers})
            </button>
          ) : (
            <Link
              href="/login"
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100"
            >
              <LogIn className="h-4 w-4" />
              Đăng nhập để tham gia
            </Link>
          )
        ) : isCreator ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onRequestEdit(topic)}
              disabled={Boolean(busyTopicId)}
              title="Chỉnh sửa tên và mô tả đề tài"
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-60 sm:text-sm"
            >
              <Pencil className="h-4 w-4 shrink-0" />
              <span>Sửa đề tài</span>
            </button>
            <button
              type="button"
              onClick={() => onRequestDelete(topic)}
              disabled={Boolean(busyTopicId)}
              title="Xóa đề tài này"
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60 sm:text-sm"
            >
              {isBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
              <span>Xóa</span>
            </button>
          </div>
        ) : isMember ? (
          <button
            type="button"
            onClick={() => onLeave(topic.id)}
            disabled={Boolean(busyTopicId)}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60"
          >
            {isBusy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LogOut className="h-4 w-4" />
            )}
            <span>{isBusy ? "Đang rời đề tài..." : "Rời đề tài"}</span>
          </button>
        ) : isFull ? (
          <button
            type="button"
            disabled
            className="flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-400"
          >
            <Lock className="h-4 w-4" />
            Đã đầy ({maxMembers}/{maxMembers})
          </button>
        ) : hasJoinedAnotherTopic ? (
          <button
            type="button"
            disabled
            title="Mỗi sinh viên chỉ được tham gia 1 đề tài trong mỗi lớp. Hãy rời đề tài hiện tại trước."
            className="flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-400"
          >
            <Lock className="h-4 w-4" />
            Đã chọn đề tài khác trong lớp
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onJoin(topic.id)}
            disabled={Boolean(busyTopicId)}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition hover:bg-indigo-700 active:scale-[0.99] disabled:opacity-60"
          >
            {isBusy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <UserPlus className="h-4 w-4" />
            )}
            <span>{isBusy ? "Đang đăng ký..." : "Tham gia đề tài"}</span>
          </button>
        )}
      </div>
    </article>
  );
}
