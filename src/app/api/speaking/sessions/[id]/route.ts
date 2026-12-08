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
  const speakingSession = await prisma.speakingSession.findUnique({
    where: { id },
    include: {
      recordings: {
        orderBy: { sequenceOrder: "asc" },
        include: {
          prompt: true,
        },
      },
    },
  });

  if (!speakingSession) {
    return apiError(404, "NOT_FOUND", "Không tìm thấy buổi luyện Speaking.");
  }
  if (speakingSession.userId !== session.sub) {
    return apiError(403, "FORBIDDEN", "Bạn không có quyền xem buổi luyện này.");
  }

  const profile = await prisma.userProfile.findUnique({
    where: { userId: session.sub },
  });

  return NextResponse.json({ session: speakingSession, profile });
}
