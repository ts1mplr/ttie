"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  BookmarkCheck,
  BookmarkPlus,
} from "lucide-react";

interface SpeakingCriterion {
  band: number;
  rationale_vi: string;
  strengths_vi: string[];
  weaknesses_vi: string[];
}

interface SpeakingFeedbackJson {
  summary_vi: string;
  criteria_feedback: {
    fluency_coherence: SpeakingCriterion;
    lexical_resource: SpeakingCriterion;
    grammatical_range_accuracy: SpeakingCriterion;
    pronunciation: SpeakingCriterion;
  };
  pronunciation_issues: {
    word_or_phrase: string;
    issue_vi: string;
    tip_vi: string;
  }[];
  inline_errors: {
    original_snippet: string;
    correction_en: string;
    category: string;
    criterion: string;
    explanation_vi: string;
  }[];
  vocabulary_suggestions: {
    word_or_phrase: string;
    meaning_vi: string;
    example_en: string;
  }[];
  next_priorities_vi: string[];
  inputTokens?: number;
  outputTokens?: number;
}

interface SessionDetailPayload {
  session: {
    id: string;
    mode: string;
    modelUsed: string | null;
    promptVersion: string;
    fcBand: number | null;
    lrBand: number | null;
    graBand: number | null;
    pBand: number | null;
    overallBand: string | number | null;
    feedbackJson: SpeakingFeedbackJson | null;
    recordings: {
      id: string;
      sequenceOrder: number;
      durationSec: number;
      transcriptText: string | null;
      questionFeedbackJson: {
        answer_feedback_vi?: string;
        improved_response_en?: string;
      } | null;
      prompt: {
        id: string;
        part: string;
        topic: string;
        questionText: string;
      };
    }[];
  };
  profile: {
    targetCriteriaJson?: {
      speaking?: {
        fc?: number | null;
        lr?: number | null;
        gra?: number | null;
        p?: number | null;
      };
    };
  } | null;
}

