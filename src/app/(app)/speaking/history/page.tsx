"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";

interface SpeakingSessionHistory {
  id: string;
  mode: string;
  status: string;
  overallBand: string | number | null;
  fcBand: number | null;
  lrBand: number | null;
  graBand: number | null;
  pBand: number | null;
  createdAt: string;
  recordings: {
    id: string;
    prompt: { part: string; topic: string; questionText: string };
  }[];
}

export default function SpeakingHistoryPage() {
  const [items, setItems] = useState<SpeakingSessionHistory[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/speaking/sessions")
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d) => setItems(d.items ?? []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/speaking"
          className="text-xs text-slate-500 hover:text-slate-900 inline-flex items-center gap-1 mb-1"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Quay về ngân hàng đề Speaking
        </Link>
        <h1 className="text-2xl font-bold text-slate-900">
          Lịch sử luyện Speaking
        </h1>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">
          Đang tải lịch sử...
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
          <p className="text-sm text-slate-600 mb-3">
            Bạn chưa có bài nói nào được ghi âm.
          </p>
          <Link
            href="/speaking"
            className="inline-flex items-center rounded-lg bg-emerald-600 text-white px-4 py-2 text-sm font-medium"
          >
            Luyện Speaking ngay
          </Link>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
          {items.map((s) => (
            <div
              key={s.id}
              className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                    {s.mode === "exam" ? "Thi thử 3 Part" : "Luyện 1 câu"}
                  </span>
                  <span className="text-slate-500">
                    {s.recordings.length} bản ghi âm
                  </span>
                </div>
                <p className="text-sm font-medium text-slate-800 truncate max-w-2xl">
                  {s.recordings[0]?.prompt.questionText || "Buổi luyện Speaking"}
                </p>
                <p className="text-xs text-slate-400">
                  {new Date(s.createdAt).toLocaleString("vi-VN")}
                </p>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                {s.status === "graded" && s.overallBand != null ? (
                  <>
                    <div className="text-right">
                      <p className="text-lg font-bold text-slate-900">
                        Band {Number(s.overallBand).toFixed(1)}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {s.fcBand} / {s.lrBand} / {s.graBand} / {s.pBand}
                      </p>
                    </div>
                    <Link
                      href={`/speaking/result/${s.id}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Xem chi tiết
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </>
                ) : (
                  <span className="text-xs text-slate-400">
                    Trạng thái: {s.status}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
