"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Loader2, Send } from "lucide-react";
import { AudioRecorder } from "@/components/speaking/AudioRecorder";
import { Part2PrepPanel } from "@/components/speaking/Part2PrepPanel";
import { QuestionSpeakerButton } from "@/components/speaking/QuestionSpeakerButton";
import { getGeminiPoolHeaders } from "@/lib/client/api-key-pool";

interface PromptDetail {
  id: string;
  part: "1" | "2" | "3";
  topic: string;
  questionText: string;
  cueCardPoints?: string[] | null;
}

export default function SpeakingPracticeSinglePage() {
  const params = useParams<{ promptId: string }>();
  const router = useRouter();

  const [prompt, setPrompt] = useState<PromptDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [durationSec, setDurationSec] = useState(0);
  const [prepReady, setPrepReady] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recorderSectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    fetch(`/api/speaking/prompts/${params.promptId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setPrompt(d?.prompt ?? null))
      .finally(() => setLoading(false));
  }, [params.promptId]);

  async function handleSubmit() {
    if (!prompt || !blob) return;
    setError(null);
    setSubmitting(true);

    try {
      const sessRes = await fetch("/api/speaking/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "practice" }),
      });
      if (!sessRes.ok) {
        setError("Không tạo được buổi luyện Speaking.");
        setSubmitting(false);
        return;
      }
      const sessData = await sessRes.json();
      const sessionId = sessData.session.id as string;

      const form = new FormData();
      form.append("audio", blob, "recording.webm");
      form.append("prompt_id", prompt.id);
      form.append("sequence_order", "1");
      form.append("duration_sec", String(durationSec));

      const upRes = await fetch(`/api/speaking/sessions/${sessionId}/recordings`, {
        method: "POST",
        body: form,
      });
      if (!upRes.ok) {
        const d = await upRes.json();
        setError(d?.error?.message_vi || "Tải file ghi âm thất bại.");
        setSubmitting(false);
        return;
      }

      const gradeRes = await fetch(`/api/speaking/sessions/${sessionId}/grade`, {
        method: "POST",
        headers: {
          ...getGeminiPoolHeaders(),
        },
      });
      const gradeData = await gradeRes.json();
      if (!gradeRes.ok) {
        setError(
          gradeData?.error?.message_vi ||
            "Chấm bài nói thất bại. Kiểm tra lại Gemini API key."
        );
        setSubmitting(false);
        return;
      }

      router.push(`/speaking/result/${sessionId}`);
    } catch {
      setError("Lỗi kết nối khi nộp bài nói.");
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="py-12 text-center text-sm text-slate-500">
        Đang tải câu hỏi...
      </div>
    );
  }

  if (!prompt) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        <p className="text-sm text-red-600 mb-3">Không tìm thấy câu hỏi.</p>
        <Link href="/speaking" className="text-sm text-blue-600 underline">
          Quay về ngân hàng đề Speaking
        </Link>
      </div>
    );
  }

  const cuePoints = Array.isArray(prompt.cueCardPoints)
    ? prompt.cueCardPoints
    : [];

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <Link
          href="/speaking"
          className="text-sm text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
        >
          <ArrowLeft className="h-4 w-4" />
          Quay lại
        </Link>
        <span className="text-xs font-semibold px-3 py-1 rounded-full bg-emerald-50 text-emerald-700">
          Luyện tập · Part {prompt.part} · {prompt.topic}
        </span>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug flex-1 min-w-[200px]">
            {prompt.questionText}
          </h1>
          <QuestionSpeakerButton
            text={prompt.questionText}
            cuePoints={cuePoints}
          />
        </div>

        {cuePoints.length > 0 && (
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
            <p className="text-xs font-semibold text-slate-500 uppercase">
              You should say:
            </p>
            <ul className="list-disc pl-5 text-sm text-slate-700 space-y-1">
              {cuePoints.map((pt, idx) => (
                <li key={idx}>{pt}</li>
              ))}
            </ul>
          </div>
        )}

        {prompt.part === "2" && (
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
            maxSeconds={prompt.part === "2" ? 120 : 90}
            disabled={submitting}
            onRecorded={(recordedBlob, dur) => {
              setBlob(recordedBlob);
              setDurationSec(dur);
              setPrepReady(false);
            }}
          />
        </div>

        {error && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700 flex items-center justify-between gap-2">
            <span>{error}</span>
            {error.includes("API key") && (
              <Link href="/settings?tab=api-key" className="underline font-semibold shrink-0">
                Vào Cài đặt
              </Link>
            )}
          </div>
        )}

        <button
          type="button"
          disabled={!blob || submitting}
          onClick={handleSubmit}
          className="w-full rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white py-3 text-sm font-semibold flex items-center justify-center gap-2 transition"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
          Nộp & Chấm điểm AI
        </button>
      </div>

      {submitting && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full text-center space-y-3 shadow-xl">
            <Loader2 className="h-8 w-8 animate-spin text-emerald-600 mx-auto" />
            <h3 className="font-bold text-slate-900">
              AI đang nghe audio & chấm điểm...
            </h3>
            <p className="text-xs text-slate-500">
              Đang tạo transcript, phân tích độ trôi chảy, phát âm và ngữ pháp.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
