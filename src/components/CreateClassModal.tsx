"use client";

import React, { useEffect, useState } from "react";
import { AlertCircle, GraduationCap, Loader2, X } from "lucide-react";
import {
  DEFAULT_MAX_MEMBERS_PER_TOPIC,
  DEFAULT_MAX_TOPICS,
  type ClassroomSummary,
} from "@/types";
import { useToast } from "@/components/ToastProvider";

interface CreateClassModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (classroom: ClassroomSummary) => void;
}

export function CreateClassModal({
  isOpen,
  onClose,
  onCreated,
}: CreateClassModalProps) {
  const { showToast } = useToast();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [maxTopics, setMaxTopics] = useState(String(DEFAULT_MAX_TOPICS));
  const [maxMembersPerTopic, setMaxMembersPerTopic] = useState(
    String(DEFAULT_MAX_MEMBERS_PER_TOPIC)
  );
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSubmitting) onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          name: name.trim(),
          description: description.trim(),
          maxTopics: Number(maxTopics),
          maxMembersPerTopic: Number(maxMembersPerTopic),
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        const msg = data.error || "Không thể tạo lớp học.";
        setError(msg);
        showToast(msg, "error");
        return;
      }

      showToast(data.message || "Tạo lớp học thành công!", "success");
      setCode("");
      setName("");
      setDescription("");
      setMaxTopics(String(DEFAULT_MAX_TOPICS));
      setMaxMembersPerTopic(String(DEFAULT_MAX_MEMBERS_PER_TOPIC));
      onCreated(data.classroom);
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
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">Tạo lớp mới</h2>
              <p className="text-xs text-slate-500">
                Sinh viên sẽ dùng mã lớp để vào xem và đăng ký đề tài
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

        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
          {error && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="class-code"
                className="mb-1.5 block text-sm font-semibold text-slate-700"
              >
                Mã lớp <span className="text-rose-500">*</span>
              </label>
              <input
                id="class-code"
                type="text"
                required
                maxLength={24}
                value={code}
                onChange={(e) =>
                  setCode(e.target.value.replace(/\s+/g, "").toUpperCase())
                }
                placeholder="VD: PPNCKH01"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm uppercase text-slate-900 outline-none transition placeholder:font-sans placeholder:normal-case placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              />
              <p className="mt-1 text-[11px] text-slate-400">
                Chữ, số, dấu gạch ngang/dưới (không dấu cách)
              </p>
            </div>

            <div>
              <label
                htmlFor="class-name"
                className="mb-1.5 block text-sm font-semibold text-slate-700"
              >
                Tên lớp / Môn học <span className="text-rose-500">*</span>
              </label>
              <input
                id="class-name"
                type="text"
                required
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="VD: PP Nghiên cứu khoa học"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="class-description"
                className="text-sm font-semibold text-slate-700"
              >
                Mô tả lớp học
              </label>
              <span className="text-xs text-slate-400">
                {description.trim().length}/500
              </span>
            </div>
            <textarea
              id="class-description"
              rows={3}
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Giảng viên phụ trách, lịch học, lưu ý chia nhóm..."
              className="w-full resize-none rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="class-max-topics"
                className="mb-1.5 block text-sm font-semibold text-slate-700"
              >
                Số đề tài tối đa
              </label>
              <input
                id="class-max-topics"
                type="number"
                min={1}
                max={100}
                required
                value={maxTopics}
                onChange={(e) => setMaxTopics(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div>
              <label
                htmlFor="class-max-members"
                className="mb-1.5 block text-sm font-semibold text-slate-700"
              >
                Thành viên tối đa/đề tài
              </label>
              <input
                id="class-max-members"
                type="number"
                min={1}
                max={100}
                required
                value={maxMembersPerTopic}
                onChange={(e) => setMaxMembersPerTopic(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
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
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{isSubmitting ? "Đang tạo..." : "Xác nhận tạo lớp"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