export default function SpeakingResultPage() {
  const params = useParams<{ sessionId: string }>();
  const [data, setData] = useState<SessionDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"feedback" | "transcripts" | "errors" | "vocab">(
    "feedback"
  );
  const [savedWords, setSavedWords] = useState<Record<string, boolean>>({});

  useEffect(() => {
    fetch(`/api/speaking/sessions/${params.sessionId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, [params.sessionId]);

  async function handleSaveVocab(v: {
    word_or_phrase: string;
    meaning_vi: string;
    example_en: string;
  }) {
    if (!data) return;
    const res = await fetch("/api/vocab", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        word_or_phrase: v.word_or_phrase,
        meaning_vi: v.meaning_vi,
        example_en: v.example_en,
        source_type: "speaking",
        source_id: data.session.id,
      }),
    });
    if (res.ok) {
      setSavedWords((prev) => ({ ...prev, [v.word_or_phrase]: true }));
    }
  }

  if (loading) {
    return (
      <div className="py-12 text-center text-sm text-slate-500">
        Đang tải kết quả Speaking...
      </div>
    );
  }

  if (!data || !data.session.feedbackJson) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        <p className="text-sm text-slate-600 mb-3">
          Không tìm thấy kết quả chấm cho buổi này.
        </p>
        <Link href="/speaking" className="text-sm text-blue-600 underline">
          Quay về ngân hàng đề Speaking
        </Link>
      </div>
    );
  }

  const { session, profile } = data;
  const fb = session.feedbackJson!;
  const tgt = profile?.targetCriteriaJson?.speaking;

  const cards = [
    { label: "Fluency & Coherence", band: session.fcBand ?? 0, target: tgt?.fc ?? null },
    { label: "Lexical Resource", band: session.lrBand ?? 0, target: tgt?.lr ?? null },
    { label: "Grammatical Range", band: session.graBand ?? 0, target: tgt?.gra ?? null },
    { label: "Pronunciation", band: session.pBand ?? 0, target: tgt?.p ?? null },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/speaking"
          className="text-sm text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
        >
          <ArrowLeft className="h-4 w-4" />
          Ngân hàng đề Speaking
        </Link>
        <span className="text-xs text-slate-500">
          {session.mode === "exam" ? "Thi thử 3 Part" : "Luyện tập"} ·{" "}
          {session.recordings.length} câu trả lời
        </span>
      </div>

      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="h-16 w-16 rounded-2xl bg-emerald-600 text-white flex flex-col items-center justify-center">
              <span className="text-[10px] uppercase font-medium opacity-80">
                Overall
              </span>
              <span className="text-2xl font-bold">
                {session.overallBand != null
                  ? Number(session.overallBand).toFixed(1)
                  : "—"}
              </span>
            </div>
            <div>
              <h1 className="font-bold text-slate-900 text-lg">
                Kết quả chấm Speaking
              </h1>
              <p className="text-xs text-slate-500">
                Model: <strong>{session.modelUsed || "gemini"}</strong> (
                {session.promptVersion})
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {cards.map((c) => {
            const gap = c.target !== null ? c.target - c.band : null;
            return (
              <div
                key={c.label}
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

        <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-800 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            Điểm Pronunciation do AI nghe trực tiếp audio để ước lượng, mang tính
            tham khảo. Bạn có thể nghe lại bản ghi âm bên tab{" "}
            <strong>Transcript & Nghe lại</strong> để tự đối chiếu.
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-slate-200 overflow-x-auto">
        {[
          { id: "feedback", label: "Nhận xét" },
          {
            id: "transcripts",
            label: `Transcript & Nghe lại (${session.recordings.length})`,
          },
          {
            id: "errors",
            label: `Phát âm & Lỗi (${fb.pronunciation_issues.length + fb.inline_errors.length})`,
          },
          { id: "vocab", label: "Từ vựng gợi ý" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 whitespace-nowrap transition ${
              tab === t.id
                ? "border-emerald-600 text-emerald-700"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "feedback" && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
            <h2 className="font-semibold text-slate-900">Tổng quan</h2>
            <p className="text-sm text-slate-700 leading-relaxed">
              {fb.summary_vi}
            </p>
          </div>

          <div className="bg-emerald-50 rounded-2xl border border-emerald-200 p-5 space-y-2">
            <h3 className="font-semibold text-emerald-900 text-sm">
              Ưu tiên luyện tập tiếp theo
            </h3>
            <ul className="list-disc pl-5 space-y-1 text-sm text-emerald-900">
              {fb.next_priorities_vi.map((p, i) => (
                <li key={i}>{p}</li>
              ))}
            </ul>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(
              [
                ["Fluency & Coherence (FC)", fb.criteria_feedback.fluency_coherence],
                ["Lexical Resource (LR)", fb.criteria_feedback.lexical_resource],
                [
                  "Grammatical Range & Accuracy (GRA)",
                  fb.criteria_feedback.grammatical_range_accuracy,
                ],
                ["Pronunciation (P)", fb.criteria_feedback.pronunciation],
              ] as [string, SpeakingCriterion][]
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
                      Cần cải thiện:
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

      {tab === "transcripts" && (
        <div className="space-y-4">
          {session.recordings.map((rec) => (
            <div
              key={rec.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                  Câu #{rec.sequenceOrder} · Part {rec.prompt.part} ·{" "}
                  {rec.prompt.topic}
                </span>
                <span className="text-xs text-slate-400">
                  {rec.durationSec} giây
                </span>
              </div>

              <p className="font-semibold text-slate-900 text-sm">
                {rec.prompt.questionText}
              </p>

              <audio
                controls
                src={`/api/speaking/recordings/${rec.id}/audio`}
                className="w-full h-10"
              />

              <div className="bg-slate-50 rounded-xl p-3.5 text-sm text-slate-800">
                <p className="text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Transcript của bạn
                </p>
                <p>{rec.transcriptText || "(Chưa có transcript)"}</p>
              </div>

              {rec.questionFeedbackJson?.answer_feedback_vi && (
                <p className="text-xs text-slate-600">
                  <strong>Nhận xét:</strong>{" "}
                  {rec.questionFeedbackJson.answer_feedback_vi}
                </p>
              )}

              {rec.questionFeedbackJson?.improved_response_en && (
                <div className="bg-emerald-50 rounded-xl p-3.5 text-sm text-emerald-900">
                  <p className="text-[11px] font-bold uppercase text-emerald-700 mb-1">
                    Gợi ý diễn đạt tự nhiên hơn
                  </p>
                  <p>{rec.questionFeedbackJson.improved_response_en}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === "errors" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="font-semibold text-slate-900 text-sm">
              Lỗi phát âm / ngữ điệu cần chú ý
            </h2>
            {fb.pronunciation_issues.length === 0 ? (
              <p className="text-xs text-slate-500">
                Không ghi nhận lỗi phát âm đáng kể.
              </p>
            ) : (
              <div className="space-y-3">
                {fb.pronunciation_issues.map((p, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1 text-xs"
                  >
                    <p className="font-bold text-slate-900">{p.word_or_phrase}</p>
                    <p className="text-rose-700">{p.issue_vi}</p>
                    <p className="text-emerald-700">Mẹo sửa: {p.tip_vi}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="font-semibold text-slate-900 text-sm">
              Lỗi ngữ pháp & dùng từ
            </h2>
            {fb.inline_errors.length === 0 ? (
              <p className="text-xs text-slate-500">Không phát hiện lỗi nổi bật.</p>
            ) : (
              <div className="space-y-3">
                {fb.inline_errors.map((e, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1 text-xs"
                  >
                    <p className="text-rose-700 line-through">
                      {e.original_snippet}
                    </p>
                    <p className="font-semibold text-emerald-700">
                      → {e.correction_en}
                    </p>
                    <p className="text-slate-600">{e.explanation_vi}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "vocab" && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <h2 className="font-semibold text-slate-900">
            Cụm từ & Diễn đạt nói tự nhiên gợi ý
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
      )}
    </div>
  );
}
