"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2, Send } from "lucide-react";
import { AudioRecorder } from "@/components/speaking/AudioRecorder";
import { Part2PrepPanel } from "@/components/speaking/Part2PrepPanel";
import { QuestionSpeakerButton } from "@/components/speaking/QuestionSpeakerButton";
import { getGeminiPoolHeaders } from "@/lib/client/api-key-pool";

interface SpeakingPromptItem {
  id: string;
  part: "1" | "2" | "3";
  topic: string;
  questionText: string;
  cueCardPoints?: string[];
}

interface RecordedTurn {
  prompt: SpeakingPromptItem;
  blob: Blob | null;
  durationSec: number;
}

export default function SpeakingExamPage() {
  const router = useRouter();
  const [turns, setTurns] = useState<RecordedTurn[]>([]);
  const [stepIdx, setStepIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [prepReady, setPrepReady] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recorderSectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    async function loadExamSet() {
      setLoading(true);
      try {
        let res = await fetch("/api/speaking/prompts");
        let data = await res.json();
        let all: SpeakingPromptItem[] = data.items ?? [];

        if (all.length === 0) {
          await fetch("/api/speaking/prompts/seed", { method: "POST" });
          res = await fetch("/api/speaking/prompts");
          data = await res.json();
          all = data.items ?? [];
        }

        const p1 = all.filter((x) => x.part === "1").slice(0, 2);
        const p2 = all.filter((x) => x.part === "2").slice(0, 1);
        const p3 = all.filter((x) => x.part === "3").slice(0, 2);
        const selected = [...p1, ...p2, ...p3];
        setTurns(
          selected.map((prompt) => ({ prompt, blob: null, durationSec: 0 }))
        );
      } finally {
        setLoading(false);
      }
    }
    loadExamSet();
  }, []);

  async function handleFinishExam() {
    const recorded = turns.filter((t) => t.blob !== null);
    if (recorded.length === 0) {
      setError("Bạn cần ghi âm ít nhất 1 câu trước khi nộp bài thi.");
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      const sessRes = await fetch("/api/speaking/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "exam" }),
      });
      if (!sessRes.ok) {
        setError("Không thể khởi tạo phiên thi thử.");
        setSubmitting(false);
        return;
      }
      const { session } = await sessRes.json();

      for (let i = 0; i < recorded.length; i++) {
        const turn = recorded[i];
        if (!turn.blob) continue;
        const form = new FormData();
        form.append("audio", turn.blob, `part${turn.prompt.part}_${i + 1}.webm`);
        form.append("prompt_id", turn.prompt.id);
        form.append("sequence_order", String(i + 1));
        form.append("duration_sec", String(turn.durationSec));

        const upRes = await fetch(
          `/api/speaking/sessions/${session.id}/recordings`,
          { method: "POST", body: form }
        );
        if (!upRes.ok) {
          setError(`Lỗi tải audio câu #${i + 1}.`);
          setSubmitting(false);
          return;
        }
      }

      const gradeRes = await fetch(`/api/speaking/sessions/${session.id}/grade`, {
        method: "POST",
        headers: {
          ...getGeminiPoolHeaders(),
        },
      });
      const gradeData = await gradeRes.json();
      if (!gradeRes.ok) {
        setError(
          gradeData?.error?.message_vi || "Không thể chấm bài thi Speaking."
        );
        setSubmitting(false);
        return;
      }

      router.push(`/speaking/result/${session.id}`);
    } catch {
      setError("Lỗi kết nối khi nộp bài thi.");
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="py-12 text-center text-sm text-slate-500">
        Đang chuẩn bị bộ đề thi thử 3 Part...
      </div>
    );
  }

  if (turns.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        <p className="text-sm text-slate-600 mb-3">
          Chưa đủ câu hỏi để tạo bài thi thử.
        </p>
        <Link href="/speaking" className="text-sm text-blue-600 underline">
          Quay về ngân hàng đề Speaking
        </Link>
      </div>
    );
  }

  const current = turns[stepIdx];
  const recordedCount = turns.filter((t) => t.blob !== null).length;

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <Link
          href="/speaking"
          className="text-sm text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
        >
          <ArrowLeft className="h-4 w-4" />
          Thoát thi thử
        </Link>
        <span className="text-xs font-semibold px-3 py-1 rounded-full bg-rose-50 text-rose-700">
          Thi thử Speaking · Câu {stepIdx + 1} / {turns.length}
        </span>
      </div>

      {/* Stepper */}
      <div className="flex gap-1.5">
        {turns.map((t, idx) => (
          <button
            key={t.prompt.id}
            type="button"
            onClick={() => {
              setStepIdx(idx);
              setPrepReady(false);
            }}
            className={`flex-1 py-1.5 rounded-lg text-xs font-medium border transition flex items-center justify-center gap-1 ${
              idx === stepIdx
                ? "border-blue-600 bg-blue-50 text-blue-700"
                : t.blob
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-slate-200 bg-white text-slate-500"
            }`}
          >
            {t.blob && <CheckCircle2 className="h-3 w-3" />}
            P{t.prompt.part}
          </button>
        ))}
      </div>

      <div
        key={current.prompt.id}
        className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
      >
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>
            Part {current.prompt.part} · {current.prompt.topic}
          </span>
          {current.blob && (
            <span className="text-emerald-700 font-medium">
              Đã ghi ({current.durationSec}s)
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="text-lg font-bold text-slate-900 flex-1 min-w-[200px]">
            {current.prompt.questionText}
          </h1>
          <QuestionSpeakerButton
            text={current.prompt.questionText}
            cuePoints={current.prompt.cueCardPoints}
          />
        </div>

        {current.prompt.cueCardPoints && current.prompt.cueCardPoints.length > 0 && (
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
            <p className="text-xs font-semibold text-slate-500 uppercase">
              You should say:
            </p>
            <ul className="list-disc pl-5 text-sm text-slate-700 space-y-1">
              {current.prompt.cueCardPoints.map((pt, idx) => (
                <li key={idx}>{pt}</li>
              ))}
            </ul>
          </div>
        )}

        {current.prompt.part === "2" && (
          <Part2PrepPanel
            disabled={submitting}
            onPrepFinished={() => {
              setPrepReady(true);
              recorderSectionRef.current?.scrollIntoView({
                behavior: "smooth",
                block: "center",
              });
            }}
          />
        )}

        <div
          ref={recorderSectionRef}
          className={`rounded-2xl transition ${
            prepReady ? "ring-2 ring-emerald-500 ring-offset-2" : ""
          }`}
        >
          <AudioRecorder
            maxSeconds={current.prompt.part === "2" ? 120 : 60}
            disabled={submitting}
            onRecorded={(blob, dur) => {
              setTurns((prev) =>
                prev.map((item, i) =>
                  i === stepIdx ? { ...item, blob, durationSec: dur } : item
                )
              );
              setPrepReady(false);
            }}
          />
        </div>

        {error && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={stepIdx === 0}
            onClick={() => {
              setStepIdx(stepIdx - 1);
              setPrepReady(false);
            }}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 disabled:opacity-40"
          >
            Câu trước
          </button>

          {stepIdx < turns.length - 1 ? (
            <button
              type="button"
              onClick={() => {
                setStepIdx(stepIdx + 1);
                setPrepReady(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 text-sm font-medium"
            >
              Câu tiếp theo
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={recordedCount === 0 || submitting}
              onClick={handleFinishExam}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-5 py-2 text-sm font-semibold"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              Nộp bài thi ({recordedCount}/{turns.length} câu)
            </button>
          )}
        </div>
      </div>

      {submitting && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full text-center space-y-3 shadow-xl">
            <Loader2 className="h-8 w-8 animate-spin text-emerald-600 mx-auto" />
            <h3 className="font-bold text-slate-900">
              Đang upload & chấm toàn bộ bài thi Speaking...
            </h3>
            <p className="text-xs text-slate-500">
              AI đang nghe từng đoạn trả lời, tạo transcript và đánh giá 4 tiêu
              chí IELTS Speaking.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
