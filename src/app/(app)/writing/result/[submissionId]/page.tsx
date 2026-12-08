"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  BookmarkCheck,
  BookmarkPlus,
  CheckCircle2,
  RotateCcw,
} from "lucide-react";

interface CriterionFeedback {
  band: number;
  rationale_vi: string;
  strengths_vi: string[];
  weaknesses_vi: string[];
}

interface InlineError {
  original_snippet: string;
  correction_en: string;
  category: string;
  criterion: string;
  error_pattern: string;
  explanation_vi: string;
}

interface SentenceRewrite {
  original_en: string;
  improved_en: string;
  reason_vi: string;
  criteria_improved: string[];
}

interface VocabSuggestion {
  word_or_phrase: string;
  meaning_vi: string;
  example_en: string;
}

interface GradeFeedbackJson {
  summary_vi: string;
  criteria_feedback: {
    task_response: CriterionFeedback;
    coherence_cohesion: CriterionFeedback;
    lexical_resource: CriterionFeedback;
    grammatical_range_accuracy: CriterionFeedback;
  };
  inline_errors: InlineError[];
  sentence_rewrites: SentenceRewrite[];
  vocabulary_suggestions: VocabSuggestion[];
  next_priorities_vi: string[];
}

interface ResultPayload {
  submission: {
    id: string;
    promptId: string;
    mode: string;
    essayText: string;
    wordCount: number;
    attemptNumber: number;
    submittedAt: string | null;
    prompt: {
      id: string;
      taskType: string;
      topic: string;
      promptText: string;
      modelAnswer: string | null;
    };
  };
  grade: {
    id: string;
    promptVersion: string;
    modelUsed: string;
    trOrTaBand: number;
    ccBand: number;
    lrBand: number;
    graBand: number;
    overallBand: string | number;
    feedbackJson: GradeFeedbackJson;
    inputTokens: number;
    outputTokens: number;
    createdAt: string;
  } | null;
  profile: {
    targetCriteriaJson?: {
      writing?: {
        ta_tr?: number | null;
        cc?: number | null;
        lr?: number | null;
        gra?: number | null;
      };
    };
  } | null;
  siblingAttempts: {
    id: string;
    attemptNumber: number;
    mode: string;
    grades: { overallBand: string | number }[];
  }[];
}

const CATEGORY_STYLE: Record<string, string> = {
  grammar: "bg-red-100 text-red-900 border-b-2 border-red-500",
  vocabulary: "bg-amber-100 text-amber-900 border-b-2 border-amber-500",
  spelling: "bg-purple-100 text-purple-900 border-b-2 border-purple-500",
  cohesion: "bg-blue-100 text-blue-900 border-b-2 border-blue-500",
  punctuation: "bg-slate-200 text-slate-900 border-b-2 border-slate-500",
  task: "bg-rose-100 text-rose-900 border-b-2 border-rose-500",
};

const CATEGORY_LABEL: Record<string, string> = {
  grammar: "Ngữ pháp",
  vocabulary: "Từ vựng",
  spelling: "Chính tả",
  cohesion: "Mạch lạc",
  punctuation: "Dấu câu",
  task: "Đúng yêu cầu",
};

