import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api/response";
import { getSession } from "@/lib/auth/session";
import { countWords } from "@/lib/ai/writing-grader";
import { createWritingSubmissionSchema } from "@/lib/validation/schemas";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return apiError(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }

  const promptId = request.nextUrl.searchParams.get("promptId");

  const items = await prisma.writingSubmission.findMany({
    where: {
      userId: session.sub,
      ...(promptId ? { promptId } : {}),
    },
    orderBy: { updatedAt: "desc" },
    take: 50,
    include: {
      prompt: {
        select: {
          id: true,
          taskType: true,
          topic: true,
          promptText: true,
        },
      },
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
          modelUsed: true,
          promptVersion: true,
          createdAt: true,
        },
      },
    },
  });

  return NextResponse.json({ items });
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return apiError(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }

  const body = await request.json().catch(() => null);
  const parsed = createWritingSubmissionSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Dữ liệu bài làm chưa hợp lệ.",
      parsed.error.flatten()
    );
  }

  const { prompt_id, mode, essay_text, time_spent_sec } = parsed.data;
  const prompt = await prisma.writingPrompt.findUnique({
    where: { id: prompt_id },
  });
  if (!prompt) {
    return apiError(404, "NOT_FOUND", "Không tìm thấy đề bài.");
  }
  if (prompt.visibility !== "shared" && prompt.createdBy !== session.sub) {
    return apiError(403, "FORBIDDEN", "Bạn không có quyền làm đề bài này.");
  }

  const lastAttempt = await prisma.writingSubmission.findFirst({
    where: { userId: session.sub, promptId: prompt_id },
    orderBy: { attemptNumber: "desc" },
    select: { attemptNumber: true },
  });

  const attemptNumber = (lastAttempt?.attemptNumber ?? 0) + 1;
  const submission = await prisma.writingSubmission.create({
    data: {
      userId: session.sub,
      promptId: prompt_id,
      mode,
      status: "draft",
      essayText: essay_text,
      wordCount: countWords(essay_text),
      timeSpentSec: time_spent_sec,
      attemptNumber,
    },
  });

  return NextResponse.json({ submission }, { status: 201 });
}
