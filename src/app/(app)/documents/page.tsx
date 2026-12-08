import Link from "next/link";
import { FileText } from "lucide-react";

export default function DocumentsPlaceholderPage() {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8">
      <div className="flex items-center gap-3 mb-3">
        <div className="h-10 w-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
          <FileText className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Thư viện tài liệu & Từ vựng (Giai đoạn 4)
          </h1>
          <p className="text-sm text-slate-500">
            Upload PDF/DOCX, AI tóm tắt và rút ra từ vựng + đề luyện tập.
          </p>
        </div>
      </div>
      <p className="text-sm text-slate-600 mb-4">
        Module này sẽ kết nối với Object Storage và AI để lưu trữ tài liệu học,
        rút từ vựng vào Sổ từ vựng và gom lỗi lặp lại từ các bài Writing/Speaking.
      </p>
      <Link
        href="/dashboard"
        className="inline-flex items-center rounded-lg bg-slate-900 text-white px-4 py-2 text-sm font-medium hover:bg-slate-800"
      >
        Quay về Trang chủ
      </Link>
    </div>
  );
}
