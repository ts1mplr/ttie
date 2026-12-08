import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api/response";
import { getSession } from "@/lib/auth/session";
import { saveAudioFile } from "@/lib/storage/audio-storage";

const MAX_AUDIO_BYTES = 18 * 1024 * 1024; // Keep under Gemini 20MB inline limit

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
  });

  if (!speakingSession) {
    return apiError(404, "NOT_FOUND", "Không tìm thấy buổi Speaking.");
  }
  if (speakingSession.userId !== session.sub) {
    return apiError(403, "FORBIDDEN", "Bạn không có quyền tải lên audio cho buổi này.");
  }

  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return apiError(400, "VALIDATION_ERROR", "Dữ liệu upload không hợp lệ.");
  }

  const file = formData.get("audio");
  const promptId = String(formData.get("prompt_id") || "");
  const sequenceOrder = Number(formData.get("sequence_order") || 1);
  const durationSec = Math.max(
    0,
    Math.round(Number(formData.get("duration_sec") || 0))
  );

  if (!(file instanceof Blob) || file.size === 0) {
    return apiError(400, "VALIDATION_ERROR", "Chưa có dữ liệu ghi âm.");
  }
  if (file.size > MAX_AUDIO_BYTES) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "File ghi âm quá lớn (tối đa 18MB mỗi câu)."
    );
  }
  if (!promptId) {
    return apiError(400, "VALIDATION_ERROR", "Thiếu prompt_id.");
  }

  const prompt = await prisma.speakingPrompt.findUnique({
    where: { id: promptId },
  });
  if (!prompt) {
    return apiError(404, "NOT_FOUND", "Không tìm thấy câu hỏi Speaking.");
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  const saved = await saveAudioFile({
    sessionId,
    buffer,
    rawMimeType: file.type || "audio/webm",
  });

  const recording = await prisma.speakingRecording.create({
    data: {
      sessionId,
      promptId,
      sequenceOrder: Number.isFinite(sequenceOrder) ? sequenceOrder : 1,
      audioStorageKey: saved.storageKey,
      mimeType: saved.mimeType,
      durationSec,
    },
  });

  return NextResponse.json({ recording }, { status: 201 });
}
