import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api/response";
import { getSession } from "@/lib/auth/session";

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return apiError(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }
  if (session.role !== "admin") {
    return apiError(403, "FORBIDDEN", "Chỉ Admin mới có quyền xóa.");
  }

  const { id } = await context.params;
  await prisma.calibrationSample.deleteMany({ where: { id } });
  return NextResponse.json({ deleted: true });
}
