"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Clock,
  Lightbulb,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Send,
} from "lucide-react";
import { getGeminiPoolHeaders } from "@/lib/client/api-key-pool";

interface PromptData {
  id: string;
  taskType: "task1_academic" | "task2";
  topic: string;
  promptText: string;
  source: string | null;
}

interface HintData {
  outline_vi: string[];
  suggested_vocab: { word_or_phrase: string; meaning_vi: string }[];
}

function countWords(text: string): number {
  const t = text.trim();
  return t ? t.split(/\s+/).length : 0;
}

function formatSeconds(sec: number): string {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

function WritingPracticeEditor() {
  const params = useParams<{ promptId: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();

  const promptId = params.promptId;
  const initialMode = searchParams.get("mode") === "exam" ? "exam" : "practice";
  const resumeId = searchParams.get("submissionId");

  const [prompt, setPrompt] = useState<PromptData | null>(null);
  const [mode, setMode] = useState<"practice" | "exam">(initialMode);
  const [submissionId, setSubmissionId] = useState<string | null>(resumeId);
  const [essayText, setEssayText] = useState("");
  const [timeSpentSec, setTimeSpentSec] = useState(0);
  const [countdownEnabled, setCountdownEnabled] = useState(true);
  const [countdownSec, setCountdownSec] = useState(40 * 60);
  const [timerPaused, setTimerPaused] = useState(false);

  const [loading, setLoading] = useState(true);
  const [grading, setGrading] = useState(false);
  const [saveState, setSaveState] = useState<string>("Chưa lưu");
  const [error, setError] = useState<string | null>(null);
  const [showMobilePrompt, setShowMobilePrompt] = useState(true);

  // Practice hint
  const [hintLoading, setHintLoading] = useState(false);
  const [hint, setHint] = useState<HintData | null>(null);

  const autoSubmittedRef = useRef(false);
  const essayRef = useRef(essayText);
  const timeRef = useRef(timeSpentSec);
  const subIdRef = useRef(submissionId);
  essayRef.current = essayText;
  timeRef.current = timeSpentSec;
  subIdRef.current = submissionId;

  useEffect(() => {
    async function init() {
      setLoading(true);
      try {
        const promptRes = await fetch(`/api/writing/prompts/${promptId}`);
        if (!promptRes.ok) {
          setError("Không tải được đề bài.");
          return;
        }
        const promptData = await promptRes.json();
        const loadedPrompt: PromptData = promptData.prompt;
        setPrompt(loadedPrompt);
        const defaultLimit =
          loadedPrompt.taskType === "task1_academic" ? 20 * 60 : 40 * 60;
        setCountdownSec(defaultLimit);

        if (resumeId) {
          const subRes = await fetch(`/api/writing/submissions/${resumeId}`);
          if (subRes.ok) {
            const subData = await subRes.json();
            const sub = subData.submission;
            if (sub && sub.status !== "graded") {
              setSubmissionId(sub.id);
              const subEssay = sub.essayText || "";
              const subTime = sub.timeSpentSec || 0;
              setEssayText(subEssay);
              setTimeSpentSec(subTime);
              setCountdownSec(Math.max(0, defaultLimit - subTime));
              setMode(sub.mode === "exam" ? "exam" : "practice");
              setSaveState("Đã tải bản nháp");
              if (subEssay.trim()) return;
            }
          }
        }

        // Restore local draft from localStorage if available
        try {
          const rawDraft = window.localStorage.getItem(
            `ttie_writing_draft_${promptId}`
          );
          if (rawDraft) {
            const parsed = JSON.parse(rawDraft) as {
              essayText?: string;
              timeSpentSec?: number;
            };
            if (parsed.essayText && parsed.essayText.trim()) {
              setEssayText(parsed.essayText);
              const restoredSec =
                typeof parsed.timeSpentSec === "number" ? parsed.timeSpentSec : 0;
              setTimeSpentSec(restoredSec);
              setCountdownSec(Math.max(0, defaultLimit - restoredSec));
              setSaveState("Đã khôi phục bản nháp tự động");
            }
          }
        } catch {
          // Ignore invalid localStorage draft
        }
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [promptId, resumeId]);

  const examLimitSec = prompt?.taskType === "task1_academic" ? 20 * 60 : 40 * 60;
  const remainingSec = countdownSec;

  // Timer tick
  useEffect(() => {
    if (loading || grading || !prompt || timerPaused) return;
    const timer = setInterval(() => {
      setTimeSpentSec((prev) => prev + 1);
      if (countdownEnabled) {
        setCountdownSec((prev) => Math.max(0, prev - 1));
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [loading, grading, prompt, timerPaused, countdownEnabled]);

  // Auto-submit when exam countdown timer hits 0
  useEffect(() => {
    if (
      mode === "exam" &&
      countdownEnabled &&
      prompt &&
      remainingSec === 0 &&
      !autoSubmittedRef.current &&
      !grading &&
      countWords(essayRef.current) >= 5
    ) {
      autoSubmittedRef.current = true;
      handleSubmitGrade();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remainingSec, mode, countdownEnabled, prompt, grading]);

  // Auto-save draft to localStorage every 3s
  useEffect(() => {
    if (loading || grading || !prompt) return;
    const draftKey = `ttie_writing_draft_${promptId}`;
    const localTimer = setInterval(() => {
      const currentText = essayRef.current;
      if (!currentText.trim()) return;
      try {
        window.localStorage.setItem(
          draftKey,
          JSON.stringify({
            essayText: currentText,
            timeSpentSec: timeRef.current,
            updatedAt: Date.now(),
          })
        );
        setSaveState(
          `Đã lưu nháp tự động ${new Date().toLocaleTimeString("vi-VN", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          })}`
        );
      } catch {
        // Ignore storage quota errors
      }
    }, 3000);
    return () => clearInterval(localTimer);
  }, [loading, grading, prompt, promptId]);

  // Sync draft to server every 15s
  useEffect(() => {
    if (loading || grading || !prompt) return;
    const interval = setInterval(async () => {
      if (!essayRef.current.trim()) return;
      await ensureAndSaveDraft(essayRef.current, timeRef.current);
    }, 15000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, grading, prompt, mode]);

  async function ensureAndSaveDraft(text: string, sec: number): Promise<string | null> {
    try {
      if (!subIdRef.current) {
        const res = await fetch("/api/writing/submissions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            prompt_id: promptId,
            mode,
            essay_text: text,
            time_spent_sec: sec,
          }),
        });
        if (!res.ok) return null;
        const data = await res.json();
        setSubmissionId(data.submission.id);
        subIdRef.current = data.submission.id;
        setSaveState(
          `Đã lưu nháp ${new Date().toLocaleTimeString("vi-VN", {
            hour: "2-digit",
            minute: "2-digit",
          })}`
        );
        return data.submission.id;
      } else {
        const res = await fetch(`/api/writing/submissions/${subIdRef.current}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ essay_text: text, time_spent_sec: sec }),
        });
        if (res.ok) {
          setSaveState(
            `Đã lưu nháp ${new Date().toLocaleTimeString("vi-VN", {
              hour: "2-digit",
              minute: "2-digit",
            })}`
          );
        }
        return subIdRef.current;
      }
    } catch {
      return subIdRef.current;
    }
  }

  async function handleGenerateHint() {
    setHintLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/writing/prompts/${promptId}/hint`, {
        method: "POST",
        headers: {
          ...getGeminiPoolHeaders(),
        },
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message_vi || "Không tạo được gợi ý.");
        return;
      }
      setHint(data.hint);
    } catch {
      setError("Không thể kết nối máy chủ.");
    } finally {
      setHintLoading(false);
    }
  }

  async function handleSubmitGrade() {
    if (countWords(essayText) < 5) {
      setError("Bài viết quá ngắn, hãy viết ít nhất vài câu trước khi nộp.");
      return;
    }

    setError(null);
    setGrading(true);

    try {
      const id = await ensureAndSaveDraft(essayText, timeSpentSec);
      if (!id) {
        setError("Không thể tạo bản nộp bài.");
        setGrading(false);
        return;
      }

      const res = await fetch(`/api/writing/submissions/${id}/grade`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getGeminiPoolHeaders(),
        },
        body: JSON.stringify({
          essay_text: essayText,
          time_spent_sec: timeSpentSec,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(
          data?.error?.message_vi ||
            "Chấm bài thất bại. Kiểm tra lại Gemini API key trong Cài đặt."
        );
        setGrading(false);
        return;
      }

      try {
        window.localStorage.removeItem(`ttie_writing_draft_${promptId}`);
      } catch {
        // Ignore storage errors
      }
      router.push(`/writing/result/${id}`);
    } catch {
      setError("Lỗi kết nối khi chấm bài.");
      setGrading(false);
    }
  }

  if (loading) {
    return (
      <div className="py-16 text-center text-sm text-slate-500">
        Đang tải màn hình viết...
      </div>
    );
  }

  if (!prompt) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        <p className="text-sm text-red-600 mb-3">{error || "Không thấy đề bài."}</p>
        <Link href="/writing" className="text-sm text-blue-600 underline">
          Quay về danh sách đề
        </Link>
      </div>
    );
  }

  const wordCount = countWords(essayText);
  const minWords = prompt.taskType === "task1_academic" ? 150 : 250;

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/writing"
            className="text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 text-sm"
          >
            <ArrowLeft className="h-4 w-4" />
            Quay lại
          </Link>
          <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700">
            {prompt.taskType === "task1_academic" ? "Task 1" : "Task 2"}
          </span>
          <span
            className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
              mode === "exam"
                ? "bg-rose-50 text-rose-700"
                : "bg-emerald-50 text-emerald-700"
            }`}
          >
            {mode === "exam" ? "Thi thử (Chấm gắt)" : "Luyện tập"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2 py-1">
            <div
              className={`inline-flex items-center gap-1.5 text-sm font-mono font-semibold px-2 py-0.5 rounded-lg ${
                countdownEnabled && remainingSec <= 300
                  ? "bg-red-50 text-red-700"
                  : "text-slate-800"
              }`}
            >
              <Clock className="h-4 w-4" />
              {countdownEnabled
                ? formatSeconds(remainingSec)
                : formatSeconds(timeSpentSec)}
            </div>

            <button
              type="button"
              onClick={() => {
                if (!countdownEnabled && countdownSec === 0) {
                  setCountdownSec(examLimitSec);
                }
                setCountdownEnabled((v) => !v);
              }}
              title="Bật hoặc tắt đồng hồ đếm ngược"
              className={`text-[11px] font-medium px-2 py-1 rounded-md transition ${
                countdownEnabled
                  ? "bg-blue-100 text-blue-700"
                  : "bg-slate-200 text-slate-600 hover:bg-slate-300"
              }`}
            >
              {countdownEnabled ? "Đếm ngược: Bật" : "Đếm ngược: Tắt"}
            </button>

            <button
              type="button"
              onClick={() => setTimerPaused((p) => !p)}
              title={timerPaused ? "Tiếp tục đồng hồ" : "Tạm dừng đồng hồ"}
              className="p-1.5 rounded-md text-slate-600 hover:bg-slate-200 transition"
            >
              {timerPaused ? (
                <Play className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Pause className="h-3.5 w-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setCountdownSec(examLimitSec);
                setTimeSpentSec(0);
                setTimerPaused(false);
                autoSubmittedRef.current = false;
              }}
              title="Đặt lại đồng hồ"
              className="p-1.5 rounded-md text-slate-600 hover:bg-slate-200 transition"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            disabled={grading}
            onClick={handleSubmitGrade}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white px-4 py-2 text-sm font-medium"
          >
            {grading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            Nộp bài & Chấm AI
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 flex items-center justify-between gap-2">
          <span>{error}</span>
          {error.includes("API key") && (
            <Link href="/settings?tab=api-key" className="underline font-semibold shrink-0">
              Vào Cài đặt
            </Link>
          )}
        </div>
      )}

      {/* Main Split View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Prompt + Practice Hints */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <button
              type="button"
              onClick={() => setShowMobilePrompt(!showMobilePrompt)}
              className="w-full flex items-center justify-between text-left"
            >
              <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                Đề bài · {prompt.topic}
              </span>
              <span className="lg:hidden text-slate-400">
                {showMobilePrompt ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </span>
            </button>
            <div className={`${showMobilePrompt ? "block" : "hidden lg:block"} mt-3`}>
              <p className="text-sm text-slate-900 leading-relaxed whitespace-pre-wrap">
                {prompt.promptText}
              </p>
              <p className="text-xs text-slate-500 mt-3">
                Yêu cầu tối thiểu: <strong>{minWords} từ</strong>
              </p>
            </div>
          </div>

          {mode === "practice" && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Hỗ trợ luyện tập
                </span>
                <button
                  type="button"
                  disabled={hintLoading}
                  onClick={handleGenerateHint}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 px-3 py-1.5 text-xs font-medium"
                >
                  {hintLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Lightbulb className="h-3.5 w-3.5" />
                  )}
                  {hint ? "Tạo gợi ý mới" : "Gợi ý dàn ý & từ vựng"}
                </button>
              </div>

              {hint && (
                <div className="space-y-3 pt-2 border-t border-slate-100 text-xs">
                  <div>
                    <p className="font-semibold text-slate-800 mb-1">Dàn ý gợi ý:</p>
                    <ul className="list-disc pl-4 space-y-1 text-slate-600">
                      {hint.outline_vi.map((o, idx) => (
                        <li key={idx}>{o}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-800 mb-1">Từ vựng gợi ý:</p>
                    <ul className="space-y-1 text-slate-600">
                      {hint.suggested_vocab.map((v, idx) => (
                        <li key={idx}>
                          <strong className="text-slate-900">{v.word_or_phrase}</strong>:{" "}
                          {v.meaning_vi}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Editor */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col">
          <textarea
            value={essayText}
            onChange={(e) => setEssayText(e.target.value)}
            disabled={grading}
            spellCheck={false}
            autoCorrect="off"
            autoComplete="off"
            autoCapitalize="off"
            placeholder="Viết bài làm của bạn bằng tiếng Anh tại đây..."
            className="w-full flex-1 min-h-[380px] sm:min-h-[460px] resize-y border-0 focus:outline-none text-sm sm:text-base leading-relaxed text-slate-900"
          />

          <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span
              className={
                wordCount >= minWords
                  ? "text-emerald-600 font-semibold"
                  : "text-slate-600"
              }
            >
              {wordCount} / {minWords} từ tối thiểu
            </span>
            <span>{saveState}</span>
          </div>
        </div>
      </div>

      {/* Grading Overlay (S08) */}
      {grading && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full text-center space-y-3 shadow-xl">
            <Loader2 className="h-8 w-8 animate-spin text-blue-600 mx-auto" />
            <h3 className="font-bold text-slate-900">
              Giám khảo AI đang chấm bài...
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Đang đối chiếu với IELTS Band Descriptors (May 2023), bắt lỗi chi
              tiết và gợi ý viết lại từng câu. Thường mất khoảng 5–15 giây.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default function WritingPracticePage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-slate-500">
          Đang tải trình soạn thảo...
        </div>
      }
    >
      <WritingPracticeEditor />
    </Suspense>
  );
}
