"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  GraduationCap,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  Search,
} from "lucide-react";
import type { ClassroomSummary, PublicUser } from "@/types";
import { Navbar } from "@/components/Navbar";
import { ClassCard } from "@/components/ClassCard";
import { CreateClassModal } from "@/components/CreateClassModal";
import { EditClassModal } from "@/components/EditClassModal";
import { DeleteClassModal } from "@/components/DeleteClassModal";
import { DeleteAccountModal } from "@/components/DeleteAccountModal";
import { useToast } from "@/components/ToastProvider";

interface ClassesHomeProps {
  initialUser: PublicUser | null;
  initialClasses: ClassroomSummary[];
}

type ClassFilterMode = "all" | "mine";

export function ClassesHome({
  initialUser,
  initialClasses,
}: ClassesHomeProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [user, setUser] = useState<PublicUser | null>(initialUser);
  const [classes, setClasses] = useState<ClassroomSummary[]>(initialClasses);

  // Quick class code entry
  const [quickCode, setQuickCode] = useState("");
  const [isLookingUpCode, setIsLookingUpCode] = useState(false);

  // Search & filter
  const [searchQuery, setSearchQuery] = useState("");
  const [filterMode, setFilterMode] = useState<ClassFilterMode>("all");

  // Modals & action states
  const [isCreateClassOpen, setIsCreateClassOpen] = useState(false);
  const [classToEdit, setClassToEdit] = useState<ClassroomSummary | null>(null);
  const [classToDelete, setClassToDelete] = useState<ClassroomSummary | null>(
    null
  );
  const [isDeletingClass, setIsDeletingClass] = useState(false);
  const [isDeleteAccountOpen, setIsDeleteAccountOpen] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const myClassCount = useMemo(() => {
    if (!user) return 0;
    return classes.filter(
      (c) =>
        c.creatorMssv === user.mssv ||
        Boolean(user.joinedTopicsByClass?.[c.id]) ||
        Boolean(user.createdTopicsByClass?.[c.id])
    ).length;
  }, [classes, user]);

  const filteredClasses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return classes.filter((c) => {
      if (filterMode === "mine") {
        if (!user) return false;
        const isMine =
          c.creatorMssv === user.mssv ||
          Boolean(user.joinedTopicsByClass?.[c.id]) ||
          Boolean(user.createdTopicsByClass?.[c.id]);
        if (!isMine) return false;
      }

      if (!q) return true;
      return (
        c.code.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.creatorName.toLowerCase().includes(q) ||
        c.creatorMssv.toLowerCase().includes(q)
      );
    });
  }, [classes, searchQuery, filterMode, user]);

  const refreshData = async (silent = false) => {
    setIsRefreshing(true);
    try {
      const [classesRes, meRes] = await Promise.all([
        fetch("/api/classes", { cache: "no-store" }),
        fetch("/api/auth/me", { cache: "no-store" }),
      ]);
      if (classesRes.ok) {
        const data = await classesRes.json();
        setClasses(data.classes ?? []);
      }
      if (meRes.ok) {
        const meData = await meRes.json();
        setUser(meData.user ?? null);
      }
      if (!silent) {
        showToast("Đã cập nhật danh sách lớp học mới nhất.", "info");
      }
    } catch {
      if (!silent) {
        showToast("Không thể làm mới danh sách lớp.", "error");
      }
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleQuickEnterClass = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickCode.trim().toUpperCase();
    if (!trimmed) {
      showToast("Vui lòng nhập mã lớp để truy cập.", "warning");
      return;
    }

    setIsLookingUpCode(true);
    try {
      const res = await fetch(`/api/classes/${encodeURIComponent(trimmed)}`, {
        cache: "no-store",
      });
      const data = await res.json();

      if (!res.ok) {
        showToast(
          data.error || `Không tìm thấy lớp với mã "${trimmed}".`,
          "error"
        );
        return;
      }

      router.push(`/classes/${encodeURIComponent(data.classroom.code)}`);
    } catch {
      showToast("Lỗi kết nối máy chủ. Vui lòng thử lại.", "error");
    } finally {
      setIsLookingUpCode(false);
    }
  };

  const handleOpenCreateClass = () => {
    if (!user) {
      showToast("Vui lòng đăng nhập để tạo lớp học mới.", "info");
      router.push("/login");
      return;
    }
    setIsCreateClassOpen(true);
  };

  const handleConfirmDeleteClass = async (classroom: ClassroomSummary) => {
    setIsDeletingClass(true);
    try {
      const res = await fetch(`/api/classes/${classroom.id}`, {
        method: "DELETE",
      });
      const data = await res.json();

      if (!res.ok) {
        showToast(data.error || "Không thể xóa lớp học.", "error");
        await refreshData(true);
        return;
      }

      setClasses((prev) => prev.filter((c) => c.id !== classroom.id));
      if (data.user) setUser(data.user);
      setClassToDelete(null);
      showToast(data.message || "Đã xóa lớp học thành công.", "success");
    } catch {
      showToast("Lỗi kết nối máy chủ.", "error");
    } finally {
      setIsDeletingClass(false);
    }
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setUser(null);
      if (filterMode === "mine") setFilterMode("all");
      showToast("Đã đăng xuất tài khoản.", "info");
      router.refresh();
    } catch {
      showToast("Không thể đăng xuất lúc này.", "error");
    } finally {
      setIsLoggingOut(false);
    }
  };

  const handleAccountDeleted = () => {
    setUser(null);
    if (filterMode === "mine") setFilterMode("all");
    refreshData(true);
    router.refresh();
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar
        user={user}
        mode="home"
        totalClasses={classes.length}
        onOpenCreateClassModal={handleOpenCreateClass}
        onOpenDeleteAccountModal={() => setIsDeleteAccountOpen(true)}
        onLogout={handleLogout}
        isLoggingOut={isLoggingOut}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
        {/* Hero: Quick Enter by Class Code */}
        <section className="mb-8 overflow-hidden rounded-3xl border border-indigo-100 bg-gradient-to-br from-indigo-600 via-indigo-600 to-violet-700 p-6 text-white shadow-lg shadow-indigo-600/15 sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-indigo-50 backdrop-blur-sm">
                <GraduationCap className="h-3.5 w-3.5" />
                Mỗi lớp đăng ký tối đa 1 đề tài / sinh viên
              </span>
              <h2 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
                Tìm kiếm hoặc nhập mã lớp học phần
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-indigo-100">
                Nhập mã lớp do giảng viên hoặc lớp trưởng cung cấp để mở nhanh
                danh sách đề tài, hoặc chọn lớp từ danh sách bên dưới.
              </p>
            </div>

            <form
              onSubmit={handleQuickEnterClass}
              className="w-full max-w-md rounded-2xl bg-white/10 p-3 backdrop-blur-sm"
            >
              <label
                htmlFor="quick-class-code"
                className="mb-1.5 block text-xs font-semibold text-indigo-100"
              >
                Truy cập nhanh bằng mã lớp
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative flex-1">
                  <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="quick-class-code"
                    type="text"
                    value={quickCode}
                    onChange={(e) =>
                      setQuickCode(
                        e.target.value.replace(/\s+/g, "").toUpperCase()
                      )
                    }
                    placeholder="Nhập mã lớp (VD: PPNCKH01)"
                    className="w-full rounded-xl border border-white/20 bg-white py-2.5 pl-10 pr-3.5 font-mono text-sm uppercase text-slate-900 outline-none placeholder:font-sans placeholder:normal-case placeholder:text-slate-400 focus:ring-2 focus:ring-white/60"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isLookingUpCode}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
                >
                  {isLookingUpCode ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <span>Vào lớp</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </section>

        {/* Search & Filter Bar */}
        <section className="mb-6 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm lớp theo mã lớp, tên lớp, mô tả hoặc tên người tạo..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFilterMode("all")}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                filterMode === "all"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              Tất cả lớp ({classes.length})
            </button>

            {user && (
              <button
                type="button"
                onClick={() => setFilterMode("mine")}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                  filterMode === "mine"
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                Lớp của tôi ({myClassCount})
              </button>
            )}

            <button
              type="button"
              onClick={() => refreshData(false)}
              disabled={isRefreshing}
              title="Làm mới danh sách lớp"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50 sm:text-sm"
            >
              <RefreshCw
                className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`}
              />
              <span className="hidden sm:inline">Làm mới</span>
            </button>
          </div>
        </section>

        {/* Classes Grid */}
        {filteredClasses.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <GraduationCap className="h-7 w-7" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-slate-900">
              {classes.length === 0
                ? "Chưa có lớp học nào được tạo"
                : "Không tìm thấy lớp học phù hợp"}
            </h3>
            <p className="mt-1.5 max-w-md text-sm text-slate-500">
              {classes.length === 0
                ? "Hãy tạo lớp học đầu tiên để bắt đầu thêm và đăng ký đề tài nhóm theo từng lớp!"
                : "Thử thay đổi từ khóa tìm kiếm hoặc chuyển bộ lọc sang 'Tất cả lớp'."}
            </p>
            {classes.length === 0 && (
              <button
                type="button"
                onClick={handleOpenCreateClass}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                Tạo lớp đầu tiên
              </button>
            )}
          </div>
        ) : (
          <section className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredClasses.map((classroom) => (
              <ClassCard
                key={classroom.id}
                classroom={classroom}
                user={user}
                onRequestEdit={(c) => setClassToEdit(c)}
                onRequestDelete={(c) => setClassToDelete(c)}
              />
            ))}
          </section>
        )}
      </main>

      <footer className="mt-12 border-t border-slate-200 bg-white py-5 text-center text-xs text-slate-500">
        Hệ thống Đăng Ký Đề Tài Nhóm theo Lớp · Mỗi tài khoản chọn tối đa 1 đề
        tài trong mỗi lớp
      </footer>

      <CreateClassModal
        isOpen={isCreateClassOpen}
        onClose={() => setIsCreateClassOpen(false)}
        onCreated={(newClass) => setClasses((prev) => [newClass, ...prev])}
      />

      <EditClassModal
        classroom={classToEdit}
        onClose={() => setClassToEdit(null)}
        onUpdated={(updated) =>
          setClasses((prev) =>
            prev.map((c) => (c.id === updated.id ? updated : c))
          )
        }
      />

      <DeleteClassModal
        classroom={classToDelete}
        isDeleting={isDeletingClass}
        onClose={() => setClassToDelete(null)}
        onConfirm={handleConfirmDeleteClass}
      />

      <DeleteAccountModal
        isOpen={isDeleteAccountOpen}
        user={user}
        onClose={() => setIsDeleteAccountOpen(false)}
        onDeleted={handleAccountDeleted}
      />
    </div>
  );
}
