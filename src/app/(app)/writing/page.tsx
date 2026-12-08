import Link from "next/link";
import { PenTool } from "lucide-react";

export default function WritingPlaceholderPage() {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8">
      <div className="flex items-center gap-3 mb-3">
        <div className="h-10 w-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
          <PenTool className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Luyện Writing (Giai đoạn 2)
          </h1>
          <p className="text-sm text-slate-500">
            Sẽ được triển khai ngay sau khi hoàn tất nền tảng Giai đoạn 1.
          </p>
        </div>
      </div>
      <p className="text-sm text-slate-600 mb-4">
        Module này sẽ gồm: ngân hàng đề Task 1 & Task 2 (có sẵn 3 đề ZIM đã
        seed), chế độ Luyện tập / Thi thử đếm giờ, chấm điểm bám band descriptors
        bằng key Gemini của chính bạn, sửa lỗi theo câu và Bộ hiệu chỉnh.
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
