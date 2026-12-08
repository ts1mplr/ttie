"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Plus,
  Search,
  Trash2,
} from "lucide-react";

interface VocabItem {
  id: string;
  wordOrPhrase: string;
  meaningVi: string;
  exampleEn: string | null;
  sourceType: string;
  masteryLevel: number;
  createdAt: string;
}

interface ErrorLogItem {
  id: string;
  skill: string;
  criterion: string;
  category: string;
  errorPattern: string;
  originalSnippet: string;
  correctionEn: string;
  explanationVi: string;
  createdAt: string;
}

interface TopPattern {
  errorPattern: string;
  category: string;
  criterion: string;
  count: number;
}

export default function NotebookPage() {
  const [tab, setTab] = useState<"vocab" | "errors">("vocab");
  const [vocab, setVocab] = useState<VocabItem[]>([]);
  const [errors, setErrors] = useState<ErrorLogItem[]>([]);
  const [topPatterns, setTopPatterns] = useState<TopPattern[]>([]);
  const [search, setSearch] = useState("");
  const [skillFilter, setSkillFilter] = useState<"all" | "writing" | "speaking">(
    "all"
  );
  const [loading, setLoading] = useState(true);

  // Manual add vocab
  const [word, setWord] = useState("");
  const [meaning, setMeaning] = useState("");
  const [example, setExample] = useState("");

  async function loadVocab() {
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    const res = await fetch(`/api/vocab?${params.toString()}`);
    if (res.ok) {
      const d = await res.json();
      setVocab(d.items ?? []);
    }
  }

  async function loadErrors() {
    const params = new URLSearchParams();
    if (skillFilter !== "all") params.set("skill", skillFilter);
    const res = await fetch(`/api/errors?${params.toString()}`);
    if (res.ok) {
      const d = await res.json();
      setErrors(d.items ?? []);
      setTopPatterns(d.topPatterns ?? []);
    }
  }

  useEffect(() => {
    setLoading(true);
    Promise.all([loadVocab(), loadErrors()]).finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skillFilter]);

  async function handleAddWord(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/vocab", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        word_or_phrase: word,
        meaning_vi: meaning,
        example_en: example || null,
        source_type: "manual",
      }),
    });
    if (res.ok) {
      setWord("");
      setMeaning("");
      setExample("");
      await loadVocab();
    }
  }

  async function toggleMastered(v: VocabItem) {
    const nextLevel = v.masteryLevel >= 3 ? 0 : 3;
    await fetch(`/api/vocab/${v.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mastery_level: nextLevel }),
    });
    await loadVocab();
  }

  async function deleteVocab(id: string) {
    await fetch(`/api/vocab/${id}`, { method: "DELETE" });
    await loadVocab();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Sổ từ vựng & Sổ lỗi sai
        </h1>
        <p className="text-sm text-slate-500">
          Từ vựng lưu từ bài chữa/tài liệu và thống kê các lỗi bạn hay lặp lại
        </p>
      </div>

      <div className="flex gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setTab("vocab")}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 inline-flex items-center gap-2 ${
            tab === "vocab"
              ? "border-blue-600 text-blue-700"
              : "border-transparent text-slate-500"
          }`}
        >
          <BookOpen className="h-4 w-4" />
          Sổ từ vựng ({vocab.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("errors")}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 inline-flex items-center gap-2 ${
            tab === "errors"
              ? "border-rose-600 text-rose-700"
              : "border-transparent text-slate-500"
          }`}
        >
          <AlertTriangle className="h-4 w-4" />
          Sổ lỗi sai ({errors.length})
        </button>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">
          Đang tải dữ liệu...
        </div>
      ) : tab === "vocab" ? (
        <div className="space-y-5">
          {/* Add manual + Search */}
          <form
            onSubmit={handleAddWord}
            className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-12 gap-2"
          >
            <input
              type="text"
              required
              value={word}
              onChange={(e) => setWord(e.target.value)}
              placeholder="Từ / cụm từ tiếng Anh"
              className="sm:col-span-3 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              required
              value={meaning}
              onChange={(e) => setMeaning(e.target.value)}
              placeholder="Nghĩa tiếng Việt"
              className="sm:col-span-4 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={example}
              onChange={(e) => setExample(e.target.value)}
              placeholder="Ví dụ (tùy chọn)"
              className="sm:col-span-3 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="sm:col-span-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 text-sm font-medium inline-flex items-center justify-center gap-1"
            >
              <Plus className="h-4 w-4" />
              Thêm
            </button>
          </form>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadVocab();
            }}
            className="flex gap-2"
          >
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm từ vựng hoặc nghĩa..."
                className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
            >
              Tìm
            </button>
          </form>

          <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
            {vocab.length === 0 ? (
              <p className="p-6 text-sm text-slate-500 text-center">
                Chưa có từ vựng nào trong sổ.
              </p>
            ) : (
              vocab.map((v) => (
                <div
                  key={v.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900">
                        {v.wordOrPhrase}
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-500">
                        {v.sourceType}
                      </span>
                    </div>
                    <p className="text-sm text-slate-600">{v.meaningVi}</p>
                    {v.exampleEn && (
                      <p className="text-xs text-slate-500 italic mt-0.5">
                        {v.exampleEn}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleMastered(v)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium border ${
                        v.masteryLevel >= 3
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : "bg-white text-slate-600 border-slate-300"
                      }`}
                    >
                      {v.masteryLevel >= 3 ? "Đã thuộc" : "Đánh dấu đã thuộc"}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteVocab(v.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex gap-1.5">
            {[
              { id: "all", label: "Tất cả" },
              { id: "writing", label: "Writing" },
              { id: "speaking", label: "Speaking" },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSkillFilter(s.id as typeof skillFilter)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                  skillFilter === s.id
                    ? "bg-rose-600 text-white"
                    : "bg-white border border-slate-200 text-slate-600"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          {topPatterns.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h2 className="font-semibold text-slate-900 text-sm">
                Top lỗi lặp lại nhiều nhất
              </h2>
              <div className="flex flex-wrap gap-2">
                {topPatterns.slice(0, 8).map((p, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs"
                  >
                    <span className="font-bold text-rose-900">
                      {p.errorPattern}
                    </span>{" "}
                    <span className="text-rose-700">
                      ({p.criterion}) · <strong>{p.count} lần</strong>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
            {errors.length === 0 ? (
              <p className="p-6 text-sm text-slate-500 text-center">
                Chưa có lỗi nào được ghi nhận. Khi bạn nộp bài Writing hoặc
                Speaking, AI sẽ tự gom lỗi vào đây.
              </p>
            ) : (
              errors.map((e) => (
                <div key={e.id} className="p-4 space-y-1 text-sm">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      {e.skill} · {e.criterion}
                    </span>
                    <span className="text-rose-700 font-medium">
                      {e.errorPattern}
                    </span>
                  </div>
                  <p className="text-rose-700 line-through text-xs">
                    {e.originalSnippet}
                  </p>
                  <p className="text-emerald-700 font-medium text-xs">
                    → {e.correctionEn}
                  </p>
                  <p className="text-xs text-slate-600">{e.explanationVi}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
