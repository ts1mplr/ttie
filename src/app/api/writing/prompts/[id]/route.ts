import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api/response";
import { getSession } from "@/lib/auth/session";

export async function GET(
  _request: NextRequest,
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
    return apiError(403, "FORBIDDEN", "Bạn không có quyền xem đề bài này.");
  }

  const submissions = await prisma.writingSubmission.findMany({
    where: { promptId: id, userId: session.sub },
    orderBy: { attemptNumber: "desc" },
    include: {
      grades: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: {
          id: true,
          overallBand: true,
          trOrTaBand: true,
          ccBand: true,
          lrBand: true,
          graBand: true,
          createdAt: true,
        },
      },
    },
  });

  const hasGraded = submissions.some((s) => s.status === "graded");
  const canSeeModelAnswer =
    hasGraded || prompt.createdBy === session.sub || session.role === "admin";

  return NextResponse.json({
    prompt: {
      id: prompt.id,
      taskType: prompt.taskType,
      questionType: prompt.questionType,
      topic: prompt.topic,
      promptText: prompt.promptText,
      source: prompt.source,
      visibility: prompt.visibility,
      modelAnswer: canSeeModelAnswer ? prompt.modelAnswer : null,
      createdAt: prompt.createdAt,
    },
    submissions,
  });
}

export async function DELETE(
  _request: NextRequest,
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
  if (prompt.createdBy !== session.sub && session.role !== "admin") {
    return apiError(403, "FORBIDDEN", "Bạn không có quyền xóa đề bài này.");
  }

  await prisma.writingPrompt.delete({ where: { id } });
  return NextResponse.json({ deleted: true });
}
