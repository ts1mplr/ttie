import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/db";

const DOC_UPLOAD_ROOT = path.join(process.cwd(), "uploads", "documents");

export type SupportedDocType = "pdf" | "docx" | "image" | "txt";

export function detectDocumentType(
  fileName: string,
  rawMimeType: string
): { fileType: SupportedDocType; mimeType: string; extension: string } | null {
  const ext = path.extname(fileName).toLowerCase();
  const mime = rawMimeType.split(";")[0].trim().toLowerCase();

  if (ext === ".pdf" || mime === "application/pdf") {
    return { fileType: "pdf", mimeType: "application/pdf", extension: "pdf" };
  }
  if (
    ext === ".docx" ||
    mime ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    return {
      fileType: "docx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      extension: "docx",
    };
  }
  if (ext === ".txt" || mime === "text/plain") {
    return { fileType: "txt", mimeType: "text/plain", extension: "txt" };
  }
  if (
    mime === "image/png" ||
    mime === "image/jpeg" ||
    mime === "image/webp" ||
    ext === ".png" ||
    ext === ".jpg" ||
    ext === ".jpeg" ||
    ext === ".webp"
  ) {
    const cleanExt = ext === ".png" ? "png" : ext === ".webp" ? "webp" : "jpg";
    const cleanMime =
      cleanExt === "png"
        ? "image/png"
        : cleanExt === "webp"
          ? "image/webp"
          : "image/jpeg";
    return { fileType: "image", mimeType: cleanMime, extension: cleanExt };
  }
  return null;
}

function mimeByExtension(extension: string): string {
  switch (extension.toLowerCase()) {
    case "pdf":
      return "application/pdf";
    case "docx":
      return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    case "txt":
      return "text/plain";
    case "png":
      return "image/png";
    case "webp":
      return "image/webp";
    default:
      return "image/jpeg";
  }
}

export async function saveDocumentFile(params: {
  userId: string;
  buffer: Buffer;
  extension: string;
}): Promise<string> {
  const safeUser = params.userId.replace(/[^a-zA-Z0-9_-]/g, "");
  const fileName = `${Date.now()}_${crypto.randomBytes(4).toString("hex")}.${params.extension}`;
  const relKey = `documents/${safeUser}/${fileName}`;

  await prisma.storedFile.create({
    data: {
      storageKey: relKey,
      mimeType: mimeByExtension(params.extension),
      sizeBytes: params.buffer.length,
      data: new Uint8Array(params.buffer),
    },
  });

  return relKey;
}

export async function readDocumentFile(storageKey: string): Promise<Buffer> {
  const record = await prisma.storedFile.findUnique({
    where: { storageKey },
    select: { data: true },
  });
  if (record) {
    return Buffer.from(record.data);
  }

  const normalized = path.normalize(storageKey).replace(/^(\.\.(\/|\\|$))+/, "");
  const fullPath = path.join(DOC_UPLOAD_ROOT, normalized);
  return fs.readFile(fullPath);
}

export async function deleteDocumentFile(storageKey: string): Promise<void> {
  await prisma.storedFile
    .delete({ where: { storageKey } })
    .catch(() => undefined);

  const normalized = path.normalize(storageKey).replace(/^(\.\.(\/|\\|$))+/, "");
  const fullPath = path.join(DOC_UPLOAD_ROOT, normalized);
  await fs.unlink(fullPath).catch(() => undefined);
}
