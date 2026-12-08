"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  History,
  Loader2,
  Mic,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";

interface SpeakingPromptItem {
  id: string;
  part: "1" | "2" | "3";
  topic: string;
  quarter: string | null;
  questionText: string;
  cueCardPoints: string[];
  visibility: string;
  isOwner: boolean;
}

export default function SpeakingPromptsPage() {
  const [items, setItems] = useState<SpeakingPromptItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [partFilter, setPartFilter] = useState<"all" | "1" | "2" | "3">("all");
  const [search, setSearch] = useState("");
  const [seeding, setSeeding] = useState(false);

  // Add modal
  const [showModal, setShowModal] = useState(false);
  const [part, setPart] = useState<"1" | "2" | "3">("1");
  const [topic, setTopic] = useState("");
  const [quarter, setQuarter] = useState("2026-Q4");
  const [questionText, setQuestionText] = useState("");
  const [cuePointsText, setCuePointsText] = useState("");
  const [visibility, setVisibility] = useState<"private" | "shared">("private");
  const [saving, setSaving] = useState(false);
  const [formErr, setFormErr] = useState<string | null>(null);

  async function loadPrompts() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (partFilter !== "all") params.set("part", partFilter);
      if (search.trim()) params.set("search", search.trim());
      const res = await fetch(`/api/speaking/prompts?${params.toString()}`);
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
  }, [partFilter]);

  async function handleSeedSamples() {
    setSeeding(true);
    try {
      await fetch("/api/speaking/prompts/seed", { method: "POST" });
      await loadPrompts();
    } finally {
      setSeeding(false);
    }
  }

  async function handleCreatePrompt(e: React.FormEvent) {
    e.preventDefault();
    setFormErr(null);
    setSaving(true);
    try {
      const cuePoints =
        part === "2"
          ? cuePointsText
              .split("\n")
              .map((l) => l.trim())
              .filter(Boolean)
          : [];

      const res = await fetch("/api/speaking/prompts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          part,
          topic,
          quarter: quarter || null,
          question_text: questionText,
          cue_card_points: cuePoints.length > 0 ? cuePoints : null,
          visibility,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormErr(data?.error?.message_vi || "Không thể thêm câu hỏi.");
        return;
      }
      setShowModal(false);
      setTopic("");
      setQuestionText("");
      setCuePointsText("");
      await loadPrompts();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Xóa câu hỏi Speaking này?")) return;
    const res = await fetch(`/api/speaking/prompts/${id}`, { method: "DELETE" });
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
            Ngân hàng đề Speaking
          </h1>
          <p className="text-sm text-slate-500">
            Ghi âm trên điện thoại hoặc máy tính → AI nghe audio và chấm 4 tiêu chí
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/speaking/history"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <History className="h-4 w-4" />
            Lịch sử
          </Link>
          <Link
            href="/speaking/exam"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-sm font-medium"
          >
            <Play className="h-4 w-4" />
            Thi thử 3 Part
          </Link>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 text-sm font-medium"
          >
            <Plus className="h-4 w-4" />
            Thêm câu hỏi
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "all", label: "Tất cả" },
            { id: "1", label: "Part 1" },
            { id: "2", label: "Part 2 (Cue Card)" },
            { id: "3", label: "Part 3" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setPartFilter(t.id as typeof partFilter)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                partFilter === t.id
                  ? "bg-emerald-600 text-white"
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
              placeholder="Tìm chủ đề..."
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

      {/* List */}
      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">
          Đang tải danh sách câu hỏi...
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
          <p className="text-sm text-slate-600">
            Chưa có câu hỏi Speaking nào. Bạn có thể tự thêm hoặc nạp nhanh 6 câu
            mẫu đủ Part 1, 2, 3.
          </p>
          <div className="flex justify-center gap-2">
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedSamples}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-sm font-medium"
            >
              {seeding ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              Nạp 6 câu hỏi mẫu (Part 1–3)
            </button>
            <button
              type="button"
              onClick={() => setShowModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              <Plus className="h-4 w-4" />
              Tự thêm câu hỏi
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {items.map((p) => (
            <div
              key={p.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                      Part {p.part}
                    </span>
                    <span className="text-xs font-medium text-slate-700 bg-slate-100 px-2.5 py-0.5 rounded-full">
                      {p.topic}
                    </span>
                    {p.quarter && (
                      <span className="text-xs text-slate-400">
                        · {p.quarter}
                      </span>
                    )}
                  </div>
                  {p.isOwner && (
                    <button
                      type="button"
                      onClick={() => handleDelete(p.id)}
                      className="text-slate-400 hover:text-red-600 p-1"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <p className="text-sm font-medium text-slate-900">
                  {p.questionText}
                </p>

                {p.cueCardPoints.length > 0 && (
                  <ul className="list-disc pl-5 text-xs text-slate-600 space-y-0.5">
                    {p.cueCardPoints.map((pt, i) => (
                      <li key={i}>{pt}</li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="pt-2 border-t border-slate-100">
                <Link
                  href={`/speaking/practice/${p.id}`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 text-xs font-medium"
                >
                  <Mic className="h-3.5 w-3.5" />
                  Luyện câu này
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal thêm câu hỏi */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-900">
                Thêm câu hỏi Speaking mới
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
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Part
                  </label>
                  <select
                    value={part}
                    onChange={(e) => setPart(e.target.value as "1" | "2" | "3")}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="1">Part 1</option>
                    <option value="2">Part 2</option>
                    <option value="3">Part 3</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Quý (tùy chọn)
                  </label>
                  <input
                    type="text"
                    value={quarter}
                    onChange={(e) => setQuarter(e.target.value)}
                    placeholder="2026-Q4"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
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
                    <option value="private">Riêng tư</option>
                    <option value="shared">Nhóm kín</option>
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
                  placeholder="Hometown, Travel, Work..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Câu hỏi
                </label>
                <textarea
                  required
                  rows={3}
                  value={questionText}
                  onChange={(e) => setQuestionText(e.target.value)}
                  placeholder="Describe a person who inspired you..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              {part === "2" && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Các ý gợi ý trên Cue Card (mỗi dòng 1 ý)
                  </label>
                  <textarea
                    rows={4}
                    value={cuePointsText}
                    onChange={(e) => setCuePointsText(e.target.value)}
                    placeholder={"who this person is\nhow you know them\nand explain why..."}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              )}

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
                  Lưu câu hỏi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
