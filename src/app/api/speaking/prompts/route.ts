import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api/response";
import { getSession } from "@/lib/auth/session";
import { createSpeakingPromptSchema } from "@/lib/validation/schemas";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return apiError(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }

  const { searchParams } = request.nextUrl;
  const part = searchParams.get("part");
  const search = searchParams.get("search")?.trim();

  const prompts = await prisma.speakingPrompt.findMany({
    where: {
      AND: [
        { OR: [{ createdBy: session.sub }, { visibility: "shared" }] },
        part && (part === "1" || part === "2" || part === "3") ? { part } : {},
        search
          ? {
              OR: [
                { topic: { contains: search, mode: "insensitive" } },
                { questionText: { contains: search, mode: "insensitive" } },
              ],
            }
          : {},
      ],
    },
    orderBy: [{ part: "asc" }, { createdAt: "desc" }],
  });

  const items = prompts.map((p) => ({
    id: p.id,
    part: p.part,
    topic: p.topic,
    quarter: p.quarter,
    questionText: p.questionText,
    cueCardPoints: Array.isArray(p.cueCardPoints)
      ? (p.cueCardPoints as string[])
      : [],
    visibility: p.visibility,
    isOwner: p.createdBy === session.sub,
    createdAt: p.createdAt,
  }));

  return NextResponse.json({ items });
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return apiError(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }

  const body = await request.json().catch(() => null);
  const parsed = createSpeakingPromptSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Thông tin câu hỏi Speaking chưa hợp lệ.",
      parsed.error.flatten()
    );
  }

  const d = parsed.data;
  const prompt = await prisma.speakingPrompt.create({
    data: {
      part: d.part,
      topic: d.topic,
      quarter: d.quarter || null,
      questionText: d.question_text,
      cueCardPoints: d.cue_card_points ?? undefined,
      visibility: d.visibility,
      createdBy: session.sub,
    },
  });

  return NextResponse.json({ prompt }, { status: 201 });
}
