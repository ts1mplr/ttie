import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api/response";
import { getSession } from "@/lib/auth/session";
import { encryptApiKey, maskApiKey } from "@/lib/crypto/api-key";
import { GeminiKeyError, verifyGeminiApiKey } from "@/lib/ai/gemini-client";
import { apiKeyUpsertSchema } from "@/lib/validation/schemas";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return apiError(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }

  const keyRecord = await prisma.userApiKey.findUnique({
    where: { userId: session.sub },
    select: {
      keyPreview: true,
      preferredModel: true,
      isValid: true,
      lastVerifiedAt: true,
      updatedAt: true,
    },
  });

  if (!keyRecord) {
    return NextResponse.json({
      has_key: false,
      key_preview: null,
      preferred_model: "gemini-4-hydrogen",
      is_valid: false,
      last_verified_at: null,
    });
  }

  return NextResponse.json({
    has_key: true,
    key_preview: keyRecord.keyPreview,
    preferred_model: keyRecord.preferredModel,
    is_valid: keyRecord.isValid,
    last_verified_at: keyRecord.lastVerifiedAt,
  });
}

export async function PUT(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return apiError(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }

  const body = await request.json().catch(() => null);
  const parsed = apiKeyUpsertSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "API key hoặc model chưa hợp lệ.",
      parsed.error.flatten()
    );
  }

  const { api_key, preferred_model } = parsed.data;

  try {
    await verifyGeminiApiKey(api_key, "gemini-3.5-flash-lite", session.sub);
  } catch (err) {
    if (err instanceof GeminiKeyError) {
      const status =
        err.code === "INVALID_API_KEY"
          ? 401
          : err.code === "AI_RATE_LIMITED"
            ? 429
            : 503;
      return apiError(status, err.code, err.message);
    }
    return apiError(500, "INTERNAL_ERROR", "Không thể kiểm tra API key lúc này.");
  }

  const encrypted = encryptApiKey(api_key);
  const keyPreview = maskApiKey(api_key);
  const now = new Date();

  await prisma.userApiKey.upsert({
    where: { userId: session.sub },
    create: {
      userId: session.sub,
      provider: "gemini",
      encryptedKey: encrypted.encryptedKey,
      iv: encrypted.iv,
      authTag: encrypted.authTag,
      keyPreview,
      preferredModel: preferred_model,
      isValid: true,
      lastVerifiedAt: now,
    },
    update: {
      encryptedKey: encrypted.encryptedKey,
      iv: encrypted.iv,
      authTag: encrypted.authTag,
      keyPreview,
      preferredModel: preferred_model,
      isValid: true,
      lastVerifiedAt: now,
    },
  });

  return NextResponse.json({
    has_key: true,
    key_preview: keyPreview,
    preferred_model,
    is_valid: true,
    last_verified_at: now,
  });
}

export async function DELETE() {
  const session = await getSession();
  if (!session) {
    return apiError(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }

  await prisma.userApiKey.deleteMany({
    where: { userId: session.sub },
  });

  return NextResponse.json({ has_key: false });
}
