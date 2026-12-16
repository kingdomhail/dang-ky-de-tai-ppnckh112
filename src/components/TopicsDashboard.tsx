"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  FolderKanban,
  GraduationCap,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Users,
} from "lucide-react";
import type { Classroom, PublicUser, Topic } from "@/types";
import { Navbar } from "@/components/Navbar";
import { TopicCard } from "@/components/TopicCard";
import { CreateTopicModal } from "@/components/CreateTopicModal";
import { EditTopicModal } from "@/components/EditTopicModal";
import { DeleteTopicModal } from "@/components/DeleteTopicModal";
import { DeleteAccountModal } from "@/components/DeleteAccountModal";
import { useToast } from "@/components/ToastProvider";

interface TopicsDashboardProps {
  classroom: Classroom;
  initialUser: PublicUser | null;
  initialTopics: Topic[];
}

type FilterMode = "all" | "open" | "full" | "mine";

export function TopicsDashboard({
  classroom,
  initialUser,
  initialTopics,
}: TopicsDashboardProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [user, setUser] = useState<PublicUser | null>(initialUser);
  const [topics, setTopics] = useState<Topic[]>(initialTopics);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterMode, setFilterMode] = useState<FilterMode>("all");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [topicToEdit, setTopicToEdit] = useState<Topic | null>(null);
  const [topicToDelete, setTopicToDelete] = useState<Topic | null>(null);
  const [isDeleteAccountModalOpen, setIsDeleteAccountModalOpen] =
    useState(false);
  const [busyTopicId, setBusyTopicId] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const isClassFull = topics.length >= classroom.maxTopics;

  const stats = useMemo(() => {
    const totalMembers = topics.reduce((sum, t) => sum + t.members.length, 0);
    const openTopics = topics.filter(
      (t) => t.members.length < classroom.maxMembersPerTopic
    ).length;

    const myTopicIdInClass = user?.joinedTopicsByClass?.[classroom.id] ?? null;
    const myCreatedTopicIdInClass =
      user?.createdTopicsByClass?.[classroom.id] ?? null;

    const myTopic = myTopicIdInClass
      ? topics.find((t) => t.id === myTopicIdInClass) ?? null
      : null;

    return {
      totalMembers,
      openTopics,
      myTopic,
      myCreatedTopicIdInClass,
    };
  }, [topics, user, classroom.id, classroom.maxMembersPerTopic]);

  const filteredTopics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return topics.filter((topic) => {
      if (
        filterMode === "open" &&
        topic.members.length >= classroom.maxMembersPerTopic
      ) {
        return false;
      }
      if (
        filterMode === "full" &&
        topic.members.length < classroom.maxMembersPerTopic
      ) {
        return false;
      }
      if (
        filterMode === "mine" &&
        (!user || !topic.members.some((m) => m.mssv === user.mssv))
      ) {
        return false;
      }

      if (!q) return true;
      return (
        topic.title.toLowerCase().includes(q) ||
        topic.description.toLowerCase().includes(q) ||
        topic.creatorName.toLowerCase().includes(q) ||
        topic.creatorMssv.toLowerCase().includes(q) ||
        topic.members.some(
          (m) =>
            m.name.toLowerCase().includes(q) || m.mssv.toLowerCase().includes(q)
        )
      );
    });
  }, [topics, searchQuery, filterMode, user, classroom.maxMembersPerTopic]);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(classroom.code);
      setCopiedCode(true);
      showToast(`Đã sao chép mã lớp: ${classroom.code}`, "info");
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      showToast("Không thể sao chép mã lớp.", "error");
    }
  };

  const refreshData = async (silent = false) => {
    setIsRefreshing(true);
    try {
      const [topicsRes, meRes] = await Promise.all([
        fetch(`/api/topics?classId=${encodeURIComponent(classroom.id)}`, {
          cache: "no-store",
        }),
        fetch("/api/auth/me", { cache: "no-store" }),
      ]);

      if (topicsRes.ok) {
        const topicsData = await topicsRes.json();
        setTopics(topicsData.topics ?? []);
      }
      if (meRes.ok) {
        const meData = await meRes.json();
        setUser(meData.user ?? null);
      }
      if (!silent) {
        showToast("Đã cập nhật danh sách đề tài mới nhất.", "info");
      }
    } catch {
      if (!silent) {
        showToast("Không thể làm mới dữ liệu.", "error");
      }
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleOpenCreateModal = () => {
    if (isClassFull) {
      showToast(`Lớp học đã đủ ${classroom.maxTopics} đề tài.`, "warning");
      return;
    }
    if (!user) {
      showToast("Vui lòng đăng nhập để tạo đề tài mới.", "info");
      router.push("/login");
      return;
    }
    if (user.createdTopicsByClass?.[classroom.id]) {
      showToast("Bạn đã tạo 1 đề tài trong lớp này rồi.", "warning");
      return;
    }
    if (user.joinedTopicsByClass?.[classroom.id]) {
      showToast(
        "Bạn đang tham gia 1 đề tài khác trong lớp này. Hãy rời đề tài hiện tại trước khi tạo đề tài mới.",
        "warning"
      );
      return;
    }
    setIsCreateModalOpen(true);
  };

  const handleTopicCreated = (newTopic: Topic, updatedUser: PublicUser) => {
    setTopics((prev) => [newTopic, ...prev]);
    setUser(updatedUser);
  };

  const handleTopicUpdated = (updatedTopic: Topic) => {
    setTopics((prev) =>
      prev.map((t) => (t.id === updatedTopic.id ? updatedTopic : t))
    );
  };

  const handleJoinTopic = async (topicId: string) => {
    if (!user) {
      router.push("/login");
      return;
    }

    setBusyTopicId(topicId);
    try {
      const res = await fetch(`/api/topics/${topicId}/join`, {
        method: "POST",
      });
      const data = await res.json();

      if (!res.ok) {
        showToast(data.error || "Không thể tham gia đề tài.", "error");
        await refreshData(true);
        return;
      }

      setTopics((prev) =>
        prev.map((t) => (t.id === topicId ? data.topic : t))
      );
      setUser(data.user);
      showToast(data.message || "Tham gia đề tài thành công!", "success");
    } catch {
      showToast("Lỗi kết nối máy chủ. Vui lòng thử lại.", "error");
    } finally {
      setBusyTopicId(null);
    }
  };

  const handleLeaveTopic = async (topicId: string) => {
    setBusyTopicId(topicId);
    try {
      const res = await fetch(`/api/topics/${topicId}/leave`, {
        method: "POST",
      });
      const data = await res.json();

      if (!res.ok) {
        showToast(data.error || "Không thể rời đề tài.", "error");
        await refreshData(true);
        return;
      }

      setTopics((prev) =>
        prev.map((t) => (t.id === topicId ? data.topic : t))
      );
      setUser(data.user);
      showToast(data.message || "Đã rời khỏi đề tài.", "info");
    } catch {
      showToast("Lỗi kết nối máy chủ. Vui lòng thử lại.", "error");
    } finally {
      setBusyTopicId(null);
    }
  };

  const handleConfirmDeleteTopic = async (topic: Topic) => {
    setBusyTopicId(topic.id);
    try {
      const res = await fetch(`/api/topics/${topic.id}`, {
        method: "DELETE",
      });
      const data = await res.json();

      if (!res.ok) {
        showToast(data.error || "Không thể xóa đề tài.", "error");
        await refreshData(true);
        return;
      }

      setTopics((prev) => prev.filter((t) => t.id !== topic.id));
      if (data.user) {
        setUser(data.user);
      }
      setTopicToDelete(null);
      showToast(data.message || "Đã xóa đề tài thành công.", "success");
    } catch {
      showToast("Lỗi kết nối máy chủ. Vui lòng thử lại.", "error");
    } finally {
      setBusyTopicId(null);
    }
  };

  const handleAccountDeleted = (
    deletedMssv: string,
    deletedTopicIds: string[]
  ) => {
    const deletedSet = new Set(deletedTopicIds);
    setUser(null);
    setTopics((prev) =>
      prev
        .filter((t) => !deletedSet.has(t.id) && t.creatorMssv !== deletedMssv)
        .map((t) => ({
          ...t,
          members: t.members.filter((m) => m.mssv !== deletedMssv),
        }))
    );
    if (filterMode === "mine") setFilterMode("all");
    router.refresh();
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

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar
        user={user}
        mode="class"
        classroom={classroom}
        totalTopics={topics.length}
        onOpenCreateTopicModal={handleOpenCreateModal}
        onOpenDeleteAccountModal={() => setIsDeleteAccountModalOpen(true)}
        onLogout={handleLogout}
        isLoggingOut={isLoggingOut}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
        {/* Classroom Info Header */}
        <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 font-mono text-xs font-bold tracking-wide text-indigo-700">
                  <GraduationCap className="h-3.5 w-3.5" />
                  Mã lớp: {classroom.code}
                </span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-indigo-700"
                >
                  {copiedCode ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Đã sao chép</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Sao chép mã</span>
                    </>
                  )}
                </button>
              </div>

              <h2 className="mt-2.5 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                {classroom.name}
              </h2>
              {classroom.description && (
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  {classroom.description}
                </p>
              )}
              <p className="mt-2 text-xs text-slate-500">
                Người tạo lớp:{" "}
                <strong className="text-slate-700">
                  {classroom.creatorMssv} - {classroom.creatorName}
                </strong>
              </p>
            </div>

            <Link
              href="/"
              className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 sm:text-sm"
            >
              <ArrowLeft className="h-4 w-4" />
              Đổi lớp khác
            </Link>
          </div>
        </section>

        {/* Class Full Limit Banner */}
        {isClassFull && (
          <div className="mb-6 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-rose-900 shadow-sm">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <p className="text-sm font-bold">
                Lớp đã đạt giới hạn tối đa {classroom.maxTopics}/
                {classroom.maxTopics} đề tài
              </p>
              <p className="mt-0.5 text-xs text-rose-700 sm:text-sm">
                Chức năng tạo đề tài mới trong lớp này đã tạm khóa. Sinh viên
                chưa có nhóm vui lòng chọn tham gia các đề tài còn chỗ bên dưới.
              </p>
            </div>
          </div>
        )}

        {/* Stats Row */}
        <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Đề tài trong lớp
              </p>
              <FolderKanban className="h-4 w-4 text-indigo-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {topics.length}
              <span className="text-base font-medium text-slate-400">
                /{classroom.maxTopics}
              </span>
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {isClassFull
                ? "Đã đạt số lượng tối đa"
                : `Còn tạo thêm được ${classroom.maxTopics - topics.length} đề tài`}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Sinh viên đã đăng ký
              </p>
              <Users className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {stats.totalMembers}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Tối đa {classroom.maxMembersPerTopic} sinh viên mỗi đề tài
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Đề tài còn chỗ
              </p>
              <Sparkles className="h-4 w-4 text-amber-500" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {stats.openTopics}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {topics.length - stats.openTopics} đề tài đã đủ thành viên
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Trạng thái trong lớp
              </p>
              <CheckCircle2
                className={`h-4 w-4 ${
                  stats.myTopic ? "text-emerald-600" : "text-slate-400"
                }`}
              />
            </div>
            {!user ? (
              <>
                <p className="mt-2 text-base font-bold text-slate-700">
                  Chưa đăng nhập
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Đăng nhập bằng MSSV để tạo hoặc chọn đề tài
                </p>
              </>
            ) : stats.myTopic ? (
              <>
                <p className="mt-2 truncate text-base font-bold text-indigo-700">
                  {stats.myTopic.title}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {stats.myCreatedTopicIdInClass === stats.myTopic.id
                    ? "Vai trò: Nhóm trưởng (người tạo)"
                    : "Vai trò: Thành viên nhóm"}
                </p>
              </>
            ) : (
              <>
                <p className="mt-2 text-base font-bold text-amber-600">
                  Chưa chọn đề tài
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Mỗi lớp bạn được chọn 1 đề tài duy nhất
                </p>
              </>
            )}
          </div>
        </section>

        {/* Search & Filters */}
        <section className="mb-6 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo tên đề tài, mô tả, MSSV hoặc tên thành viên..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "all", label: `Tất cả (${topics.length})` },
                { id: "open", label: `Còn chỗ (${stats.openTopics})` },
                {
                  id: "full",
                  label: `Đã đầy (${topics.length - stats.openTopics})`,
                },
                ...(user ? [{ id: "mine", label: "Đề tài của tôi" }] : []),
              ] as { id: FilterMode; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterMode(tab.id)}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                  filterMode === tab.id
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {tab.label}
              </button>
            ))}

            <button
              type="button"
              onClick={() => refreshData(false)}
              disabled={isRefreshing}
              title="Làm mới danh sách đề tài"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50 sm:text-sm"
            >
              <RefreshCw
                className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`}
              />
              <span className="hidden sm:inline">Làm mới</span>
            </button>
          </div>
        </section>

        {/* Topics Grid */}
        {filteredTopics.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <FolderKanban className="h-7 w-7" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-slate-900">
              {topics.length === 0
                ? "Lớp này chưa có đề tài nào"
                : "Không tìm thấy đề tài phù hợp"}
            </h3>
            <p className="mt-1.5 max-w-md text-sm text-slate-500">
              {topics.length === 0
                ? "Hãy là người đầu tiên đề xuất đề tài nhóm trong lớp để các bạn sinh viên khác cùng tham gia!"
                : "Thử thay đổi từ khóa tìm kiếm hoặc chuyển bộ lọc sang 'Tất cả'."}
            </p>
            {topics.length === 0 && !isClassFull && (
              <button
                type="button"
                onClick={handleOpenCreateModal}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                Tạo đề tài đầu tiên
              </button>
            )}
          </div>
        ) : (
          <section className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredTopics.map((topic) => (
              <TopicCard
                key={topic.id}
                topic={topic}
                maxMembers={classroom.maxMembersPerTopic}
                user={user}
                busyTopicId={busyTopicId}
                onJoin={handleJoinTopic}
                onLeave={handleLeaveTopic}
                onRequestEdit={(t) => setTopicToEdit(t)}
                onRequestDelete={(t) => setTopicToDelete(t)}
              />
            ))}
          </section>
        )}
      </main>

      <footer className="mt-12 border-t border-slate-200 bg-white py-5 text-center text-xs text-slate-500">
        Lớp {classroom.code} – {classroom.name} · Tối đa {classroom.maxTopics}{" "}
        đề tài · Tối đa {classroom.maxMembersPerTopic} sinh viên/nhóm
      </footer>

      <CreateTopicModal
        isOpen={isCreateModalOpen}
        classroom={classroom}
        totalTopics={topics.length}
        onClose={() => setIsCreateModalOpen(false)}
        onCreated={handleTopicCreated}
      />

      <EditTopicModal
        topic={topicToEdit}
        onClose={() => setTopicToEdit(null)}
        onUpdated={handleTopicUpdated}
      />

      <DeleteTopicModal
        topic={topicToDelete}
        isDeleting={Boolean(topicToDelete && busyTopicId === topicToDelete.id)}
        onClose={() => setTopicToDelete(null)}
        onConfirm={handleConfirmDeleteTopic}
      />

      <DeleteAccountModal
        isOpen={isDeleteAccountModalOpen}
        user={user}
        onClose={() => setIsDeleteAccountModalOpen(false)}
        onDeleted={handleAccountDeleted}
      />
    </div>
  );
}
