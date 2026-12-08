import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/db";

const SPEAKING_UPLOAD_ROOT = path.join(process.cwd(), "uploads", "speaking");

export function normalizeAudioMimeType(rawMime: string): {
  mimeType: string;
  extension: string;
} {
  const base = rawMime.split(";")[0].trim().toLowerCase();
  if (base === "audio/mp4" || base === "audio/x-m4a" || base === "audio/m4a") {
    return { mimeType: "audio/m4a", extension: "m4a" };
  }
  if (base === "audio/ogg") {
    return { mimeType: "audio/ogg", extension: "ogg" };
  }
  if (base === "audio/wav" || base === "audio/wave") {
    return { mimeType: "audio/wav", extension: "wav" };
  }
  if (base === "audio/mpeg" || base === "audio/mp3") {
    return { mimeType: "audio/mp3", extension: "mp3" };
  }
  return { mimeType: "audio/webm", extension: "webm" };
}

export async function saveAudioFile(params: {
  sessionId: string;
  buffer: Buffer;
  rawMimeType: string;
}): Promise<{ storageKey: string; mimeType: string }> {
  const { mimeType, extension } = normalizeAudioMimeType(params.rawMimeType);
  const safeSession = params.sessionId.replace(/[^a-zA-Z0-9_-]/g, "");
  const fileName = `${Date.now()}_${crypto.randomBytes(4).toString("hex")}.${extension}`;
  const relKey = `speaking/${safeSession}/${fileName}`;

  await prisma.storedFile.create({
    data: {
      storageKey: relKey,
      mimeType,
      sizeBytes: params.buffer.length,
      data: new Uint8Array(params.buffer),
    },
  });

  return { storageKey: relKey, mimeType };
}

export async function readAudioFile(storageKey: string): Promise<Buffer> {
  const record = await prisma.storedFile.findUnique({
    where: { storageKey },
    select: { data: true },
  });
  if (record) {
    return Buffer.from(record.data);
  }

  const normalized = path.normalize(storageKey).replace(/^(\.\.(\/|\\|$))+/, "");
  const fullPath = path.join(SPEAKING_UPLOAD_ROOT, normalized);
  return fs.readFile(fullPath);
}

export async function deleteAudioFile(storageKey: string): Promise<void> {
  await prisma.storedFile
    .delete({ where: { storageKey } })
    .catch(() => undefined);

  const normalized = path.normalize(storageKey).replace(/^(\.\.(\/|\\|$))+/, "");
  const fullPath = path.join(SPEAKING_UPLOAD_ROOT, normalized);
  await fs.unlink(fullPath).catch(() => undefined);
}
