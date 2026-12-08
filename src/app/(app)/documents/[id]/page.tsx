"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  BookmarkCheck,
  BookmarkPlus,
  CheckCircle2,
  Download,
  Loader2,
  Sparkles,
} from "lucide-react";

interface ExtractedVocab {
  word_or_phrase: string;
  meaning_vi: string;
  example_en: string;
}

interface ExtractedPromptDraft {
  skill: "writing" | "speaking";
  task_or_part: string;
  topic: string;
  prompt_text: string;
  model_answer?: string | null;
}

interface DocumentDetail {
  id: string;
  title: string;
  fileType: string;
  fileSizeBytes: number;
  tags: string[];
  isExamBook: boolean;
  status: string;
  summaryVi: string | null;
  extractedVocabJson: ExtractedVocab[] | null;
  extractedPromptsDraftJson: ExtractedPromptDraft[] | null;
  createdAt: string;
}

export default function DocumentDetailPage() {
  const params = useParams<{ id: string }>();
  const [doc, setDoc] = useState<DocumentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [tab, setTab] = useState<"summary" | "vocab" | "prompts" | "file">(
    "summary"
  );
  const [savedWords, setSavedWords] = useState<Record<string, boolean>>({});
  const [selectedPrompts, setSelectedPrompts] = useState<Record<number, boolean>>(
    {}
  );
  const [importing, setImporting] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function loadDoc() {
    setLoading(true);
    try {
      const res = await fetch(`/api/documents/${params.id}`);
      if (res.ok) {
        const data = await res.json();
        setDoc(data.document);
        const drafts = (data.document?.extractedPromptsDraftJson ??
          []) as ExtractedPromptDraft[];
        const initialSel: Record<number, boolean> = {};
        drafts.forEach((_, idx) => {
          initialSel[idx] = true;
        });
        setSelectedPrompts(initialSel);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDoc();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  async function handleRunAI() {
    setErr(null);
    setMsg(null);
    setProcessing(true);
    try {
      const res = await fetch(`/api/documents/${params.id}/process`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data?.error?.message_vi || "Phân tích tài liệu thất bại.");
        return;
      }
      setMsg(`AI (${data.modelUsed}) đã phân tích xong tài liệu.`);
      await loadDoc();
    } finally {
      setProcessing(false);
    }
  }

  async function saveOneVocab(v: ExtractedVocab) {
    if (!doc) return;
    const res = await fetch("/api/vocab", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        word_or_phrase: v.word_or_phrase,
        meaning_vi: v.meaning_vi,
        example_en: v.example_en,
        source_type: "document",
        source_id: doc.id,
      }),
    });
    if (res.ok) {
      setSavedWords((prev) => ({ ...prev, [v.word_or_phrase]: true }));
    }
  }

  async function handleApprovePrompts() {
    if (!doc?.extractedPromptsDraftJson) return;
    const chosen = doc.extractedPromptsDraftJson.filter(
      (_, idx) => selectedPrompts[idx]
    );
    if (chosen.length === 0) return;

    setImporting(true);
    setErr(null);
    setMsg(null);
    try {
      const res = await fetch(`/api/documents/${doc.id}/approve-prompts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approved_prompts: chosen }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data?.error?.message_vi || "Không nhập được đề.");
        return;
      }
      setMsg(
        `Đã lưu vào ngân hàng đề: ${data.writingAdded} đề Writing, ${data.speakingAdded} câu Speaking.`
      );
    } finally {
      setImporting(false);
    }
  }

  if (loading) {
    return (
      <div className="py-12 text-center text-sm text-slate-500">
        Đang tải tài liệu...
      </div>
    );
  }

  if (!doc) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        <p className="text-sm text-red-600 mb-3">Không tìm thấy tài liệu.</p>
        <Link href="/documents" className="text-sm text-blue-600 underline">
          Quay về thư viện
        </Link>
      </div>
    );
  }

  const vocabList = Array.isArray(doc.extractedVocabJson)
    ? doc.extractedVocabJson
    : [];
  const promptDrafts = Array.isArray(doc.extractedPromptsDraftJson)
    ? doc.extractedPromptsDraftJson
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/documents"
          className="text-sm text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
        >
          <ArrowLeft className="h-4 w-4" />
          Thư viện tài liệu
        </Link>

        <button
          type="button"
          disabled={processing}
          onClick={handleRunAI}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-4 py-2 text-xs font-medium"
        >
          {processing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Sparkles className="h-3.5 w-3.5" />
          )}
          {doc.summaryVi ? "Phân tích lại bằng AI" : "AI tóm tắt & rút từ vựng"}
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-amber-50 text-amber-700">
            {doc.fileType}
          </span>
          <span className="text-xs text-slate-400">
            {new Date(doc.createdAt).toLocaleDateString("vi-VN")}
          </span>
        </div>
        <h1 className="text-xl font-bold text-slate-900">{doc.title}</h1>
      </div>

      {msg && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm text-emerald-700 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {msg}
        </div>
      )}
      {err && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-2.5 text-sm text-red-700">
          {err}
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 border-b border-slate-200 overflow-x-auto">
        {[
          { id: "summary", label: "Tóm tắt AI" },
          { id: "vocab", label: `Từ vựng (${vocabList.length})` },
          { id: "prompts", label: `Duyệt đề tách ra (${promptDrafts.length})` },
          { id: "file", label: "File gốc" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 whitespace-nowrap ${
              tab === t.id
                ? "border-blue-600 text-blue-700"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "summary" && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          {doc.summaryVi ? (
            <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
              {doc.summaryVi}
            </p>
          ) : (
            <p className="text-sm text-slate-500">
              Chưa có bản tóm tắt. Bấm nút <strong>AI tóm tắt & rút từ vựng</strong>{" "}
              ở góc trên để xử lý tài liệu này.
            </p>
          )}
        </div>
      )}

      {tab === "vocab" && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          {vocabList.length === 0 ? (
            <p className="text-sm text-slate-500">Chưa có từ vựng rút ra.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {vocabList.map((v, idx) => {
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
                      onClick={() => saveOneVocab(v)}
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
          )}
        </div>
      )}

      {tab === "prompts" && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          {promptDrafts.length === 0 ? (
            <p className="text-sm text-slate-500">
              Không có đề thi nào được tách ra từ tài liệu này.
            </p>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-500">
                  Tick chọn các đề bạn muốn đưa vào Ngân hàng đề Writing/Speaking:
                </p>
                <button
                  type="button"
                  disabled={importing}
                  onClick={handleApprovePrompts}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-medium"
                >
                  {importing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Xác nhận lưu đề đã chọn
                </button>
              </div>

              <div className="space-y-3">
                {promptDrafts.map((p, idx) => (
                  <label
                    key={idx}
                    className="flex items-start gap-3 p-4 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(selectedPrompts[idx])}
                      onChange={(e) =>
                        setSelectedPrompts((prev) => ({
                          ...prev,
                          [idx]: e.target.checked,
                        }))
                      }
                      className="mt-1"
                    />
                    <div className="space-y-1 text-sm">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-bold uppercase px-2 py-0.5 rounded bg-blue-50 text-blue-700">
                          {p.skill} · {p.task_or_part}
                        </span>
                        <span className="font-medium text-slate-700">
                          {p.topic}
                        </span>
                      </div>
                      <p className="text-slate-900">{p.prompt_text}</p>
                      {p.model_answer && (
                        <p className="text-xs text-slate-500 line-clamp-2">
                          Có kèm bài mẫu ({p.model_answer.length} ký tự)
                        </p>
                      )}
                    </div>
                  </label>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {tab === "file" && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <a
            href={`/api/documents/${doc.id}/file`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            Mở / Tải file gốc
          </a>
          {doc.fileType === "pdf" && (
            <iframe
              src={`/api/documents/${doc.id}/file`}
              className="w-full h-[520px] rounded-xl border border-slate-200"
              title={doc.title}
            />
          )}
        </div>
      )}
    </div>
  );
}
