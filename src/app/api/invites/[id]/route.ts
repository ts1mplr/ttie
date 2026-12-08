import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api/response";
import { getSession } from "@/lib/auth/session";

const patchInviteSchema = z.object({
  is_active: z.boolean(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return apiError(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }
  if (session.role !== "admin") {
    return apiError(403, "FORBIDDEN", "Chỉ Admin mới có quyền sửa mã mời.");
  }

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = patchInviteSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Dữ liệu không hợp lệ.");
  }

  const existing = await prisma.inviteCode.findUnique({ where: { id } });
  if (!existing) {
    return apiError(404, "NOT_FOUND", "Không tìm thấy mã mời.");
  }

  const invite = await prisma.inviteCode.update({
    where: { id },
    data: { isActive: parsed.data.is_active },
  });

  return NextResponse.json({ invite });
}
