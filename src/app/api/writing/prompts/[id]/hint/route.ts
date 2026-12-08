import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api/response";
import { getSession } from "@/lib/auth/session";
import {
  GeminiKeyError,
  parseBackupApiKeysHeader,
  resolveUserGeminiWithPool,
} from "@/lib/ai/gemini-client";
import { generateWritingHint } from "@/lib/ai/writing-grader";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return apiError(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }

  const { id } = await context.params;
  const prompt = await prisma.writingPrompt.findUnique({ where: { id } });
  if (!prompt) {
    return apiError(404, "NOT_FOUND", "Không tìm thấy đề bài.");
  }
  if (prompt.visibility !== "shared" && prompt.createdBy !== session.sub) {
    return apiError(403, "FORBIDDEN", "Bạn không có quyền truy cập đề bài này.");
  }

  const backupKeys = parseBackupApiKeysHeader(
    request.headers.get("x-gemini-api-keys")
  );

  try {
    const { apiKey, fallbackApiKeys } = await resolveUserGeminiWithPool(
      session.sub,
      backupKeys
    );
    const taskType =
      prompt.taskType === "task1_academic" ? "task1_academic" : "task2";
    const result = await generateWritingHint({
      apiKey,
      fallbackApiKeys,
      userId: session.sub,
      taskType,
      promptText: prompt.promptText,
    });
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof GeminiKeyError) {
      const status =
        err.code === "MISSING_API_KEY"
          ? 403
          : err.code === "INVALID_API_KEY"
            ? 401
            : err.code === "AI_RATE_LIMITED"
              ? 429
              : 503;
      return apiError(status, err.code, err.message);
    }
    console.error("Writing hint error:", err);
    return apiError(500, "INTERNAL_ERROR", "Không thể tạo gợi ý lúc này.");
  }
}
