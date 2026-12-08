import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileText,
  Mic,
  PenTool,
  Target,
} from "lucide-react";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  if (!user.profile?.onboardingCompleted) {
    redirect("/onboarding");
  }

  const [apiKeyRecord, promptCount] = await Promise.all([
    prisma.userApiKey.findUnique({
      where: { userId: user.id },
      select: { keyPreview: true, isValid: true, preferredModel: true },
    }),
    prisma.writingPrompt.count({
      where: {
        OR: [{ createdBy: user.id }, { visibility: "shared" }],
      },
    }),
  ]);

  const p = user.profile;
  const curW = p.currentWriting != null ? Number(p.currentWriting) : null;
  const curS = p.currentSpeaking != null ? Number(p.currentSpeaking) : null;
  const tgtO = p.targetOverall != null ? Number(p.targetOverall) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Xin chào, {user.name}
          </h1>
          <p className="text-sm text-slate-500">
            Tổng quan năng lực IELTS Academic Writing & Speaking của bạn
          </p>
        </div>
        <Link
          href="/settings"
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 self-start"
        >
          Chỉnh sửa mục tiêu
        </Link>
      </div>

      {/* BYOK status banner */}
      {!apiKeyRecord || !apiKeyRecord.isValid ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-amber-900">
                {!apiKeyRecord
                  ? "Bạn chưa gắn Gemini API Key cá nhân"
                  : "Gemini API Key của bạn cần được kiểm tra lại"}
              </p>
              <p className="text-xs text-amber-800">
                Thêm key miễn phí từ Google AI Studio để sử dụng tính năng chấm
                Writing, Speaking và tóm tắt tài liệu.
              </p>
            </div>
          </div>
          <Link
            href="/settings?tab=api-key"
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white px-3.5 py-2 text-xs font-medium shrink-0 self-start sm:self-auto"
          >
            Cài đặt API Key
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ) : (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 flex items-center justify-between text-xs text-emerald-800">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span>
              BYOK đã sẵn sàng ({apiKeyRecord.keyPreview} ·{" "}
              <strong>{apiKeyRecord.preferredModel}</strong>)
            </span>
          </div>
          <Link href="/settings?tab=api-key" className="underline font-medium">
            Quản lý key
          </Link>
        </div>
      )}

      {/* Band summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 mb-2">
            <span>MỤC TIÊU OVERALL</span>
            <Target className="h-4 w-4 text-blue-600" />
          </div>
          <p className="text-3xl font-bold text-slate-900">
            {tgtO !== null ? tgtO.toFixed(1) : "—"}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Đầu vào:{" "}
            {p.currentOverall != null
              ? Number(p.currentOverall).toFixed(1)
              : "Chưa rõ"}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 mb-2">
            <span>WRITING ĐẦU VÀO</span>
            <PenTool className="h-4 w-4 text-blue-600" />
          </div>
          <p className="text-3xl font-bold text-slate-900">
            {curW !== null ? curW.toFixed(1) : "—"}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Ngân hàng đề hiện có: {promptCount} đề
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 mb-2">
            <span>SPEAKING ĐẦU VÀO</span>
            <Mic className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="text-3xl font-bold text-slate-900">
            {curS !== null ? curS.toFixed(1) : "—"}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Ghi âm trên mobile & desktop
          </p>
        </div>
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <QuickCard
          href="/writing"
          title="Luyện Writing"
          description="Task 1 & Task 2 · Chấm theo band descriptors, sửa từng câu."
          badge="Giai đoạn 2"
          icon={<PenTool className="h-5 w-5 text-blue-600" />}
        />
        <QuickCard
          href="/speaking"
          title="Luyện Speaking"
          description="Part 1, 2, 3 · Ghi âm xong chấm 4 tiêu chí + transcript."
          badge="Giai đoạn 3"
          icon={<Mic className="h-5 w-5 text-emerald-600" />}
        />
        <QuickCard
          href="/documents"
          title="Thư viện tài liệu"
          description="Upload PDF/DOCX · AI tóm tắt và rút từ vựng tự động."
          badge="Giai đoạn 4"
          icon={<FileText className="h-5 w-5 text-amber-600" />}
        />
      </div>
    </div>
  );
}

function QuickCard({
  href,
  title,
  description,
  badge,
  icon,
}: {
  href: string;
  title: string;
  description: string;
  badge: string;
  icon: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="group bg-white rounded-2xl border border-slate-200 p-5 hover:border-blue-300 hover:shadow-sm transition flex flex-col justify-between"
    >
      <div>
        <div className="flex items-center justify-between mb-3">
          <div className="h-10 w-10 rounded-xl bg-slate-50 flex items-center justify-center">
            {icon}
          </div>
          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
            {badge}
          </span>
        </div>
        <h3 className="font-semibold text-slate-900 group-hover:text-blue-700 mb-1">
          {title}
        </h3>
        <p className="text-xs text-slate-500 leading-relaxed">{description}</p>
      </div>
      <div className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-blue-600">
        Mở mục này <ArrowRight className="h-3.5 w-3.5" />
      </div>
    </Link>
  );
}
