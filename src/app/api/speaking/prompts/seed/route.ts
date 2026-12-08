import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api/response";
import { getSession } from "@/lib/auth/session";

export const SAMPLE_SPEAKING_PROMPTS = [
  {
    part: "1",
    topic: "Hometown",
    quarter: "2026-Q4",
    questionText: "What do you like most about the place where you live now?",
    cueCardPoints: [],
  },
  {
    part: "1",
    topic: "Daily Routine & Work/Study",
    quarter: "2026-Q4",
    questionText: "Do you prefer working or studying in the morning or at night? Why?",
    cueCardPoints: [],
  },
  {
    part: "2",
    topic: "Technology & Learning",
    quarter: "2026-Q4",
    questionText: "Describe a useful skill you learned from someone or online.",
    cueCardPoints: [
      "what the skill was",
      "how you learned it",
      "why it was useful to you",
      "and explain how you felt after mastering it.",
    ],
  },
  {
    part: "2",
    topic: "Memorable Experience",
    quarter: "2026-Q4",
    questionText: "Describe a place you visited that made a strong impression on you.",
    cueCardPoints: [
      "where the place was",
      "when you went there",
      "what you did there",
      "and explain why it left such a strong impression on you.",
    ],
  },
  {
    part: "3",
    topic: "Technology & Learning",
    quarter: "2026-Q4",
    questionText:
      "How has digital technology changed the way people learn practical skills today compared to the past?",
    cueCardPoints: [],
  },
  {
    part: "3",
    topic: "Tourism & Culture",
    quarter: "2026-Q4",
    questionText:
      "Do you think mass tourism brings more benefits or drawbacks to local communities?",
    cueCardPoints: [],
  },
];

export async function POST() {
  const session = await getSession();
  if (!session) {
    return apiError(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }

  const existing = await prisma.speakingPrompt.count({
    where: {
      OR: [{ createdBy: session.sub }, { visibility: "shared" }],
    },
  });

  if (existing > 0) {
    return NextResponse.json({ seeded: 0, message: "Ngân hàng đề đã có câu hỏi." });
  }

  await prisma.speakingPrompt.createMany({
    data: SAMPLE_SPEAKING_PROMPTS.map((item) => ({
      part: item.part,
      topic: item.topic,
      quarter: item.quarter,
      questionText: item.questionText,
      cueCardPoints:
        item.cueCardPoints.length > 0 ? item.cueCardPoints : undefined,
      visibility: session.role === "admin" ? "shared" : "private",
      createdBy: session.sub,
    })),
  });

  return NextResponse.json(
    { seeded: SAMPLE_SPEAKING_PROMPTS.length },
    { status: 201 }
  );
}
