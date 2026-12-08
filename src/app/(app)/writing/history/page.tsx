"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";

interface SubmissionHistoryItem {
  id: string;
  mode: string;
  status: string;
  wordCount: number;
  attemptNumber: number;
  updatedAt: string;
  prompt: {
    id: string;
    taskType: string;
    topic: string;
    promptText: string;
  };
  grades: {
    overallBand: string | number;
    trOrTaBand: number;
    ccBand: number;
    lrBand: number;
    graBand: number;
    modelUsed: string;
  }[];
}

export default function WritingHistoryPage() {
  const [items, setItems] = useState<SubmissionHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/writing/submissions")
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d) => setItems(d.items ?? []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <Link
            href="/writing"
            className="text-xs text-slate-500 hover:text-slate-900 inline-flex items-center gap-1 mb-1"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Quay về ngân hàng đề
          </Link>
          <h1 className="text-2xl font-bold text-slate-900">
            Lịch sử bài làm Writing
          </h1>
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">
          Đang tải lịch sử...
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
          <p className="text-sm text-slate-600 mb-3">
            Bạn chưa có bài viết nào.
          </p>
          <Link
            href="/writing"
            className="inline-flex items-center rounded-lg bg-blue-600 text-white px-4 py-2 text-sm font-medium"
          >
            Chọn đề để viết ngay
          </Link>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
          {items.map((s) => {
            const g = s.grades[0];
            const isGraded = s.status === "graded" && g;
            return (
              <div
                key={s.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">
                      {s.prompt.taskType === "task1_academic" ? "Task 1" : "Task 2"}
                    </span>
                    <span className="font-medium text-slate-800">
                      {s.prompt.topic}
                    </span>
                    <span className="text-slate-400">
                      · Lần #{s.attemptNumber} ·{" "}
                      {s.mode === "exam" ? "Thi thử" : "Luyện tập"} ·{" "}
                      {s.wordCount} từ
                    </span>
                  </div>
                  <p className="text-sm text-slate-600 truncate max-w-2xl">
                    {s.prompt.promptText}
                  </p>
                  <p className="text-xs text-slate-400">
                    {new Date(s.updatedAt).toLocaleString("vi-VN")}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {isGraded ? (
                    <>
                      <div className="text-right">
                        <p className="text-lg font-bold text-slate-900">
                          Band {Number(g.overallBand).toFixed(1)}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {g.trOrTaBand} / {g.ccBand} / {g.lrBand} / {g.graBand}
                        </p>
                      </div>
                      <Link
                        href={`/writing/result/${s.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Xem kết quả
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </>
                  ) : (
                    <Link
                      href={`/writing/practice/${s.prompt.id}?submissionId=${s.id}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-amber-50 border border-amber-200 px-3 py-1.5 text-xs font-medium text-amber-800"
                    >
                      {s.status === "failed" ? "Chấm lại" : "Viết tiếp nháp"}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
