import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api/response";
import { getSession } from "@/lib/auth/session";
import { readAudioFile } from "@/lib/storage/audio-storage";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return apiError(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }

  const { id } = await context.params;
  const recording = await prisma.speakingRecording.findUnique({
    where: { id },
    include: {
      session: { select: { userId: true } },
    },
  });

  if (!recording) {
    return apiError(404, "NOT_FOUND", "Không tìm thấy file ghi âm.");
  }
  if (recording.session.userId !== session.sub) {
    return apiError(403, "FORBIDDEN", "Bạn không có quyền nghe file này.");
  }

  try {
    const buffer = await readAudioFile(recording.audioStorageKey);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": recording.mimeType || "audio/webm",
        "Content-Length": String(buffer.byteLength),
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch {
    return apiError(404, "NOT_FOUND", "Không tìm thấy dữ liệu audio trên ổ đĩa.");
  }
}
