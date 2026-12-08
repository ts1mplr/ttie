import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api/response";
import { getSession } from "@/lib/auth/session";
import { profileSchema } from "@/lib/validation/schemas";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return apiError(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }

  const profile = await prisma.userProfile.findUnique({
    where: { userId: session.sub },
  });

  return NextResponse.json({ profile });
}

export async function PUT(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return apiError(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }

  const body = await request.json().catch(() => null);
  const parsed = profileSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Dữ liệu hồ sơ chưa hợp lệ.",
      parsed.error.flatten()
    );
  }

  const d = parsed.data;
  const examDate = d.exam_date ? new Date(`${d.exam_date}T00:00:00.000Z`) : null;

  const profile = await prisma.userProfile.upsert({
    where: { userId: session.sub },
    create: {
      userId: session.sub,
      examDate,
      currentOverall: d.current_overall ?? null,
      currentWriting: d.current_writing ?? null,
      currentSpeaking: d.current_speaking ?? null,
      currentCriteriaJson: d.current_criteria_json ?? undefined,
      targetOverall: d.target_overall ?? null,
      targetCriteriaJson: d.target_criteria_json ?? undefined,
      onboardingCompleted: true,
    },
    update: {
      examDate,
      currentOverall: d.current_overall ?? null,
      currentWriting: d.current_writing ?? null,
      currentSpeaking: d.current_speaking ?? null,
      currentCriteriaJson: d.current_criteria_json ?? undefined,
      targetOverall: d.target_overall ?? null,
      targetCriteriaJson: d.target_criteria_json ?? undefined,
      onboardingCompleted: true,
    },
  });

  return NextResponse.json({ profile });
}
