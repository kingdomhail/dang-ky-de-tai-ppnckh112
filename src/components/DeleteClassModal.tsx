"use client";

import React, { useEffect } from "react";
import { AlertTriangle, Loader2, Trash2, X } from "lucide-react";
import type { ClassroomSummary } from "@/types";

interface DeleteClassModalProps {
  classroom: ClassroomSummary | null;
  isDeleting: boolean;
  onClose: () => void;
  onConfirm: (classroom: ClassroomSummary) => void;
}

export function DeleteClassModal({
  classroom,
  isDeleting,
  onClose,
  onConfirm,
}: DeleteClassModalProps) {
  useEffect(() => {
    if (!classroom) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isDeleting) onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [classroom, isDeleting, onClose]);

  if (!classroom) return null;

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
            <h2 className="text-lg font-bold text-slate-900">Xóa lớp học</h2>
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
            Bạn có chắc chắn muốn xóa vĩnh viễn lớp{" "}
            <span className="font-bold text-slate-900">
              &ldquo;{classroom.name}&rdquo;
            </span>{" "}
            (Mã: <span className="font-mono font-bold">{classroom.code}</span>)?
          </p>

          <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs leading-relaxed text-rose-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <div>
              <p className="font-semibold">Hành động này không thể hoàn tác:</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-rose-800">
                <li>
                  Toàn bộ <strong>{classroom.topicCount} đề tài</strong> và danh
                  sách đăng ký ({classroom.memberCount} lượt sinh viên) thuộc
                  lớp này sẽ bị xóa sạch.
                </li>
                <li>
                  Đề tài ở các lớp học khác không bị ảnh hưởng.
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
              onClick={() => onConfirm(classroom)}
              disabled={isDeleting}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-rose-600/20 transition hover:bg-rose-700 disabled:opacity-60"
            >
              {isDeleting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
              <span>{isDeleting ? "Đang xóa..." : "Xác nhận xóa lớp"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
