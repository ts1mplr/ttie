"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";

interface DocumentListItem {
  id: string;
  title: string;
  fileType: string;
  fileSizeBytes: number;
  tags: string[];
  isExamBook: boolean;
  visibility: string;
  status: string;
  isOwner: boolean;
  hasSummary: boolean;
  createdAt: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function DocumentsPage() {
  const [items, setItems] = useState<DocumentListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [tagFilter, setTagFilter] = useState("");
  const [showModal, setShowModal] = useState(false);

  // Upload form
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [tags, setTags] = useState("");
  const [isExamBook, setIsExamBook] = useState(false);
  const [visibility, setVisibility] = useState<"private" | "shared">("private");
  const [uploading, setUploading] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadDocs() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (tagFilter.trim()) params.set("tag", tagFilter.trim());
      const res = await fetch(`/api/documents?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setItems(data.items ?? []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDocs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("title", title.trim() || file.name);
      form.append("tags", tags);
      form.append("is_exam_book", String(isExamBook));
      form.append("visibility", visibility);

      const res = await fetch("/api/documents", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message_vi || "Tải tài liệu lên thất bại.");
        return;
      }

      setShowModal(false);
      setFile(null);
      setTitle("");
      setTags("");
      setIsExamBook(false);
      await loadDocs();
    } catch {
      setError("Lỗi kết nối khi upload.");
    } finally {
      setUploading(false);
    }
  }

  async function handleProcess(docId: string) {
    setError(null);
    setProcessingId(docId);
    try {
      const res = await fetch(`/api/documents/${docId}/process`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message_vi || "AI phân tích tài liệu thất bại.");
        return;
      }
      await loadDocs();
    } catch {
      setError("Lỗi kết nối khi gọi AI.");
    } finally {
      setProcessingId(null);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Xóa tài liệu này?")) return;
    const res = await fetch(`/api/documents/${id}`, { method: "DELETE" });
    if (res.ok) await loadDocs();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Thư viện tài liệu
          </h1>
          <p className="text-sm text-slate-500">
            Upload PDF, DOCX, ảnh bài giảng → AI tóm tắt & rút từ vựng
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 text-sm font-medium self-start"
        >
          <Plus className="h-4 w-4" />
          Upload tài liệu
        </button>
      </div>

      {/* Filter */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadDocs();
        }}
        className="bg-white rounded-2xl border border-slate-200 p-4 flex gap-2"
      >
        <input
          type="text"
          value={tagFilter}
          onChange={(e) => setTagFilter(e.target.value)}
          placeholder="Lọc theo nhãn (vd: writing, unit 3, environment...)"
          className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
        />
        <button
          type="submit"
          className="rounded-lg border border-slate-300 px-4 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          Lọc
        </button>
      </form>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 flex items-center justify-between">
          <span>{error}</span>
          {error.includes("API key") && (
            <Link href="/settings?tab=api-key" className="underline font-semibold">
              Vào Cài đặt
            </Link>
          )}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">
          Đang tải thư viện tài liệu...
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
          <FileText className="h-8 w-8 text-amber-500 mx-auto" />
          <p className="text-sm text-slate-600">
            Chưa có tài liệu nào. Hãy upload file PDF/DOCX từ khóa học của bạn.
          </p>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 text-white px-4 py-2 text-sm font-medium"
          >
            <Upload className="h-4 w-4" />
            Upload tài liệu đầu tiên
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {items.map((d) => (
            <div
              key={d.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-amber-50 text-amber-700">
                    {d.fileType}
                  </span>
                  <span className="text-xs text-slate-400">
                    {formatBytes(d.fileSizeBytes)}
                  </span>
                  {d.isExamBook && (
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-purple-50 text-purple-700">
                      Sách đề / Bài mẫu
                    </span>
                  )}
                  {d.status === "ready" ? (
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 inline-flex items-center gap-1">
                      <CheckCircle2 className="h-3 w-3" />
                      AI đã tóm tắt
                    </span>
                  ) : (
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                      {d.status === "failed" ? "Xử lý lỗi" : "Chưa tóm tắt"}
                    </span>
                  )}
                </div>

                <Link
                  href={`/documents/${d.id}`}
                  className="block font-semibold text-slate-900 hover:text-blue-700 truncate"
                >
                  {d.title}
                </Link>

                {d.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {d.tags.map((t) => (
                      <span
                        key={t}
                        className="text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-600"
                      >
                        #{t}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {!d.hasSummary && (
                  <button
                    type="button"
                    disabled={processingId === d.id}
                    onClick={() => handleProcess(d.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-3.5 py-2 text-xs font-medium"
                  >
                    {processingId === d.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                    AI tóm tắt & rút từ
                  </button>
                )}

                <Link
                  href={`/documents/${d.id}`}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Xem chi tiết
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>

                {d.isOwner && (
                  <button
                    type="button"
                    onClick={() => handleDelete(d.id)}
                    className="p-2 text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Upload */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-900">
                Upload tài liệu khóa học
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleUpload} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Chọn file (PDF, DOCX, TXT, PNG/JPG — tối đa 18MB)
                </label>
                <input
                  type="file"
                  required
                  accept=".pdf,.docx,.txt,.png,.jpg,.jpeg,.webp"
                  onChange={(e) => {
                    const f = e.target.files?.[0] ?? null;
                    setFile(f);
                    if (f && !title) setTitle(f.name.replace(/\.[^.]+$/, ""));
                  }}
                  className="w-full text-sm text-slate-700"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tiêu đề tài liệu
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Bài giảng Task 2 Opinion - Buổi 3"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nhãn (phân cách bằng dấu phẩy)
                  </label>
                  <input
                    type="text"
                    value={tags}
                    onChange={(e) => setTags(e.target.value)}
                    placeholder="writing, opinion, env"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Hiển thị
                  </label>
                  <select
                    value={visibility}
                    onChange={(e) =>
                      setVisibility(e.target.value as "private" | "shared")
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="private">Chỉ mình tôi</option>
                    <option value="shared">Chia sẻ nhóm kín</option>
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={isExamBook}
                  onChange={(e) => setIsExamBook(e.target.checked)}
                />
                Đây là sách đề / bài mẫu (nhờ AI tách sẵn đề vào Ngân hàng đề)
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={uploading || !file}
                  className="rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-4 py-2 text-sm font-medium inline-flex items-center gap-2"
                >
                  {uploading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Upload
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
