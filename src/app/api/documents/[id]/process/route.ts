import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api/response";
import { getSession } from "@/lib/auth/session";
import { GeminiKeyError, getUserGeminiConfig } from "@/lib/ai/gemini-client";
import { processDocumentWithAI } from "@/lib/ai/document-processor";
import { readDocumentFile } from "@/lib/storage/document-storage";

export const maxDuration = 60;

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return apiError(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }

  const { id } = await context.params;
  const doc = await prisma.document.findUnique({ where: { id } });
  if (!doc) {
    return apiError(404, "NOT_FOUND", "Không tìm thấy tài liệu.");
  }
  if (doc.userId !== session.sub && doc.visibility !== "shared") {
    return apiError(403, "FORBIDDEN", "Bạn không có quyền xử lý tài liệu này.");
  }

  let apiKey: string;
  let preferredModel: string;
  try {
    const cfg = await getUserGeminiConfig(session.sub);
    apiKey = cfg.apiKey;
    preferredModel = cfg.preferredModel;
  } catch (err) {
    if (err instanceof GeminiKeyError) {
      return apiError(403, err.code, err.message);
    }
    throw err;
  }

  await prisma.document.update({
    where: { id },
    data: { status: "processing" },
  });

  try {
    const buffer = await readDocumentFile(doc.fileStorageKey);
    const processed = await processDocumentWithAI({
      apiKey,
      preferredModel,
      userId: session.sub,
      title: doc.title,
      fileType: doc.fileType,
      isExamBook: doc.isExamBook,
      buffer,
    });

    const updated = await prisma.document.update({
      where: { id },
      data: {
        status: "ready",
        summaryVi: processed.analysis.summary_vi,
        extractedVocabJson: processed.analysis.extracted_vocab,
        extractedPromptsDraftJson: processed.analysis.extracted_prompts,
      },
    });

    return NextResponse.json({
      document: updated,
      modelUsed: processed.modelUsed,
    });
  } catch (err) {
    await prisma.document.update({
      where: { id },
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

    console.error("Document process error:", err);
    return apiError(500, "INTERNAL_ERROR", "Không thể phân tích tài liệu lúc này.");
  }
}
