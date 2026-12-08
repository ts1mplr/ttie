import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api/response";
import { getSession } from "@/lib/auth/session";
import { decryptApiKey } from "@/lib/crypto/api-key";
import { GeminiKeyError, verifyGeminiApiKey } from "@/lib/ai/gemini-client";
import { apiKeyVerifySchema } from "@/lib/validation/schemas";

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return apiError(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }

  const body = await request.json().catch(() => ({}));
  const parsed = apiKeyVerifySchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Dữ liệu kiểm tra không hợp lệ.");
  }

  let keyToTest = parsed.data.api_key;
  let usingStoredKey = false;

  if (!keyToTest) {
    const stored = await prisma.userApiKey.findUnique({
      where: { userId: session.sub },
    });
    if (!stored) {
      return apiError(
        403,
        "MISSING_API_KEY",
        "Bạn chưa lưu Gemini API key nào để kiểm tra."
      );
    }
    keyToTest = decryptApiKey({
      encryptedKey: stored.encryptedKey,
      iv: stored.iv,
      authTag: stored.authTag,
    });
    usingStoredKey = true;
  }

  try {
    const res = await verifyGeminiApiKey(
      keyToTest,
      parsed.data.preferred_model ?? "gemini-3.5-flash-lite",
      session.sub
    );

    if (usingStoredKey) {
      await prisma.userApiKey.update({
        where: { userId: session.sub },
        data: { isValid: true, lastVerifiedAt: new Date() },
      });
    }

    return NextResponse.json({
      is_valid: true,
      model_tested: res.modelUsed,
      latency_ms: res.latencyMs,
      message_vi: `Kết nối thành công (${res.modelUsed}, ${res.latencyMs}ms).`,
    });
  } catch (err) {
    if (err instanceof GeminiKeyError) {
      if (usingStoredKey && err.code === "INVALID_API_KEY") {
        await prisma.userApiKey.update({
          where: { userId: session.sub },
          data: { isValid: false },
        });
      }
      const status =
        err.code === "INVALID_API_KEY"
          ? 401
          : err.code === "AI_RATE_LIMITED"
            ? 429
            : 503;
      return apiError(status, err.code, err.message);
    }
    return apiError(500, "INTERNAL_ERROR", "Không thể kiểm tra API key.");
  }
}
