"use client";

import { useEffect, useState } from "react";
import { Loader2, Play, Plus, SlidersHorizontal, Trash2 } from "lucide-react";

interface SampleItem {
  id: string;
  taskType: string;
  promptText: string;
  expectedOverall: string | number;
  sourceLabel: string;
}

interface CalibrationRunItem {
  id: string;
  promptVersion: string;
  modelUsed: string;
  mode: string;
  sampleCount: number;
  maeOverall: string | number;
  resultsJson: {
    sourceLabel: string;
    expectedOverall: number;
    aiOverall: number;
    diff: number;
  }[];
  createdAt: string;
}

export default function CalibrationPage() {
  const [samples, setSamples] = useState<SampleItem[]>([]);
  const [runs, setRuns] = useState<CalibrationRunItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [promptText, setPromptText] = useState("");
  const [essayText, setEssayText] = useState("");
  const [expectedOverall, setExpectedOverall] = useState("6.5");
  const [sourceLabel, setSourceLabel] = useState("Cambridge Sample");

  async function loadAll() {
    setLoading(true);
    try {
      const [sRes, rRes] = await Promise.all([
        fetch("/api/calibration/samples"),
        fetch("/api/calibration/runs"),
      ]);
      if (sRes.ok) {
        const d = await sRes.json();
        setSamples(d.items ?? []);
      }
      if (rRes.ok) {
        const d = await rRes.json();
        setRuns(d.items ?? []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleAddSample(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/calibration/samples", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        task_type: "task2",
        prompt_text: promptText,
        essay_text: essayText,
        expected_overall: Number(expectedOverall),
        source_label: sourceLabel,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data?.error?.message_vi || "Không thêm được bài mẫu chuẩn.");
      return;
    }
    setPromptText("");
    setEssayText("");
    await loadAll();
  }

  async function handleDeleteSample(id: string) {
    await fetch(`/api/calibration/samples/${id}`, { method: "DELETE" });
    await loadAll();
  }

  async function handleRunCalibration() {
    setError(null);
    setRunning(true);
    try {
      const res = await fetch("/api/calibration/runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "exam" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message_vi || "Chạy hiệu chỉnh thất bại.");
        return;
      }
      await loadAll();
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Bộ hiệu chỉnh AI (Calibration)
          </h1>
          <p className="text-sm text-slate-500">
            Đo độ lệch (MAE) giữa điểm giám khảo thật và điểm AI chấm (mục tiêu
            ≤ 0.5 band)
          </p>
        </div>
        <button
          type="button"
          disabled={running || samples.length === 0}
          onClick={handleRunCalibration}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-4 py-2 text-sm font-medium"
        >
          {running ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Play className="h-4 w-4" />
          )}
          Chạy kiểm tra ({samples.length} mẫu)
        </button>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-2.5 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Add Sample Form */}
      <form
        onSubmit={handleAddSample}
        className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
      >
        <div className="flex items-center gap-2 font-semibold text-slate-900 text-sm">
          <SlidersHorizontal className="h-4 w-4 text-blue-600" />
          Thêm bài đã có điểm giám khảo chuẩn
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            required
            value={sourceLabel}
            onChange={(e) => setSourceLabel(e.target.value)}
            placeholder="Nguồn (vd: Cambridge 18 Test 1)"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            value={expectedOverall}
            onChange={(e) => setExpectedOverall(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            {["4.5", "5.0", "5.5", "6.0", "6.5", "7.0", "7.5", "8.0", "8.5"].map(
              (b) => (
                <option key={b} value={b}>
                  Band chuẩn: {b}
                </option>
              )
            )}
          </select>
        </div>

        <textarea
          required
          rows={2}
          value={promptText}
          onChange={(e) => setPromptText(e.target.value)}
          placeholder="Đề bài Writing Task 2..."
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />

        <textarea
          required
          rows={4}
          value={essayText}
          onChange={(e) => setEssayText(e.target.value)}
          placeholder="Nguyên văn bài làm của thí sinh (giữ nguyên lỗi gốc)..."
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />

        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 text-xs font-medium"
        >
          <Plus className="h-3.5 w-3.5" />
          Thêm vào bộ kiểm tra
        </button>
      </form>

      {loading ? (
        <div className="py-8 text-center text-sm text-slate-500">
          Đang tải bộ hiệu chỉnh...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="font-semibold text-slate-900 text-sm">
              Danh sách bài chuẩn ({samples.length})
            </h2>
            <div className="divide-y divide-slate-100">
              {samples.map((s) => (
                <div
                  key={s.id}
                  className="py-3 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-800">
                      {s.sourceLabel} · Band {Number(s.expectedOverall).toFixed(1)}
                    </p>
                    <p className="text-slate-500 truncate">{s.promptText}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteSample(s.id)}
                    className="p-1 text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="font-semibold text-slate-900 text-sm">
              Lịch sử chạy kiểm tra ({runs.length})
            </h2>
            {runs.map((r) => (
              <div
                key={r.id}
                className="rounded-xl border border-slate-200 p-3 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900">
                    {r.promptVersion} · {r.modelUsed}
                  </span>
                  <span
                    className={`font-bold px-2 py-0.5 rounded-full ${
                      Number(r.maeOverall) <= 0.5
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-amber-50 text-amber-700"
                    }`}
                  >
                    MAE: ±{Number(r.maeOverall).toFixed(2)}
                  </span>
                </div>
                <div className="space-y-1">
                  {r.resultsJson.map((item, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between text-slate-600"
                    >
                      <span>{item.sourceLabel}</span>
                      <span>
                        Thật {item.expectedOverall} → AI {item.aiOverall} (
                        {item.diff >= 0 ? `+${item.diff}` : item.diff})
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
