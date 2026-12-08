import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api/response";
import { getSession } from "@/lib/auth/session";
import {
  detectDocumentType,
  saveDocumentFile,
} from "@/lib/storage/document-storage";

const MAX_DOC_BYTES = 18 * 1024 * 1024; // Keep under Gemini 20MB inline limit

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return apiError(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }

  const tag = request.nextUrl.searchParams.get("tag")?.trim().toLowerCase();

  const docs = await prisma.document.findMany({
    where: {
      OR: [{ userId: session.sub }, { visibility: "shared" }],
    },
    orderBy: { createdAt: "desc" },
  });

  const filtered = tag
    ? docs.filter((d) =>
        Array.isArray(d.tags)
          ? (d.tags as string[]).some((t) => t.toLowerCase().includes(tag))
          : false
      )
    : docs;

  return NextResponse.json({
    items: filtered.map((d) => ({
      id: d.id,
      title: d.title,
      fileType: d.fileType,
      fileSizeBytes: d.fileSizeBytes,
      tags: Array.isArray(d.tags) ? d.tags : [],
      isExamBook: d.isExamBook,
      visibility: d.visibility,
      status: d.status,
      isOwner: d.userId === session.sub,
      hasSummary: Boolean(d.summaryVi),
      createdAt: d.createdAt,
    })),
  });
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return apiError(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }

  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return apiError(400, "VALIDATION_ERROR", "Dữ liệu upload không hợp lệ.");
  }

  const file = formData.get("file");
  const title = String(formData.get("title") || "").trim();
  const rawTags = String(formData.get("tags") || "");
  const isExamBook = String(formData.get("is_exam_book") || "false") === "true";
  const visibility =
    String(formData.get("visibility") || "private") === "shared"
      ? "shared"
      : "private";

  if (!(file instanceof File) || file.size === 0) {
    return apiError(400, "VALIDATION_ERROR", "Vui lòng chọn file tài liệu.");
  }
  if (file.size > MAX_DOC_BYTES) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "File quá lớn (tối đa 18MB)."
    );
  }

  const detected = detectDocumentType(file.name, file.type);
  if (!detected) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Chỉ hỗ trợ PDF, DOCX, TXT hoặc ảnh (PNG/JPG/WEBP)."
    );
  }

  const tags = rawTags
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);

  const buffer = Buffer.from(await file.arrayBuffer());
  const storageKey = await saveDocumentFile({
    userId: session.sub,
    buffer,
    extension: detected.extension,
  });

  const doc = await prisma.document.create({
    data: {
      userId: session.sub,
      title: title || file.name,
      fileType: detected.fileType,
      fileStorageKey: storageKey,
      fileSizeBytes: file.size,
      tags,
      isExamBook,
      visibility,
      status: "pending",
    },
  });

  return NextResponse.json({ document: doc }, { status: 201 });
}
