import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api/response";
import { getSession } from "@/lib/auth/session";
import {
  GeminiKeyError,
  parseBackupApiKeysHeader,
  resolveUserGeminiWithPool,
} from "@/lib/ai/gemini-client";
import { countWords, gradeWritingEssay } from "@/lib/ai/writing-grader";
import { gradeWritingSubmissionSchema } from "@/lib/validation/schemas";

export const maxDuration = 60;

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return apiError(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }

  const { id } = await context.params;
  const submission = await prisma.writingSubmission.findUnique({
    where: { id },
    include: { prompt: true },
  });

  if (!submission) {
    return apiError(404, "NOT_FOUND", "Không tìm thấy bài làm.");
  }
  if (submission.userId !== session.sub) {
    return apiError(403, "FORBIDDEN", "Bạn không có quyền nộp bài này.");
  }

  const body = await request.json().catch(() => null);
  const parsed = gradeWritingSubmissionSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Bài viết quá ngắn hoặc dữ liệu chưa hợp lệ.",
      parsed.error.flatten()
    );
  }

  const { essay_text, time_spent_sec } = parsed.data;
  const wordCount = countWords(essay_text);

  const backupKeys = parseBackupApiKeysHeader(
    request.headers.get("x-gemini-api-keys")
  );
  let apiKey: string;
  let preferredModel: string;
  let fallbackApiKeys: string[];
  try {
    const cfg = await resolveUserGeminiWithPool(session.sub, backupKeys);
    apiKey = cfg.apiKey;
    preferredModel = cfg.preferredModel;
    fallbackApiKeys = cfg.fallbackApiKeys;
  } catch (err) {
    if (err instanceof GeminiKeyError) {
      return apiError(403, err.code, err.message);
    }
    throw err;
  }

  await prisma.writingSubmission.update({
    where: { id },
    data: {
      status: "grading",
      essayText: essay_text,
      wordCount,
      timeSpentSec: time_spent_sec,
      submittedAt: new Date(),
      errorMessage: null,
    },
  });

  const profile = await prisma.userProfile.findUnique({
    where: { userId: session.sub },
  });
  const targetCriteria = profile?.targetCriteriaJson as
    | { writing?: Record<string, number | null> }
    | null
    | undefined;
  const targetWriting =
    targetCriteria?.writing &&
    Object.values(targetCriteria.writing).filter((v): v is number => typeof v === "number");
  const targetBand =
    targetWriting && targetWriting.length > 0
      ? Math.round((targetWriting.reduce((a, b) => a + b, 0) / targetWriting.length) * 2) / 2
      : profile?.targetOverall != null
        ? Number(profile.targetOverall)
        : null;

  try {
    const graded = await gradeWritingEssay({
      apiKey,
      fallbackApiKeys,
      preferredModel,
      userId: session.sub,
      taskType:
        submission.prompt.taskType === "task1_academic"
          ? "task1_academic"
          : "task2",
      mode: submission.mode === "practice" ? "practice" : "exam",
      promptText: submission.prompt.promptText,
      essayText: essay_text,
      currentBand:
        profile?.currentWriting != null ? Number(profile.currentWriting) : null,
      targetBand,
    });

    const cf = graded.feedback.criteria_feedback;

    const result = await prisma.$transaction(async (tx) => {
      const grade = await tx.writingGrade.create({
        data: {
          submissionId: id,
          promptVersion: graded.promptVersion,
          modelUsed: graded.modelUsed,
          trOrTaBand: cf.task_response.band,
          ccBand: cf.coherence_cohesion.band,
          lrBand: cf.lexical_resource.band,
          graBand: cf.grammatical_range_accuracy.band,
          overallBand: graded.overallBand,
          feedbackJson: graded.feedback,
          inputTokens: graded.inputTokens,
          outputTokens: graded.outputTokens,
        },
      });

      const updatedSub = await tx.writingSubmission.update({
        where: { id },
        data: { status: "graded" },
      });

      if (graded.feedback.inline_errors.length > 0) {
        await tx.errorLog.createMany({
          data: graded.feedback.inline_errors.map((err) => ({
            userId: session.sub,
            skill: "writing",
            submissionOrSessionId: id,
            criterion: err.criterion,
            category: err.category,
            errorPattern: err.error_pattern,
            originalSnippet: err.original_snippet,
            correctionEn: err.correction_en,
            explanationVi: err.explanation_vi,
          })),
        });
      }

      return { submission: updatedSub, grade };
    });

    return NextResponse.json(result);
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Chấm bài thất bại, vui lòng thử lại.";
    await prisma.writingSubmission.update({
      where: { id },
      data: { status: "failed", errorMessage: msg },
    });

    if (err instanceof GeminiKeyError) {
      const status =
        err.code === "INVALID_API_KEY"
          ? 401
          : err.code === "AI_RATE_LIMITED"
            ? 429
            : 503;
      return apiError(status, err.code, err.message);
    }

    console.error("Writing grade error:", err);
    return apiError(500, "INTERNAL_ERROR", "Không thể chấm bài lúc này.");
  }
}
