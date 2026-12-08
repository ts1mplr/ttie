import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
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

  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [
    apiKeyRecord,
    writingSubs,
    speakingSessions,
    vocabCount,
    docCount,
    errorLogs,
    usageAgg,
  ] = await Promise.all([
    prisma.userApiKey.findUnique({
      where: { userId: user.id },
      select: { keyPreview: true, isValid: true, preferredModel: true },
    }),
    prisma.writingSubmission.findMany({
      where: { userId: user.id, status: "graded" },
      orderBy: { submittedAt: "desc" },
      take: 10,
      include: {
        prompt: { select: { topic: true, taskType: true } },
        grades: { orderBy: { createdAt: "desc" }, take: 1 },
      },
    }),
    prisma.speakingSession.findMany({
      where: { userId: user.id, status: "graded" },
      orderBy: { gradedAt: "desc" },
      take: 10,
      include: {
        recordings: {
          take: 1,
          include: { prompt: { select: { topic: true, part: true } } },
        },
      },
    }),
    prisma.vocabItem.count({ where: { userId: user.id } }),
    prisma.document.count({
      where: { OR: [{ userId: user.id }, { visibility: "shared" }] },
    }),
    prisma.errorLog.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.aiUsageLog.aggregate({
      where: { userId: user.id, createdAt: { gte: thirtyDaysAgo } },
      _sum: { totalTokens: true },
      _count: { id: true },
    }),
  ]);

  const p = user.profile;
  const tgtO = p.targetOverall != null ? Number(p.targetOverall) : null;

  const latestWritingGrade = writingSubs[0]?.grades[0] ?? null;
  const latestWritingBand = latestWritingGrade
    ? Number(latestWritingGrade.overallBand)
    : p.currentWriting != null
      ? Number(p.currentWriting)
      : null;

  const latestSpeakingSession = speakingSessions[0] ?? null;
  const latestSpeakingBand =
    latestSpeakingSession?.overallBand != null
      ? Number(latestSpeakingSession.overallBand)
      : p.currentSpeaking != null
        ? Number(p.currentSpeaking)
        : null;

  // Build SVG progress points (oldest -> newest)
  const writingPoints = [...writingSubs]
    .reverse()
    .map((s, idx) => ({
      idx,
      band: s.grades[0] ? Number(s.grades[0].overallBand) : 0,
      label: s.prompt.topic,
    }))
    .filter((pt) => pt.band > 0);

  // Top repeated error patterns
  const errCounts = new Map<string, { pattern: string; criterion: string; count: number }>();
  for (const e of errorLogs) {
    const k = `${e.criterion}:${e.errorPattern}`;
    const prev = errCounts.get(k);
    if (prev) prev.count++;
    else errCounts.set(k, { pattern: e.errorPattern, criterion: e.criterion, count: 1 });
  }
  const topErrors = Array.from(errCounts.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const tgtCriteria = (p.targetCriteriaJson as {
    writing?: { ta_tr?: number | null; cc?: number | null; lr?: number | null; gra?: number | null };
    speaking?: { fc?: number | null; lr?: number | null; gra?: number | null; p?: number | null };
  } | null) ?? {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Xin chào, {user.name}
          </h1>
          <p className="text-sm text-slate-500">
            Tiến độ IELTS Academic Writing & Speaking của bạn
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/notebook"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <BookOpen className="h-3.5 w-3.5" />
            Sổ từ ({vocabCount})
          </Link>
          <Link
            href="/settings"
            className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Cài đặt
          </Link>
        </div>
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
                Thêm key từ Google AI Studio để dùng các tính năng chấm bài và
                tóm tắt tài liệu.
              </p>
            </div>
          </div>
          <Link
            href="/settings?tab=api-key"
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white px-3.5 py-2 text-xs font-medium shrink-0"
          >
            Cài đặt API Key
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ) : (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-800">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span>
              BYOK: {apiKeyRecord.keyPreview} ·{" "}
              <strong>{apiKeyRecord.preferredModel}</strong> · 30 ngày qua:{" "}
              {usageAgg._count.id} lượt (
              {(usageAgg._sum.totalTokens ?? 0).toLocaleString("vi-VN")} tokens)
            </span>
          </div>
          <Link href="/settings?tab=api-key" className="underline font-medium">
            Quản lý key
          </Link>
        </div>
      )}

      {/* Top 4 Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 mb-1.5">
            <span>MỤC TIÊU OVERALL</span>
            <Target className="h-4 w-4 text-blue-600" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-slate-900">
            {tgtO !== null ? tgtO.toFixed(1) : "—"}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Đầu vào:{" "}
            {p.currentOverall != null
              ? Number(p.currentOverall).toFixed(1)
              : "Chưa rõ"}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 mb-1.5">
            <span>WRITING GẦN NHẤT</span>
            <PenTool className="h-4 w-4 text-blue-600" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-slate-900">
            {latestWritingBand !== null ? latestWritingBand.toFixed(1) : "—"}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {writingSubs.length} bài đã chấm AI
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 mb-1.5">
            <span>SPEAKING GẦN NHẤT</span>
            <Mic className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-slate-900">
            {latestSpeakingBand !== null ? latestSpeakingBand.toFixed(1) : "—"}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {speakingSessions.length} buổi đã chấm AI
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 mb-1.5">
            <span>TÀI LIỆU & TỪ VỰNG</span>
            <FileText className="h-4 w-4 text-amber-600" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-slate-900">
            {docCount} / {vocabCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">Tài liệu / Từ đã lưu</p>
        </div>
      </div>

      {/* Criteria Breakdown + Writing Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-slate-900 text-sm">
              Biểu đồ tiến độ Writing ({writingPoints.length} bài gần nhất)
            </h2>
            <Link href="/writing/history" className="text-xs text-blue-600 underline">
              Xem tất cả
            </Link>
          </div>

          {writingPoints.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              Chưa có bài Writing nào được AI chấm.{" "}
              <Link href="/writing" className="text-blue-600 underline">
                Viết bài đầu tiên
              </Link>
            </div>
          ) : (
            <WritingBandChart points={writingPoints} target={tgtO ?? 7.0} />
          )}
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-slate-900 text-sm">
              Top lỗi lặp lại nhiều nhất
            </h2>
            <Link href="/notebook" className="text-xs text-blue-600 underline">
              Mở Sổ lỗi
            </Link>
          </div>

          {topErrors.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              Chưa có thống kê lỗi. Sau khi chấm bài, lỗi lặp lại sẽ tự động tổng
              hợp tại đây.
            </p>
          ) : (
            <div className="space-y-2.5">
              {topErrors.map((e, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs"
                >
                  <span className="font-medium text-slate-800">
                    {e.pattern} <span className="text-slate-400">({e.criterion})</span>
                  </span>
                  <span className="font-bold text-rose-700">{e.count} lần</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Criteria Gap Table */}
      {(latestWritingGrade || latestSpeakingSession) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {latestWritingGrade && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h3 className="font-semibold text-slate-900 text-sm">
                Tiêu chí Writing bài gần nhất
              </h3>
              <div className="grid grid-cols-4 gap-2 text-center text-xs">
                {[
                  ["TR/TA", latestWritingGrade.trOrTaBand, tgtCriteria.writing?.ta_tr],
                  ["CC", latestWritingGrade.ccBand, tgtCriteria.writing?.cc],
                  ["LR", latestWritingGrade.lrBand, tgtCriteria.writing?.lr],
                  ["GRA", latestWritingGrade.graBand, tgtCriteria.writing?.gra],
                ].map(([lbl, cur, tgt]) => (
                  <div key={String(lbl)} className="rounded-xl bg-slate-50 p-2.5">
                    <p className="text-slate-500">{lbl}</p>
                    <p className="text-lg font-bold text-slate-900">{cur}</p>
                    {tgt != null && (
                      <p className="text-[10px] text-slate-500">Mục tiêu {tgt}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {latestSpeakingSession && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h3 className="font-semibold text-slate-900 text-sm">
                Tiêu chí Speaking buổi gần nhất
              </h3>
              <div className="grid grid-cols-4 gap-2 text-center text-xs">
                {[
                  ["FC", latestSpeakingSession.fcBand, tgtCriteria.speaking?.fc],
                  ["LR", latestSpeakingSession.lrBand, tgtCriteria.speaking?.lr],
                  ["GRA", latestSpeakingSession.graBand, tgtCriteria.speaking?.gra],
                  ["P", latestSpeakingSession.pBand, tgtCriteria.speaking?.p],
                ].map(([lbl, cur, tgt]) => (
                  <div key={String(lbl)} className="rounded-xl bg-slate-50 p-2.5">
                    <p className="text-slate-500">{lbl}</p>
                    <p className="text-lg font-bold text-slate-900">
                      {cur ?? "—"}
                    </p>
                    {tgt != null && (
                      <p className="text-[10px] text-slate-500">Mục tiêu {tgt}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <QuickCard
          href="/writing"
          title="Luyện Writing"
          description="Task 1 & Task 2 · Chấm theo band descriptors, sửa từng câu."
          icon={<PenTool className="h-5 w-5 text-blue-600" />}
        />
        <QuickCard
          href="/speaking"
          title="Luyện Speaking"
          description="Part 1, 2, 3 · Ghi âm xong chấm 4 tiêu chí + transcript."
          icon={<Mic className="h-5 w-5 text-emerald-600" />}
        />
        <QuickCard
          href="/documents"
          title="Thư viện tài liệu"
          description="Upload PDF/DOCX · AI tóm tắt, rút từ vựng và tách đề."
          icon={<FileText className="h-5 w-5 text-amber-600" />}
        />
      </div>
    </div>
  );
}

function WritingBandChart({
  points,
  target,
}: {
  points: { idx: number; band: number; label: string }[];
  target: number;
}) {
  const w = 420;
  const h = 150;
  const padX = 28;
  const padY = 16;
  const minB = 3;
  const maxB = 9;

  const toY = (b: number) =>
    h - padY - ((Math.max(minB, Math.min(maxB, b)) - minB) / (maxB - minB)) * (h - padY * 2);
  const toX = (i: number) =>
    points.length === 1
      ? w / 2
      : padX + (i / (points.length - 1)) * (w - padX * 2);

  const pathD = points
    .map((pt, i) => `${i === 0 ? "M" : "L"} ${toX(i)} ${toY(pt.band)}`)
    .join(" ");

  const targetY = toY(target);

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-40">
      {[4, 5, 6, 7, 8].map((b) => (
        <g key={b}>
          <line
            x1={padX}
            y1={toY(b)}
            x2={w - padX}
            y2={toY(b)}
            stroke="#e2e8f0"
            strokeWidth="1"
          />
          <text x={6} y={toY(b) + 3} fontSize="9" fill="#94a3b8">
            {b}
          </text>
        </g>
      ))}
      <line
        x1={padX}
        y1={targetY}
        x2={w - padX}
        y2={targetY}
        stroke="#10b981"
        strokeDasharray="4 3"
        strokeWidth="1.5"
      />
      <text x={w - padX - 48} y={targetY - 4} fontSize="9" fill="#059669">
        Mục tiêu {target}
      </text>
      {points.length > 1 && (
        <path d={pathD} fill="none" stroke="#2563eb" strokeWidth="2.5" />
      )}
      {points.map((pt, i) => (
        <g key={i}>
          <circle cx={toX(i)} cy={toY(pt.band)} r="4" fill="#2563eb" />
          <text
            x={toX(i)}
            y={toY(pt.band) - 8}
            textAnchor="middle"
            fontSize="9"
            fontWeight="bold"
            fill="#1e293b"
          >
            {pt.band.toFixed(1)}
          </text>
        </g>
      ))}
    </svg>
  );
}

function QuickCard({
  href,
  title,
  description,
  icon,
}: {
  href: string;
  title: string;
  description: string;
  icon: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="group bg-white rounded-2xl border border-slate-200 p-5 hover:border-blue-300 hover:shadow-sm transition flex flex-col justify-between"
    >
      <div>
        <div className="h-10 w-10 rounded-xl bg-slate-50 flex items-center justify-center mb-3">
          {icon}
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
