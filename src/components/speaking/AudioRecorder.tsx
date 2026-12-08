"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, RotateCcw, Square } from "lucide-react";

interface AudioRecorderProps {
  maxSeconds?: number;
  disabled?: boolean;
  onRecorded: (blob: Blob, durationSec: number) => void;
}

function pickSupportedMimeType(): string {
  if (typeof MediaRecorder === "undefined") return "";
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return "";
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function AudioRecorder({
  maxSeconds = 180,
  disabled = false,
  onRecorded,
}: AudioRecorderProps) {
  const [recording, setRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [audioUrl]);

  async function startRecording() {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError(
        "Trình duyệt không hỗ trợ ghi âm (hoặc cần mở qua HTTPS / localhost)."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = pickSupportedMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        const finalMime = recorder.mimeType || mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: finalMime });
        const dur = Math.max(
          1,
          Math.round((Date.now() - startTimeRef.current) / 1000)
        );
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);
        setRecording(false);
        stream.getTracks().forEach((t) => t.stop());
        onRecorded(blob, dur);
      };

      startTimeRef.current = Date.now();
      setElapsedSec(0);
      setRecording(true);
      recorder.start(250);

      timerRef.current = setInterval(() => {
        const sec = Math.floor((Date.now() - startTimeRef.current) / 1000);
        setElapsedSec(sec);
        if (sec >= maxSeconds) {
          stopRecording();
        }
      }, 300);
    } catch {
      setError(
        "Không thể truy cập micro. Vui lòng cấp quyền Microphone cho trình duyệt rồi thử lại."
      );
      setRecording(false);
    }
  }

  function stopRecording() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== "inactive") {
      rec.stop();
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-4">
      <div className="flex flex-col items-center justify-center gap-3 py-2">
        <div className="flex items-center gap-2">
          {recording && (
            <span className="h-2.5 w-2.5 rounded-full bg-red-600 animate-ping" />
          )}
          <span className="font-mono text-2xl font-bold text-slate-900">
            {formatTime(elapsedSec)}
          </span>
          <span className="text-xs text-slate-400">
            / {formatTime(maxSeconds)}
          </span>
        </div>

        {!recording ? (
          <button
            type="button"
            disabled={disabled}
            onClick={startRecording}
            className="inline-flex items-center gap-2 rounded-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white px-6 py-3 text-sm font-semibold shadow-sm transition"
          >
            {audioUrl ? (
              <>
                <RotateCcw className="h-4 w-4" />
                Ghi âm lại
              </>
            ) : (
              <>
                <Mic className="h-4 w-4" />
                Bắt đầu ghi âm
              </>
            )}
          </button>
        ) : (
          <button
            type="button"
            onClick={stopRecording}
            className="inline-flex items-center gap-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white px-6 py-3 text-sm font-semibold shadow-sm transition"
          >
            <Square className="h-4 w-4 fill-current" />
            Dừng ghi âm
          </button>
        )}
      </div>

      {audioUrl && !recording && (
        <div className="pt-3 border-t border-slate-200 space-y-1.5">
          <p className="text-xs font-medium text-slate-600">
            Nghe lại bản ghi của bạn:
          </p>
          <audio controls src={audioUrl} className="w-full h-10" />
        </div>
      )}

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
          {error}
        </div>
      )}
    </div>
  );
}
