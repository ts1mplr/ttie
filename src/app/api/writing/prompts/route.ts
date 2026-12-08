import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api/response";
import { getSession } from "@/lib/auth/session";
import { createWritingPromptSchema } from "@/lib/validation/schemas";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return apiError(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }

  const { searchParams } = request.nextUrl;
  const taskType = searchParams.get("taskType");
  const search = searchParams.get("search")?.trim();

  const prompts = await prisma.writingPrompt.findMany({
    where: {
      AND: [
        { OR: [{ createdBy: session.sub }, { visibility: "shared" }] },
        taskType && (taskType === "task1_academic" || taskType === "task2")
          ? { taskType }
          : {},
        search
          ? {
              OR: [
                { topic: { contains: search, mode: "insensitive" } },
                { promptText: { contains: search, mode: "insensitive" } },
              ],
            }
          : {},
      ],
    },
    orderBy: { createdAt: "desc" },
    include: {
      submissions: {
        where: { userId: session.sub },
        orderBy: { attemptNumber: "desc" },
        include: {
          grades: {
            orderBy: { createdAt: "desc" },
            take: 1,
            select: { overallBand: true },
          },
        },
      },
    },
  });

  const items = prompts.map((p) => {
    const gradedSubs = p.submissions.filter((s) => s.grades.length > 0);
    const latestBand =
      gradedSubs.length > 0 ? Number(gradedSubs[0].grades[0].overallBand) : null;
    const latestDraft = p.submissions.find((s) => s.status === "draft") ?? null;

    return {
      id: p.id,
      taskType: p.taskType,
      questionType: p.questionType,
      topic: p.topic,
      promptText: p.promptText,
      source: p.source,
      visibility: p.visibility,
      isOwner: p.createdBy === session.sub,
      hasModelAnswer: Boolean(p.modelAnswer),
      attemptCount: p.submissions.length,
      latestBand,
      latestDraftId: latestDraft?.id ?? null,
      createdAt: p.createdAt,
    };
  });

  return NextResponse.json({ items });
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return apiError(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }

  const body = await request.json().catch(() => null);
  const parsed = createWritingPromptSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Thông tin đề bài chưa hợp lệ.",
      parsed.error.flatten()
    );
  }

  const d = parsed.data;
  const prompt = await prisma.writingPrompt.create({
    data: {
      taskType: d.task_type,
      questionType: d.question_type || null,
      topic: d.topic,
      promptText: d.prompt_text,
      source: d.source || "Tự nhập",
      modelAnswer: d.model_answer || null,
      visibility: d.visibility,
      createdBy: session.sub,
    },
  });

  return NextResponse.json({ prompt }, { status: 201 });
}
