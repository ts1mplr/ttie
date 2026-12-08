import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api/response";
import { getSession } from "@/lib/auth/session";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return apiError(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }

  const skill = request.nextUrl.searchParams.get("skill");

  const items = await prisma.errorLog.findMany({
    where: {
      userId: session.sub,
      ...(skill === "writing" || skill === "speaking" ? { skill } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  const patternMap = new Map<
    string,
    { errorPattern: string; category: string; criterion: string; count: number }
  >();

  for (const item of items) {
    const key = `${item.category}:${item.errorPattern}`;
    const existing = patternMap.get(key);
    if (existing) {
      existing.count++;
    } else {
      patternMap.set(key, {
        errorPattern: item.errorPattern,
        category: item.category,
        criterion: item.criterion,
        count: 1,
      });
    }
  }

  const topPatterns = Array.from(patternMap.values()).sort(
    (a, b) => b.count - a.count
  );

  return NextResponse.json({ items, topPatterns });
}
