"use client";

import React, { useEffect } from "react";
import { AlertTriangle, Loader2, Trash2, X } from "lucide-react";
import type { Topic } from "@/types";

interface DeleteTopicModalProps {
  topic: Topic | null;
  isDeleting: boolean;
  onClose: () => void;
  onConfirm: (topic: Topic) => void;
}

export function DeleteTopicModal({
  topic,
  isDeleting,
  onClose,
  onConfirm,
}: DeleteTopicModalProps) {
  useEffect(() => {
    if (!topic) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isDeleting) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [topic, isDeleting, onClose]);

  if (!topic) return null;

  const otherMembersCount = Math.max(0, topic.members.length - 1);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isDeleting) onClose();
      }}
    >
      <div className="animate-modal-in w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <Trash2 className="h-5 w-5" />
            </div>
            <h2 className="text-lg font-bold text-slate-900">Xóa đề tài</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            aria-label="Đóng cửa sổ"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 px-6 py-5">
          <p className="text-sm leading-relaxed text-slate-600">
            Bạn có chắc chắn muốn xóa vĩnh viễn đề tài{" "}
            <span className="font-bold text-slate-900">
              &ldquo;{topic.title}&rdquo;
            </span>
            ?
          </p>

          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <p className="font-semibold">Hành động này không thể hoàn tác:</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-amber-800">
                {otherMembersCount > 0 ? (
                  <li>
                    <strong>{otherMembersCount} thành viên</strong> khác trong
                    nhóm sẽ được tự động rời khỏi đề tài để có thể chọn nhóm mới.
                  </li>
                ) : (
                  <li>Đề tài hiện chỉ có mình bạn là thành viên.</li>
                )}
                <li>
                  Sau khi xóa, bạn có thể tạo đề tài mới hoặc tham gia đề tài
                  khác.
                </li>
              </ul>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isDeleting}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={() => onConfirm(topic)}
              disabled={isDeleting}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-rose-600/20 transition hover:bg-rose-700 disabled:opacity-60"
            >
              {isDeleting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
              <span>{isDeleting ? "Đang xóa..." : "Xác nhận xóa"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
