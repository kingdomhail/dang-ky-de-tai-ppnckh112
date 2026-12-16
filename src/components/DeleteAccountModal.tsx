"use client";

import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Eye,
  EyeOff,
  Loader2,
  UserX,
  X,
} from "lucide-react";
import type { PublicUser } from "@/types";
import { useToast } from "@/components/ToastProvider";

interface DeleteAccountModalProps {
  isOpen: boolean;
  user: PublicUser | null;
  onClose: () => void;
  onDeleted: (deletedMssv: string, deletedTopicIds: string[]) => void;
}

export function DeleteAccountModal({
  isOpen,
  user,
  onClose,
  onDeleted,
}: DeleteAccountModalProps) {
  const { showToast } = useToast();
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setPassword("");
      setError(null);
      setShowPassword(false);
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isDeleting) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isDeleting, onClose]);

  if (!isOpen || !user) return null;

  const createdCount = Object.keys(user.createdTopicsByClass ?? {}).length;
  const joinedCount = Object.keys(user.joinedTopicsByClass ?? {}).length;
  const memberOnlyCount = Math.max(0, joinedCount - createdCount);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!password) {
      setError("Vui lòng nhập mật khẩu hiện tại để xác nhận.");
      return;
    }

    setIsDeleting(true);
    try {
      const res = await fetch("/api/auth/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();

      if (!res.ok) {
        const msg = data.error || "Không thể xóa tài khoản.";
        setError(msg);
        showToast(msg, "error");
        return;
      }

      showToast(data.message || "Đã xóa tài khoản thành công.", "info");
      onDeleted(data.deletedMssv || user.mssv, data.deletedTopicIds || []);
      onClose();
    } catch {
      const msg = "Không thể kết nối đến máy chủ. Vui lòng thử lại.";
      setError(msg);
      showToast(msg, "error");
    } finally {
      setIsDeleting(false);
    }
  };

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
              <UserX className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Xóa tài khoản
              </h2>
              <p className="text-xs text-slate-500">
                {user.mssv} – {user.name}
              </p>
            </div>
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

        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
          {error && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50/70 px-4 py-3 text-xs leading-relaxed text-rose-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <div className="space-y-1">
              <p className="font-semibold">
                Tài khoản sẽ bị xóa vĩnh viễn và không thể khôi phục.
              </p>
              {createdCount > 0 && (
                <p className="text-rose-800">
                  Bạn đang là nhóm trưởng của{" "}
                  <strong>{createdCount} đề tài</strong>. Khi xóa tài khoản, các
                  đề tài này sẽ bị <strong>xóa đồng thời</strong> và các thành
                  viên khác sẽ tự động được rời nhóm.
                </p>
              )}
              {memberOnlyCount > 0 && (
                <p className="text-rose-800">
                  Bạn sẽ được tự động rút khỏi{" "}
                  <strong>{memberOnlyCount} đề tài</strong> khác đang tham gia.
                </p>
              )}
              {createdCount === 0 && memberOnlyCount === 0 && (
                <p className="text-rose-800">
                  Mọi dữ liệu tài khoản liên quan đến MSSV{" "}
                  <strong>{user.mssv}</strong> sẽ bị xóa khỏi hệ thống.
                </p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="delete-account-password"
              className="mb-1.5 block text-sm font-semibold text-slate-700"
            >
              Nhập mật khẩu hiện tại để xác nhận{" "}
              <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <input
                id="delete-account-password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Nhập mật khẩu của bạn"
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-3.5 pr-10 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-slate-600"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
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
              type="submit"
              disabled={isDeleting}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-rose-600/20 transition hover:bg-rose-700 disabled:opacity-60"
            >
              {isDeleting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <UserX className="h-4 w-4" />
              )}
              <span>
                {isDeleting ? "Đang xóa..." : "Xóa tài khoản vĩnh viễn"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
