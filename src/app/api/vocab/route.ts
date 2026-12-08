import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api/response";
import { getSession } from "@/lib/auth/session";
import { createVocabSchema } from "@/lib/validation/schemas";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return apiError(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }

  const search = request.nextUrl.searchParams.get("search")?.trim();
  const items = await prisma.vocabItem.findMany({
    where: {
      userId: session.sub,
      ...(search
        ? {
            OR: [
              { wordOrPhrase: { contains: search, mode: "insensitive" } },
              { meaningVi: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return NextResponse.json({ items });
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return apiError(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }

  const body = await request.json().catch(() => null);
  const parsed = createVocabSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Dữ liệu từ vựng không hợp lệ.");
  }

  const d = parsed.data;
  const existing = await prisma.vocabItem.findFirst({
    where: {
      userId: session.sub,
      wordOrPhrase: { equals: d.word_or_phrase, mode: "insensitive" },
    },
  });

  if (existing) {
    return NextResponse.json({ item: existing, alreadyExists: true });
  }

  const item = await prisma.vocabItem.create({
    data: {
      userId: session.sub,
      wordOrPhrase: d.word_or_phrase,
      meaningVi: d.meaning_vi,
      exampleEn: d.example_en || null,
      sourceType: d.source_type,
      sourceId: d.source_id || null,
    },
  });

  return NextResponse.json({ item }, { status: 201 });
}
