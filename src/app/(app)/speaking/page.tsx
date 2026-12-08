import Link from "next/link";
import { Mic } from "lucide-react";

export default function SpeakingPlaceholderPage() {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8">
      <div className="flex items-center gap-3 mb-3">
        <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
          <Mic className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Luyện Speaking (Giai đoạn 3)
          </h1>
          <p className="text-sm text-slate-500">
            Ghi âm trên điện thoại & máy tính, chấm 4 tiêu chí sau khi nộp.
          </p>
        </div>
      </div>
      <p className="text-sm text-slate-600 mb-4">
        Hỗ trợ luyện từng câu và thi thử đủ 3 Part (có 1 phút chuẩn bị Part 2),
        nghe lại audio, xem transcript và gợi ý nâng cấp câu trả lời.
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
