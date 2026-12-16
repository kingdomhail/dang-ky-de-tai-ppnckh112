"use client";

import React, { useEffect, useState } from "react";
import { AlertCircle, Loader2, Pencil, Save, X } from "lucide-react";
import type { Topic } from "@/types";
import { useToast } from "@/components/ToastProvider";

interface EditTopicModalProps {
  topic: Topic | null;
  onClose: () => void;
  onUpdated: (updatedTopic: Topic) => void;
}

export function EditTopicModal({
  topic,
  onClose,
  onUpdated,
}: EditTopicModalProps) {
  const { showToast } = useToast();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!topic) return;
    setTitle(topic.title);
    setDescription(topic.description);
    setError(null);
  }, [topic]);

  useEffect(() => {
    if (!topic) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [topic, isSubmitting, onClose]);

  if (!topic) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedTitle = title.trim();
    const trimmedDescription = description.trim();

    if (trimmedTitle.length < 3) {
      setError("Tên đề tài phải có ít nhất 3 ký tự.");
      return;
    }

    if (
      trimmedTitle === topic.title &&
      trimmedDescription === topic.description
    ) {
      showToast("Không có thay đổi nào để lưu.", "info");
      onClose();
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/topics/${topic.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: trimmedTitle,
          description: trimmedDescription,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        const msg = data.error || "Không thể cập nhật đề tài.";
        setError(msg);
        showToast(msg, "error");
        return;
      }

      showToast(data.message || "Cập nhật đề tài thành công!", "success");
      onUpdated(data.topic);
      onClose();
    } catch {
      const msg = "Không thể kết nối đến máy chủ. Vui lòng thử lại.";
      setError(msg);
      showToast(msg, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div className="animate-modal-in w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Pencil className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Chỉnh sửa đề tài
              </h2>
              <p className="text-xs text-slate-500">
                Cập nhật tên hoặc mô tả chi tiết cho đề tài nhóm
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Đóng cửa sổ"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
          {error && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="edit-topic-title"
                className="text-sm font-semibold text-slate-700"
              >
                Tên đề tài <span className="text-rose-500">*</span>
              </label>
              <span className="text-xs text-slate-400">
                {title.trim().length}/150
              </span>
            </div>
            <input
              id="edit-topic-title"
              type="text"
              required
              maxLength={150}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Nhập tên đề tài"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="edit-topic-description"
                className="text-sm font-semibold text-slate-700"
              >
                Mô tả ngắn gọn
              </label>
              <span className="text-xs text-slate-400">
                {description.trim().length}/1000
              </span>
            </div>
            <textarea
              id="edit-topic-description"
              rows={4}
              maxLength={1000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Mô tả mục tiêu, phạm vi nghiên cứu, link nhóm Zalo hoặc yêu cầu kỹ năng..."
              className="w-full resize-none rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>{isSubmitting ? "Đang lưu..." : "Lưu thay đổi"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
