import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api/response";
import { getSession } from "@/lib/auth/session";
import { readDocumentFile } from "@/lib/storage/document-storage";

const MIME_BY_TYPE: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  txt: "text/plain; charset=utf-8",
  image: "image/jpeg",
};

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
    return apiError(403, "FORBIDDEN", "Bạn không có quyền tải tài liệu này.");
  }

  try {
    const buffer = await readDocumentFile(doc.fileStorageKey);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": MIME_BY_TYPE[doc.fileType] || "application/octet-stream",
        "Content-Length": String(buffer.byteLength),
        "Content-Disposition": `inline; filename="${encodeURIComponent(doc.title)}"`,
      },
    });
  } catch {
    return apiError(404, "NOT_FOUND", "Không tìm thấy file gốc trên ổ đĩa.");
  }
}
