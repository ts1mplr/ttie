import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api/response";
import { getSession } from "@/lib/auth/session";
import { deleteDocumentFile } from "@/lib/storage/document-storage";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return apiError(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }

  const { id } = await context.params;
  const doc = await prisma.document.findUnique({ where: { id } });
  if (!doc) {
    return apiError(404, "NOT_FOUND", "Không tìm thấy tài liệu.");
  }
  if (doc.visibility !== "shared" && doc.userId !== session.sub) {
    return apiError(403, "FORBIDDEN", "Bạn không có quyền xem tài liệu này.");
  }

  return NextResponse.json({
    document: doc,
    isOwner: doc.userId === session.sub,
  });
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
  const doc = await prisma.document.findUnique({ where: { id } });
  if (!doc) {
    return apiError(404, "NOT_FOUND", "Không tìm thấy tài liệu.");
  }
  if (doc.userId !== session.sub && session.role !== "admin") {
    return apiError(403, "FORBIDDEN", "Bạn không có quyền xóa tài liệu này.");
  }

  await deleteDocumentFile(doc.fileStorageKey);
  await prisma.document.delete({ where: { id } });

  return NextResponse.json({ deleted: true });
}
