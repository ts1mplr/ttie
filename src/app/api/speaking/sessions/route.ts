import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api/response";
import { getSession } from "@/lib/auth/session";
import { createSpeakingSessionSchema } from "@/lib/validation/schemas";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return apiError(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }

  const items = await prisma.speakingSession.findMany({
    where: { userId: session.sub },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      recordings: {
        orderBy: { sequenceOrder: "asc" },
        include: {
          prompt: {
            select: { part: true, topic: true, questionText: true },
          },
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
  const parsed = createSpeakingSessionSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Chế độ Speaking không hợp lệ.");
  }

  const speakingSession = await prisma.speakingSession.create({
    data: {
      userId: session.sub,
      mode: parsed.data.mode,
      status: "recording",
    },
  });

  return NextResponse.json({ session: speakingSession }, { status: 201 });
}
