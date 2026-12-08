"use client";

import { useEffect, useState } from "react";
import { Square, Volume2 } from "lucide-react";

interface QuestionSpeakerButtonProps {
  text: string;
  cuePoints?: string[];
}

function pickEnglishVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;
  const gb = voices.find((v) => v.lang.toLowerCase().startsWith("en-gb"));
  if (gb) return gb;
  const us = voices.find((v) => v.lang.toLowerCase().startsWith("en-us"));
  if (us) return us;
  const anyEn = voices.find((v) => v.lang.toLowerCase().startsWith("en"));
  return anyEn ?? null;
}

export function QuestionSpeakerButton({
  text,
  cuePoints,
}: QuestionSpeakerButtonProps) {
  const [supported, setSupported] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    const ok =
      typeof window !== "undefined" &&
      "speechSynthesis" in window &&
      typeof SpeechSynthesisUtterance !== "undefined";
    setSupported(ok);

    if (!ok) return;
    window.speechSynthesis.getVoices();
    return () => {
      window.speechSynthesis.cancel();
    };
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }, [text]);

  if (!supported) return null;

  function handleToggle() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;

    if (speaking) {
      synth.cancel();
      setSpeaking(false);
      return;
    }

    synth.cancel();
    const fullText =
      cuePoints && cuePoints.length > 0
        ? `${text}. You should say: ${cuePoints.join(". ")}`
        : text;

    const utterance = new SpeechSynthesisUtterance(fullText);
    const preferredVoice = pickEnglishVoice(synth.getVoices());
    if (preferredVoice) {
      utterance.voice = preferredVoice;
      utterance.lang = preferredVoice.lang;
    } else {
      utterance.lang = "en-GB";
    }
    utterance.rate = 0.95;

    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);

    setSpeaking(true);
    synth.speak(utterance);
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      title={speaking ? "Dừng đọc câu hỏi" : "Nghe đọc câu hỏi (Anh-Anh / Anh-Mỹ)"}
      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition shrink-0 ${
        speaking
          ? "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
          : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
      }`}
    >
      {speaking ? (
        <>
          <Square className="h-3.5 w-3.5 fill-current" />
          Dừng đọc
        </>
      ) : (
        <>
          <Volume2 className="h-3.5 w-3.5 text-blue-600" />
          Đọc câu hỏi
        </>
      )}
    </button>
  );
}
