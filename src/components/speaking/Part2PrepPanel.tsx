"use client";

import { useEffect, useRef, useState } from "react";
import { Bell, Clock, Pause, Play, RotateCcw, StickyNote } from "lucide-react";

interface Part2PrepPanelProps {
  disabled?: boolean;
  onPrepFinished: () => void;
}

function playGentleBeep() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 660;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    setTimeout(() => {
      osc.stop();
      ctx.close().catch(() => undefined);
    }, 280);
  } catch {
    // Ignore audio context errors when browser blocks autoplay
  }
}

export function Part2PrepPanel({
  disabled = false,
  onPrepFinished,
}: Part2PrepPanelProps) {
  const [prepSec, setPrepSec] = useState(60);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [notes, setNotes] = useState("");
  const notifiedRef = useRef(false);

  useEffect(() => {
    if (!running || prepSec <= 0) return;
    const timer = setInterval(() => {
      setPrepSec((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [running, prepSec]);

  useEffect(() => {
    if (running && prepSec === 0 && !notifiedRef.current) {
      notifiedRef.current = true;
      setRunning(false);
      setFinished(true);
      playGentleBeep();
      onPrepFinished();
    }
  }, [running, prepSec, onPrepFinished]);

  function handleReset() {
    notifiedRef.current = false;
    setRunning(false);
    setFinished(false);
    setPrepSec(60);
  }

  function handleSkipToSpeak() {
    notifiedRef.current = true;
    setRunning(false);
    setPrepSec(0);
    setFinished(true);
    onPrepFinished();
  }

  const mm = String(Math.floor(prepSec / 60)).padStart(2, "0");
  const ss = String(prepSec % 60).padStart(2, "0");

  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 space-y-3">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
        <div className="md:col-span-5 flex flex-col justify-between rounded-xl bg-white border border-amber-200/80 p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-amber-800 inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              Chuẩn bị Part 2 (1 phút)
            </span>
            <span
              className={`font-mono text-xl font-bold ${
                finished
                  ? "text-emerald-600"
                  : prepSec <= 10 && running
                    ? "text-red-600"
                    : "text-slate-900"
              }`}
            >
              {mm}:{ss}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {!finished ? (
              <button
                type="button"
                disabled={disabled}
                onClick={() => setRunning((r) => !r)}
                className="inline-flex items-center gap-1 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white px-3 py-1.5 text-xs font-medium"
              >
                {running ? (
                  <>
                    <Pause className="h-3.5 w-3.5" />
                    Tạm dừng
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" />
                    {prepSec < 60 ? "Tiếp tục" : "Bắt đầu 1 phút"}
                  </>
                )}
              </button>
            ) : null}

            <button
              type="button"
              disabled={disabled}
              onClick={handleReset}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 px-2.5 py-1.5 text-xs font-medium"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Đặt lại
            </button>

            {!finished && (
              <button
                type="button"
                disabled={disabled}
                onClick={handleSkipToSpeak}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50 text-emerald-800 px-2.5 py-1.5 text-xs font-medium"
              >
                Nói ngay (2 phút)
              </button>
            )}
          </div>
        </div>

        <div className="md:col-span-7 flex flex-col rounded-xl bg-white border border-amber-200/80 p-3.5 space-y-2">
          <label className="text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5">
            <StickyNote className="h-3.5 w-3.5 text-amber-600" />
            Ghi chú nhanh (Take notes)
          </label>
          <textarea
            rows={4}
            spellCheck={false}
            autoCorrect="off"
            autoComplete="off"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            disabled={disabled}
            placeholder="Ghi nhanh từ khóa: Who? When? Why? Feelings? (không chấm điểm phần note này)..."
            className="w-full flex-1 rounded-lg border border-slate-200 px-2.5 py-2 text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-amber-400 resize-y"
          />
        </div>
      </div>

      {finished && (
        <div className="rounded-lg bg-emerald-100 border border-emerald-300 px-3 py-2 text-xs font-semibold text-emerald-900 flex items-center gap-2">
          <Bell className="h-4 w-4 text-emerald-700 shrink-0" />
          Hết 1 phút chuẩn bị — Đã chuyển sang chế độ ghi âm 2 phút! Hãy bấm nút &quot;Bắt đầu ghi âm&quot; bên dưới.
        </div>
      )}
    </div>
  );
}
