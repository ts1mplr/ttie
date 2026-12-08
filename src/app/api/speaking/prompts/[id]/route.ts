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
  const prompt = await prisma.speakingPrompt.findUnique({ where: { id } });
  if (!prompt) {
    return apiError(404, "NOT_FOUND", "Không tìm thấy câu hỏi Speaking.");
  }
  if (prompt.visibility !== "shared" && prompt.createdBy !== session.sub) {
    return apiError(403, "FORBIDDEN", "Bạn không có quyền truy cập câu hỏi này.");
  }

  return NextResponse.json({ prompt });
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
  const prompt = await prisma.speakingPrompt.findUnique({ where: { id } });
  if (!prompt) {
    return apiError(404, "NOT_FOUND", "Không tìm thấy câu hỏi.");
  }
  if (prompt.createdBy !== session.sub && session.role !== "admin") {
    return apiError(403, "FORBIDDEN", "Bạn không có quyền xóa câu hỏi này.");
  }

  await prisma.speakingPrompt.delete({ where: { id } });
  return NextResponse.json({ deleted: true });
}
