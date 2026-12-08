"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Clock,
  History,
  Loader2,
  PenTool,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";

interface PromptItem {
  id: string;
  taskType: string;
  questionType: string | null;
  topic: string;
  promptText: string;
  source: string | null;
  visibility: string;
  isOwner: boolean;
  hasModelAnswer: boolean;
  attemptCount: number;
  latestBand: number | null;
  latestDraftId: string | null;
}

export default function WritingPromptsPage() {
  const [items, setItems] = useState<PromptItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [taskFilter, setTaskFilter] = useState<"all" | "task1_academic" | "task2">("all");
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);

  // Add prompt form
  const [taskType, setTaskType] = useState<"task1_academic" | "task2">("task2");
  const [topic, setTopic] = useState("");
  const [promptText, setPromptText] = useState("");
  const [modelAnswer, setModelAnswer] = useState("");
  const [visibility, setVisibility] = useState<"private" | "shared">("private");
  const [saving, setSaving] = useState(false);
  const [formErr, setFormErr] = useState<string | null>(null);

  async function loadPrompts() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (taskFilter !== "all") params.set("taskType", taskFilter);
      if (search.trim()) params.set("search", search.trim());
      const res = await fetch(`/api/writing/prompts?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setItems(data.items ?? []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPrompts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskFilter]);

  async function handleCreatePrompt(e: React.FormEvent) {
    e.preventDefault();
    setFormErr(null);
    setSaving(true);
    try {
      const res = await fetch("/api/writing/prompts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          task_type: taskType,
          topic,
          prompt_text: promptText,
          model_answer: modelAnswer || null,
          visibility,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormErr(data?.error?.message_vi || "Không thể tạo đề mới.");
        return;
      }
      setShowModal(false);
      setTopic("");
      setPromptText("");
      setModelAnswer("");
      await loadPrompts();
    } catch {
      setFormErr("Lỗi kết nối máy chủ.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Xóa đề bài này? Các bài làm gắn với đề cũng sẽ bị xóa.")) return;
    const res = await fetch(`/api/writing/prompts/${id}`, { method: "DELETE" });
    if (res.ok) {
      await loadPrompts();
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Ngân hàng đề Writing
          </h1>
          <p className="text-sm text-slate-500">
            Chọn đề để luyện tập có gợi ý hoặc thi thử bấm giờ
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/writing/history"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <History className="h-4 w-4" />
            Lịch sử bài làm
          </Link>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 text-sm font-medium"
          >
            <Plus className="h-4 w-4" />
            Thêm đề mới
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
        <div className="flex gap-1.5">
          {[
            { id: "all", label: "Tất cả" },
            { id: "task2", label: "Task 2" },
            { id: "task1_academic", label: "Task 1 Academic" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTaskFilter(t.id as typeof taskFilter)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                taskFilter === t.id
                  ? "bg-blue-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadPrompts();
          }}
          className="flex gap-2 w-full sm:w-72"
        >
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm chủ đề hoặc từ khóa..."
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-1.5 text-sm"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Tìm
          </button>
        </form>
      </div>

      {/* Prompt List */}
      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">
          Đang tải danh sách đề...
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
          <p className="text-sm text-slate-600 mb-3">
            Chưa có đề nào khớp bộ lọc.
          </p>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 text-white px-4 py-2 text-sm font-medium"
          >
            <Plus className="h-4 w-4" />
            Thêm đề đầu tiên
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {items.map((p) => (
            <div
              key={p.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700">
                      {p.taskType === "task1_academic" ? "Task 1" : "Task 2"}
                    </span>
                    <span className="text-xs font-medium text-slate-700 bg-slate-100 px-2.5 py-0.5 rounded-full">
                      {p.topic}
                    </span>
                    {p.source && (
                      <span className="text-xs text-slate-400">
                        · {p.source}
                      </span>
                    )}
                    {p.latestBand !== null && (
                      <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                        Gần nhất: Band {p.latestBand.toFixed(1)}
                      </span>
                    )}
                    {p.attemptCount > 0 && (
                      <span className="text-xs text-slate-500">
                        ({p.attemptCount} lần viết)
                      </span>
                    )}
                  </div>

                  {p.isOwner && (
                    <button
                      type="button"
                      onClick={() => handleDelete(p.id)}
                      title="Xóa đề"
                      className="text-slate-400 hover:text-red-600 p-1"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <p className="text-sm text-slate-800 leading-relaxed">
                  {p.promptText}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                <Link
                  href={`/writing/practice/${p.id}?mode=practice`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2 text-xs font-medium"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Luyện tập (có gợi ý)
                </Link>
                <Link
                  href={`/writing/practice/${p.id}?mode=exam`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-3.5 py-2 text-xs font-medium"
                >
                  <Clock className="h-3.5 w-3.5" />
                  Thi thử ({p.taskType === "task1_academic" ? "20'" : "40'"})
                </Link>
                {p.latestDraftId && (
                  <Link
                    href={`/writing/practice/${p.id}?submissionId=${p.latestDraftId}`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 px-3 py-2 text-xs font-medium"
                  >
                    <PenTool className="h-3.5 w-3.5" />
                    Viết tiếp bản nháp
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal thêm đề */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-900">
                Thêm đề Writing mới
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePrompt} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Loại bài
                  </label>
                  <select
                    value={taskType}
                    onChange={(e) =>
                      setTaskType(e.target.value as "task1_academic" | "task2")
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="task2">Task 2 (Essay)</option>
                    <option value="task1_academic">Task 1 Academic</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Chia sẻ
                  </label>
                  <select
                    value={visibility}
                    onChange={(e) =>
                      setVisibility(e.target.value as "private" | "shared")
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="private">Chỉ mình tôi</option>
                    <option value="shared">Chia sẻ trong nhóm</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Chủ đề (Topic)
                </label>
                <input
                  type="text"
                  required
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="Education, Environment, Technology..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nội dung đề bài
                </label>
                <textarea
                  required
                  rows={4}
                  value={promptText}
                  onChange={(e) => setPromptText(e.target.value)}
                  placeholder="Dán nguyên văn đề bài IELTS..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Bài mẫu tham khảo (tùy chọn — chỉ hiện sau khi bạn nộp bài)
                </label>
                <textarea
                  rows={3}
                  value={modelAnswer}
                  onChange={(e) => setModelAnswer(e.target.value)}
                  placeholder="Dán bài mẫu nếu có..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              {formErr && (
                <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                  {formErr}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-4 py-2 text-sm font-medium inline-flex items-center gap-2"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  Lưu đề bài
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