export default function WritingResultPage() {
  const params = useParams<{ submissionId: string }>();
  const [data, setData] = useState<ResultPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"feedback" | "errors" | "rewrites" | "vocab">(
    "feedback"
  );
  const [selectedErrorIdx, setSelectedErrorIdx] = useState<number | null>(0);
  const [savedWords, setSavedWords] = useState<Record<string, boolean>>({});

  useEffect(() => {
    fetch(`/api/writing/submissions/${params.submissionId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, [params.submissionId]);

  const highlightedSegments = useMemo(() => {
    if (!data?.grade) return [];
    const text = data.submission.essayText;
    const errors = data.grade.feedbackJson.inline_errors;

    type MatchSpan = { start: number; end: number; errIdx: number };
    const spans: MatchSpan[] = [];
    errors.forEach((e, idx) => {
      const snip = e.original_snippet?.trim();
      if (!snip) return;
      const pos = text.indexOf(snip);
      if (pos !== -1) {
        const overlaps = spans.some(
          (s) => !(pos + snip.length <= s.start || pos >= s.end)
        );
        if (!overlaps) {
          spans.push({ start: pos, end: pos + snip.length, errIdx: idx });
        }
      }
    });

    spans.sort((a, b) => a.start - b.start);

    const out: { text: string; errIdx: number | null }[] = [];
    let cursor = 0;
    for (const s of spans) {
      if (s.start > cursor) {
        out.push({ text: text.slice(cursor, s.start), errIdx: null });
      }
      out.push({ text: text.slice(s.start, s.end), errIdx: s.errIdx });
      cursor = s.end;
    }
    if (cursor < text.length) {
      out.push({ text: text.slice(cursor), errIdx: null });
    }
    return out;
  }, [data]);

  async function handleSaveVocab(v: VocabSuggestion) {
    if (!data) return;
    const res = await fetch("/api/vocab", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        word_or_phrase: v.word_or_phrase,
        meaning_vi: v.meaning_vi,
        example_en: v.example_en,
        source_type: "writing",
        source_id: data.submission.id,
      }),
    });
    if (res.ok) {
      setSavedWords((prev) => ({ ...prev, [v.word_or_phrase]: true }));
    }
  }

  if (loading) {
    return (
      <div className="py-12 text-center text-sm text-slate-500">
        Đang tải kết quả chấm...
      </div>
    );
  }

  if (!data || !data.grade) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        <p className="text-sm text-slate-600 mb-3">
          Không tìm thấy kết quả chấm cho bài này.
        </p>
        <Link href="/writing" className="text-sm text-blue-600 underline">
          Quay về danh sách đề
        </Link>
      </div>
    );
  }

  const { submission, grade, profile, siblingAttempts } = data;
  const fb = grade.feedbackJson;
  const isTask1 = submission.prompt.taskType === "task1_academic";
  const tgt = profile?.targetCriteriaJson?.writing;

  const scoreCards = [
    {
      key: "tr",
      label: isTask1 ? "Task Achievement" : "Task Response",
      band: grade.trOrTaBand,
      target: tgt?.ta_tr ?? null,
    },
    {
      key: "cc",
      label: "Coherence & Cohesion",
      band: grade.ccBand,
      target: tgt?.cc ?? null,
    },
    {
      key: "lr",
      label: "Lexical Resource",
      band: grade.lrBand,
      target: tgt?.lr ?? null,
    },
    {
      key: "gra",
      label: "Grammatical Range",
      band: grade.graBand,
      target: tgt?.gra ?? null,
    },
  ];

  const activeError =
    selectedErrorIdx !== null ? fb.inline_errors[selectedErrorIdx] : null;

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/writing"
            className="text-sm text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
          >
            <ArrowLeft className="h-4 w-4" />
            Danh sách đề
          </Link>
          <span className="text-xs text-slate-400">·</span>
          <span className="text-xs text-slate-500">
            Lần #{submission.attemptNumber} ·{" "}
            {submission.mode === "exam" ? "Thi thử" : "Luyện tập"} ·{" "}
            {submission.wordCount} từ
          </span>
        </div>

        <Link
          href={`/writing/practice/${submission.promptId}?mode=${submission.mode}`}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 text-xs font-medium"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Viết lại đề này
        </Link>
      </div>

      {/* Score Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="h-16 w-16 rounded-2xl bg-blue-600 text-white flex flex-col items-center justify-center">
              <span className="text-[10px] uppercase font-medium opacity-80">
                Overall
              </span>
              <span className="text-2xl font-bold">
                {Number(grade.overallBand).toFixed(1)}
              </span>
            </div>
            <div>
              <h1 className="font-bold text-slate-900 text-lg">
                {submission.prompt.topic}
              </h1>
              <p className="text-xs text-slate-500 line-clamp-2 max-w-xl">
                {submission.prompt.promptText}
              </p>
            </div>
          </div>

          <div className="text-right text-[11px] text-slate-400">
            <p>
              Model: <strong>{grade.modelUsed}</strong> ({grade.promptVersion})
            </p>
            <p>
              Tokens: {grade.inputTokens + grade.outputTokens} (in{" "}
              {grade.inputTokens} / out {grade.outputTokens})
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {scoreCards.map((c) => {
            const gap = c.target !== null ? c.target - c.band : null;
            return (
              <div
                key={c.key}
                className="rounded-xl border border-slate-200 bg-slate-50 p-3"
              >
                <p className="text-[11px] font-medium text-slate-500 truncate">
                  {c.label}
                </p>
                <div className="flex items-baseline justify-between mt-1">
                  <span className="text-2xl font-bold text-slate-900">
                    {c.band}
                  </span>
                  {gap !== null && (
                    <span
                      className={`text-[11px] font-medium ${
                        gap > 0 ? "text-amber-700" : "text-emerald-700"
                      }`}
                    >
                      {gap > 0 ? `Còn -${gap}` : "Đạt mục tiêu"}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {siblingAttempts.length > 1 && (
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500 font-medium">Các lần viết đề này:</span>
            {siblingAttempts.map((a) => (
              <Link
                key={a.id}
                href={`/writing/result/${a.id}`}
                className={`px-2.5 py-1 rounded-full border ${
                  a.id === submission.id
                    ? "bg-blue-600 text-white border-blue-600"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                }`}
              >
                Lần {a.attemptNumber}:{" "}
                {a.grades[0] ? Number(a.grades[0].overallBand).toFixed(1) : "—"}
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* 4 Tabs */}
      <div className="flex gap-1 border-b border-slate-200 overflow-x-auto">
        {[
          { id: "feedback", label: "Nhận xét" },
          {
            id: "errors",
            label: `Bài có đánh dấu (${fb.inline_errors.length})`,
          },
          {
            id: "rewrites",
            label: `Sửa theo câu (${fb.sentence_rewrites.length})`,
          },
          { id: "vocab", label: "Từ vựng & Bài mẫu" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 whitespace-nowrap transition ${
              tab === t.id
                ? "border-blue-600 text-blue-700"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Nhận xét */}
      {tab === "feedback" && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
            <h2 className="font-semibold text-slate-900">Tổng quan</h2>
            <p className="text-sm text-slate-700 leading-relaxed">
              {fb.summary_vi}
            </p>
          </div>

          <div className="bg-blue-50 rounded-2xl border border-blue-200 p-5 space-y-2">
            <h3 className="font-semibold text-blue-900 text-sm">
              Ưu tiên cho bài viết tiếp theo
            </h3>
            <ul className="list-disc pl-5 space-y-1 text-sm text-blue-900">
              {fb.next_priorities_vi.map((p, i) => (
                <li key={i}>{p}</li>
              ))}
            </ul>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(
              [
                [
                  isTask1 ? "Task Achievement (TA)" : "Task Response (TR)",
                  fb.criteria_feedback.task_response,
                ],
                [
                  "Coherence & Cohesion (CC)",
                  fb.criteria_feedback.coherence_cohesion,
                ],
                [
                  "Lexical Resource (LR)",
                  fb.criteria_feedback.lexical_resource,
                ],
                [
                  "Grammatical Range & Accuracy (GRA)",
                  fb.criteria_feedback.grammatical_range_accuracy,
                ],
              ] as [string, CriterionFeedback][]
            ).map(([title, item]) => (
              <div
                key={title}
                className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-slate-900 text-sm">
                    {title}
                  </h3>
                  <span className="px-2.5 py-0.5 rounded-full bg-slate-900 text-white text-xs font-bold">
                    Band {item.band}
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {item.rationale_vi}
                </p>
                <div className="text-xs space-y-2 pt-2 border-t border-slate-100">
                  <div>
                    <p className="font-semibold text-emerald-700 mb-1">
                      Điểm mạnh:
                    </p>
                    <ul className="list-disc pl-4 space-y-0.5 text-slate-600">
                      {item.strengths_vi.map((s, idx) => (
                        <li key={idx}>{s}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-semibold text-rose-700 mb-1">
                      Cần khắc phục:
                    </p>
                    <ul className="list-disc pl-4 space-y-0.5 text-slate-600">
                      {item.weaknesses_vi.map((w, idx) => (
                        <li key={idx}>{w}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 2: Bài có đánh dấu */}
      {tab === "errors" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap gap-2 text-[11px]">
              {Object.entries(CATEGORY_LABEL).map(([k, label]) => (
                <span
                  key={k}
                  className={`px-2 py-0.5 rounded ${CATEGORY_STYLE[k] || ""}`}
                >
                  {label}
                </span>
              ))}
            </div>
            <div className="text-sm leading-7 text-slate-800 whitespace-pre-wrap">
              {highlightedSegments.map((seg, idx) =>
                seg.errIdx === null ? (
                  <span key={idx}>{seg.text}</span>
                ) : (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedErrorIdx(seg.errIdx)}
                    className={`px-1 rounded cursor-pointer ${
                      CATEGORY_STYLE[
                        fb.inline_errors[seg.errIdx].category
                      ] || "bg-red-100"
                    } ${
                      selectedErrorIdx === seg.errIdx
                        ? "ring-2 ring-blue-600"
                        : ""
                    }`}
                  >
                    {seg.text}
                  </button>
                )
              )}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-3">
            {activeError && (
              <div className="bg-blue-50 rounded-2xl border border-blue-200 p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-blue-900">
                    {CATEGORY_LABEL[activeError.category] || activeError.category}{" "}
                    · {activeError.criterion}
                  </span>
                </div>
                <p className="text-xs text-rose-700 line-through">
                  {activeError.original_snippet}
                </p>
                <p className="text-sm font-semibold text-emerald-700">
                  → {activeError.correction_en}
                </p>
                <p className="text-xs text-slate-700">
                  {activeError.explanation_vi}
                </p>
              </div>
            )}

            <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
              {fb.inline_errors.length === 0 ? (
                <p className="p-4 text-sm text-slate-500">
                  Không phát hiện lỗi nghiêm trọng nào.
                </p>
              ) : (
                fb.inline_errors.map((e, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedErrorIdx(idx)}
                    className={`w-full text-left p-3.5 hover:bg-slate-50 transition ${
                      selectedErrorIdx === idx ? "bg-slate-50" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] mb-1">
                      <span className="font-semibold text-slate-700">
                        #{idx + 1} · {CATEGORY_LABEL[e.category] || e.category} (
                        {e.criterion})
                      </span>
                    </div>
                    <p className="text-xs text-rose-600 line-through">
                      {e.original_snippet}
                    </p>
                    <p className="text-xs font-medium text-emerald-700">
                      → {e.correction_en}
                    </p>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Sửa theo câu */}
      {tab === "rewrites" && (
        <div className="space-y-3">
          {fb.sentence_rewrites.map((rw, idx) => (
            <div
              key={idx}
              className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">
                  Câu #{idx + 1}
                </span>
                <div className="flex gap-1">
                  {rw.criteria_improved.map((c) => (
                    <span
                      key={c}
                      className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700"
                    >
                      {c}
                    </span>
                  ))}
                </div>
              </div>
              <p className="text-sm text-slate-500 bg-slate-50 rounded-lg p-3">
                <strong className="text-slate-700">Gốc:</strong> {rw.original_en}
              </p>
              <p className="text-sm text-emerald-900 bg-emerald-50 rounded-lg p-3">
                <strong>Sửa:</strong> {rw.improved_en}
              </p>
              <p className="text-xs text-slate-600">
                <strong>Lý do:</strong> {rw.reason_vi}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Tab 4: Từ vựng & Bài mẫu */}
      {tab === "vocab" && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="font-semibold text-slate-900">
              Từ vựng & Collocations gợi ý
            </h2>
            <div className="divide-y divide-slate-100">
              {fb.vocabulary_suggestions.map((v, idx) => {
                const isSaved = Boolean(savedWords[v.word_or_phrase]);
                return (
                  <div
                    key={idx}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-semibold text-slate-900 text-sm">
                        {v.word_or_phrase}{" "}
                        <span className="font-normal text-slate-500">
                          — {v.meaning_vi}
                        </span>
                      </p>
                      <p className="text-xs text-slate-600 italic mt-0.5">
                        {v.example_en}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isSaved}
                      onClick={() => handleSaveVocab(v)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium shrink-0 ${
                        isSaved
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "border border-slate-300 text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {isSaved ? (
                        <>
                          <BookmarkCheck className="h-3.5 w-3.5" />
                          Đã lưu
                        </>
                      ) : (
                        <>
                          <BookmarkPlus className="h-3.5 w-3.5" />
                          Lưu vào sổ từ
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {submission.prompt.modelAnswer ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
              <div className="flex items-center gap-2 text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                <h2 className="font-semibold text-slate-900">
                  Bài mẫu tham khảo
                </h2>
              </div>
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                {submission.prompt.modelAnswer}
              </p>
            </div>
          ) : (
            <div className="bg-slate-50 rounded-2xl border border-slate-200 p-5 text-xs text-slate-500">
              Đề bài này chưa gắn bài mẫu tham khảo.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
