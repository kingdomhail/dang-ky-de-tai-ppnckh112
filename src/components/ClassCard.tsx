"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  FolderKanban,
  Pencil,
  Trash2,
  User,
  Users,
} from "lucide-react";
import type { ClassroomSummary, PublicUser } from "@/types";
import { useToast } from "@/components/ToastProvider";

interface ClassCardProps {
  classroom: ClassroomSummary;
  user: PublicUser | null;
  onRequestEdit: (classroom: ClassroomSummary) => void;
  onRequestDelete: (classroom: ClassroomSummary) => void;
}

export function ClassCard({
  classroom,
  user,
  onRequestEdit,
  onRequestDelete,
}: ClassCardProps) {
  const { showToast } = useToast();
  const [copied, setCopied] = useState(false);

  const isCreator = Boolean(user && classroom.creatorMssv === user.mssv);
  const hasCreatedTopicHere = Boolean(
    user?.createdTopicsByClass?.[classroom.id]
  );
  const hasJoinedTopicHere = Boolean(user?.joinedTopicsByClass?.[classroom.id]);

  const progressPercent = Math.min(
    100,
    Math.round((classroom.topicCount / classroom.maxTopics) * 100)
  );
  const isFullTopics = classroom.topicCount >= classroom.maxTopics;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(classroom.code);
      setCopied(true);
      showToast(`Đã sao chép mã lớp: ${classroom.code}`, "info");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast("Không thể sao chép mã lớp.", "error");
    }
  };

  return (
    <article
      className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-sm transition duration-200 hover:shadow-md ${
        hasJoinedTopicHere
          ? "border-indigo-300 ring-2 ring-indigo-500/15"
          : "border-slate-200 hover:border-indigo-200"
      }`}
    >
      <div>
        {/* Top row: Code badge + user status */}
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="inline-flex items-center rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 font-mono text-xs font-bold tracking-wide text-indigo-700">
              {classroom.code}
            </span>
            <button
              type="button"
              onClick={handleCopyCode}
              title="Sao chép mã lớp"
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-indigo-600"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {hasCreatedTopicHere ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                <Crown className="h-3 w-3" />
                Nhóm trưởng
              </span>
            ) : hasJoinedTopicHere ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                <CheckCircle2 className="h-3 w-3" />
                Đã chọn đề tài
              </span>
            ) : null}
          </div>
        </div>

        {/* Name & description */}
        <h3 className="text-lg font-bold leading-snug text-slate-900">
          {classroom.name}
        </h3>
        {classroom.description ? (
          <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-slate-600">
            {classroom.description}
          </p>
        ) : (
          <p className="mt-1.5 text-sm italic text-slate-400">
            Chưa có mô tả cho lớp học này.
          </p>
        )}

        {/* Creator */}
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs text-slate-600">
          <User className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <span className="truncate">
            Tạo bởi:{" "}
            <strong className="text-slate-900">
              {classroom.creatorMssv} - {classroom.creatorName}
            </strong>
          </span>
        </div>

        {/* Stats */}
        <div className="mt-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5 text-slate-700">
              <FolderKanban className="h-3.5 w-3.5 text-indigo-600" />
              {classroom.topicCount}/{classroom.maxTopics} đề tài
            </span>
            <span className="inline-flex items-center gap-1 text-slate-500">
              <Users className="h-3.5 w-3.5 text-emerald-600" />
              {classroom.memberCount} SV (tối đa {classroom.maxMembersPerTopic}
              /nhóm)
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                isFullTopics
                  ? "bg-rose-500"
                  : progressPercent >= 75
                    ? "bg-amber-500"
                    : "bg-indigo-600"
              }`}
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="mt-5 flex items-center gap-2 border-t border-slate-100 pt-4">
        <Link
          href={`/classes/${encodeURIComponent(classroom.code)}`}
          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition hover:bg-indigo-700 active:scale-[0.99]"
        >
          <span>Xem danh sách đề tài</span>
          <ArrowRight className="h-4 w-4" />
        </Link>

        {isCreator && (
          <>
            <button
              type="button"
              onClick={() => onRequestEdit(classroom)}
              title="Chỉnh sửa lớp học"
              className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
            >
              <Pencil className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onRequestDelete(classroom)}
              title="Xóa lớp học"
              className="rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-rose-600 transition hover:bg-rose-100"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </>
        )}
      </div>
    </article>
  );
}
