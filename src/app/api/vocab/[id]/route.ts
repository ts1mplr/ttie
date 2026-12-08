import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api/response";
import { getSession } from "@/lib/auth/session";

const patchVocabSchema = z.object({
  meaning_vi: z.string().trim().min(1).optional(),
  example_en: z.string().trim().nullable().optional(),
  mastery_level: z.number().int().min(0).max(5).optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return apiError(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }

  const { id } = await context.params;
  const existing = await prisma.vocabItem.findUnique({ where: { id } });
  if (!existing) {
    return apiError(404, "NOT_FOUND", "Không tìm thấy từ vựng.");
  }
  if (existing.userId !== session.sub) {
    return apiError(403, "FORBIDDEN", "Bạn không có quyền sửa mục này.");
  }

  const body = await request.json().catch(() => null);
  const parsed = patchVocabSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Dữ liệu cập nhật không hợp lệ.");
  }

  const item = await prisma.vocabItem.update({
    where: { id },
    data: {
      ...(parsed.data.meaning_vi !== undefined
        ? { meaningVi: parsed.data.meaning_vi }
        : {}),
      ...(parsed.data.example_en !== undefined
        ? { exampleEn: parsed.data.example_en }
        : {}),
      ...(parsed.data.mastery_level !== undefined
        ? { masteryLevel: parsed.data.mastery_level }
        : {}),
    },
  });

  return NextResponse.json({ item });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return apiError(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }

  const { id } = await context.params;
  const existing = await prisma.vocabItem.findUnique({ where: { id } });
  if (!existing) {
    return apiError(404, "NOT_FOUND", "Không tìm thấy từ vựng.");
  }
  if (existing.userId !== session.sub) {
    return apiError(403, "FORBIDDEN", "Bạn không có quyền xóa mục này.");
  }

  await prisma.vocabItem.delete({ where: { id } });
  return NextResponse.json({ deleted: true });
}
