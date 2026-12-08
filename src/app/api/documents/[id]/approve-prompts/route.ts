import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api/response";
import { getSession } from "@/lib/auth/session";
import { extractedPromptDraftSchema } from "@/lib/ai/document-processor";

const approveSchema = z.object({
  approved_prompts: z.array(extractedPromptDraftSchema).min(1),
});

export async function POST(
  request: NextRequest,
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
  if (doc.userId !== session.sub && session.role !== "admin") {
    return apiError(403, "FORBIDDEN", "Bạn không có quyền nhập đề từ tài liệu này.");
  }

  const body = await request.json().catch(() => null);
  const parsed = approveSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Danh sách đề duyệt không hợp lệ.");
  }

  let writingAdded = 0;
  let speakingAdded = 0;

  for (const p of parsed.data.approved_prompts) {
    if (p.skill === "writing") {
      const taskType = p.task_or_part.includes("1")
        ? "task1_academic"
        : "task2";
      await prisma.writingPrompt.create({
        data: {
          taskType,
          topic: p.topic || "General",
          promptText: p.prompt_text,
          modelAnswer: p.model_answer || null,
          source: doc.title,
          sourceDocumentId: doc.id,
          visibility: doc.visibility,
          createdBy: session.sub,
        },
      });
      writingAdded++;
    } else {
      const part = p.task_or_part.includes("2")
        ? "2"
        : p.task_or_part.includes("3")
          ? "3"
          : "1";
      await prisma.speakingPrompt.create({
        data: {
          part,
          topic: p.topic || "General",
          questionText: p.prompt_text,
          visibility: doc.visibility,
          createdBy: session.sub,
        },
      });
      speakingAdded++;
    }
  }

  return NextResponse.json({ writingAdded, speakingAdded });
}
