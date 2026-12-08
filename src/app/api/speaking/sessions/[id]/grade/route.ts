import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api/response";
import { getSession } from "@/lib/auth/session";
import {
  GeminiKeyError,
  parseBackupApiKeysHeader,
  resolveUserGeminiWithPool,
} from "@/lib/ai/gemini-client";
import { gradeSpeakingSession } from "@/lib/ai/speaking-grader";
import { readAudioFile } from "@/lib/storage/audio-storage";

export const maxDuration = 60;

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return apiError(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }

  const { id: sessionId } = await context.params;
  const speakingSession = await prisma.speakingSession.findUnique({
    where: { id: sessionId },
    include: {
      recordings: {
        orderBy: { sequenceOrder: "asc" },
        include: { prompt: true },
      },
    },
  });

  if (!speakingSession) {
    return apiError(404, "NOT_FOUND", "Không tìm thấy buổi Speaking.");
  }
  if (speakingSession.userId !== session.sub) {
    return apiError(403, "FORBIDDEN", "Bạn không có quyền chấm buổi này.");
  }
  if (speakingSession.recordings.length === 0) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Chưa có bản ghi âm nào trong buổi này."
    );
  }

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

  await prisma.speakingSession.update({
    where: { id: sessionId },
    data: { status: "grading" },
  });

  const profile = await prisma.userProfile.findUnique({
    where: { userId: session.sub },
  });
  const targetCriteria = profile?.targetCriteriaJson as
    | { speaking?: Record<string, number | null> }
    | null
    | undefined;
  const targetSpeaking =
    targetCriteria?.speaking &&
    Object.values(targetCriteria.speaking).filter(
      (v): v is number => typeof v === "number"
    );
  const targetBand =
    targetSpeaking && targetSpeaking.length > 0
      ? Math.round(
          (targetSpeaking.reduce((a, b) => a + b, 0) / targetSpeaking.length) *
            2
        ) / 2
      : profile?.targetOverall != null
        ? Number(profile.targetOverall)
        : null;

  try {
    const audioItems = await Promise.all(
      speakingSession.recordings.map(async (rec) => {
        const buf = await readAudioFile(rec.audioStorageKey);
        return {
          sequenceOrder: rec.sequenceOrder,
          part: rec.prompt.part,
          topic: rec.prompt.topic,
          questionText: rec.prompt.questionText,
          durationSec: rec.durationSec,
          mimeType: rec.mimeType,
          base64Data: buf.toString("base64"),
        };
      })
    );

    const graded = await gradeSpeakingSession({
      apiKey,
      fallbackApiKeys,
      preferredModel,
      userId: session.sub,
      mode: speakingSession.mode === "exam" ? "exam" : "practice",
      items: audioItems,
      currentBand:
        profile?.currentSpeaking != null
          ? Number(profile.currentSpeaking)
          : null,
      targetBand,
    });

    const cf = graded.feedback.criteria_feedback;

    const updated = await prisma.$transaction(async (tx) => {
      for (const qt of graded.feedback.question_transcripts) {
        const rec = speakingSession.recordings.find(
          (r) => r.sequenceOrder === qt.sequence_order
        );
        if (rec) {
          await tx.speakingRecording.update({
            where: { id: rec.id },
            data: {
              transcriptText: qt.transcript_en,
              questionFeedbackJson: {
                answer_feedback_vi: qt.answer_feedback_vi,
                improved_response_en: qt.improved_response_en,
              },
            },
          });
        }
      }

      if (graded.feedback.inline_errors.length > 0) {
        await tx.errorLog.createMany({
          data: graded.feedback.inline_errors.map((e) => ({
            userId: session.sub,
            skill: "speaking",
            submissionOrSessionId: sessionId,
            criterion: e.criterion,
            category: e.category,
            errorPattern: e.error_pattern,
            originalSnippet: e.original_snippet,
            correctionEn: e.correction_en,
            explanationVi: e.explanation_vi,
          })),
        });
      }

      return tx.speakingSession.update({
        where: { id: sessionId },
        data: {
          status: "graded",
          promptVersion: graded.promptVersion,
          modelUsed: graded.modelUsed,
          fcBand: cf.fluency_coherence.band,
          lrBand: cf.lexical_resource.band,
          graBand: cf.grammatical_range_accuracy.band,
          pBand: cf.pronunciation.band,
          overallBand: graded.overallBand,
          feedbackJson: {
            ...graded.feedback,
            inputTokens: graded.inputTokens,
            outputTokens: graded.outputTokens,
          },
          gradedAt: new Date(),
        },
      });
    });

    return NextResponse.json({ session: updated });
  } catch (err) {
    await prisma.speakingSession.update({
      where: { id: sessionId },
      data: { status: "failed" },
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

    console.error("Speaking grade error:", err);
    return apiError(500, "INTERNAL_ERROR", "Không thể chấm bài nói lúc này.");
  }
}
