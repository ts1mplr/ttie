import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api/response";
import { getSession } from "@/lib/auth/session";
import { countWords } from "@/lib/ai/writing-grader";
import { updateWritingSubmissionSchema } from "@/lib/validation/schemas";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return apiError(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }

  const { id } = await context.params;
  const submission = await prisma.writingSubmission.findUnique({
    where: { id },
    include: {
      prompt: true,
      grades: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });

  if (!submission) {
    return apiError(404, "NOT_FOUND", "Không tìm thấy bài làm.");
  }
  if (submission.userId !== session.sub) {
    return apiError(403, "FORBIDDEN", "Bạn không có quyền xem bài làm này.");
  }

  const [profile, siblingAttempts] = await Promise.all([
    prisma.userProfile.findUnique({ where: { userId: session.sub } }),
    prisma.writingSubmission.findMany({
      where: {
        userId: session.sub,
        promptId: submission.promptId,
        status: "graded",
      },
      orderBy: { attemptNumber: "asc" },
      select: {
        id: true,
        attemptNumber: true,
        mode: true,
        submittedAt: true,
        grades: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { overallBand: true },
        },
      },
    }),
  ]);

  return NextResponse.json({
    submission,
    grade: submission.grades[0] ?? null,
    profile,
    siblingAttempts,
  });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return apiError(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }

  const { id } = await context.params;
  const existing = await prisma.writingSubmission.findUnique({ where: { id } });
  if (!existing) {
    return apiError(404, "NOT_FOUND", "Không tìm thấy bài làm.");
  }
  if (existing.userId !== session.sub) {
    return apiError(403, "FORBIDDEN", "Bạn không có quyền sửa bài làm này.");
  }
  if (existing.status === "graded") {
    return apiError(400, "VALIDATION_ERROR", "Bài đã chấm không thể lưu đè nháp.");
  }

  const body = await request.json().catch(() => null);
  const parsed = updateWritingSubmissionSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Dữ liệu lưu nháp không hợp lệ.");
  }

  const essayText = parsed.data.essay_text ?? existing.essayText;
  const submission = await prisma.writingSubmission.update({
    where: { id },
    data: {
      essayText,
      wordCount: countWords(essayText),
      ...(parsed.data.time_spent_sec !== undefined
        ? { timeSpentSec: parsed.data.time_spent_sec }
        : {}),
    },
  });

  return NextResponse.json({ submission });
}
