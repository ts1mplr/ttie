import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api/response";
import { getSession } from "@/lib/auth/session";
import { GeminiKeyError, getUserGeminiConfig } from "@/lib/ai/gemini-client";
import { WRITING_PROMPT_VERSION } from "@/lib/ai/rubrics";
import { gradeWritingEssay } from "@/lib/ai/writing-grader";
import { SUPPORTED_GEMINI_MODELS } from "@/lib/validation/schemas";

export const maxDuration = 60;

const runCalibrationSchema = z.object({
  mode: z.enum(["practice", "exam"]).default("exam"),
  model: z.enum(SUPPORTED_GEMINI_MODELS).optional(),
});

export async function GET() {
  const session = await getSession();
  if (!session) {
    return apiError(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }
  if (session.role !== "admin") {
    return apiError(403, "FORBIDDEN", "Chỉ Admin mới xem lịch sử hiệu chỉnh.");
  }

  const items = await prisma.calibrationRun.findMany({
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  return NextResponse.json({ items });
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return apiError(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }
  if (session.role !== "admin") {
    return apiError(403, "FORBIDDEN", "Chỉ Admin mới chạy hiệu chỉnh.");
  }

  const body = await request.json().catch(() => ({}));
  const parsed = runCalibrationSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Tham số hiệu chỉnh không hợp lệ.");
  }

  const samples = await prisma.calibrationSample.findMany({
    orderBy: { createdAt: "asc" },
    take: 10,
  });

  if (samples.length === 0) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Chưa có bài mẫu chuẩn nào trong Bộ hiệu chỉnh."
    );
  }

  let apiKey: string;
  let preferredModel: string;
  try {
    const cfg = await getUserGeminiConfig(session.sub);
    apiKey = cfg.apiKey;
    preferredModel = parsed.data.model ?? cfg.preferredModel;
  } catch (err) {
    if (err instanceof GeminiKeyError) {
      return apiError(403, err.code, err.message);
    }
    throw err;
  }

  try {
    const results: {
      sampleId: string;
      sourceLabel: string;
      expectedOverall: number;
      aiOverall: number;
      diff: number;
      modelUsed: string;
    }[] = [];

    let totalAbsDiff = 0;
    let lastModelUsed = preferredModel;

    for (const s of samples) {
      const graded = await gradeWritingEssay({
        apiKey,
        preferredModel,
        userId: session.sub,
        taskType: s.taskType === "task1_academic" ? "task1_academic" : "task2",
        mode: parsed.data.mode,
        promptText: s.promptText,
        essayText: s.essayText,
      });

      const expected = Number(s.expectedOverall);
      const diff = Number((graded.overallBand - expected).toFixed(2));
      totalAbsDiff += Math.abs(diff);
      lastModelUsed = graded.modelUsed;

      results.push({
        sampleId: s.id,
        sourceLabel: s.sourceLabel,
        expectedOverall: expected,
        aiOverall: graded.overallBand,
        diff,
        modelUsed: graded.modelUsed,
      });
    }

    const mae = Number((totalAbsDiff / samples.length).toFixed(2));

    const run = await prisma.calibrationRun.create({
      data: {
        promptVersion: WRITING_PROMPT_VERSION,
        modelUsed: lastModelUsed,
        mode: parsed.data.mode,
        sampleCount: samples.length,
        maeOverall: mae,
        resultsJson: results,
        runBy: session.sub,
      },
    });

    return NextResponse.json({ run });
  } catch (err) {
    if (err instanceof GeminiKeyError) {
      const status =
        err.code === "INVALID_API_KEY"
          ? 401
          : err.code === "AI_RATE_LIMITED"
            ? 429
            : 503;
      return apiError(status, err.code, err.message);
    }
    console.error("Calibration run error:", err);
    return apiError(500, "INTERNAL_ERROR", "Không thể chạy kiểm tra hiệu chỉnh.");
  }
}
