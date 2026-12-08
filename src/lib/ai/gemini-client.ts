import { GoogleGenAI } from "@google/genai";
import { prisma } from "@/lib/db";
import { decryptApiKey } from "@/lib/crypto/api-key";
import { SUPPORTED_GEMINI_MODELS } from "@/lib/validation/schemas";

export const GEMINI_API_VERSION = "v1beta";

export function createGeminiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({ apiKey, apiVersion: GEMINI_API_VERSION });
}

export class GeminiKeyError extends Error {
  constructor(
    public code:
      | "MISSING_API_KEY"
      | "INVALID_API_KEY"
      | "AI_RATE_LIMITED"
      | "AI_BAD_REQUEST"
      | "AI_UNAVAILABLE",
    messageVi: string
  ) {
    super(messageVi);
    this.name = "GeminiKeyError";
  }
}

export interface GeminiCallResult {
  text: string;
  modelUsed: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  latencyMs: number;
}

function isTransient503(err: unknown): boolean {
  const msg = String(err).toLowerCase();
  return (
    msg.includes("503") ||
    msg.includes("service_unavailable") ||
    msg.includes("high demand")
  );
}

function isModelNotFound404(err: unknown): boolean {
  const msg = String(err).toLowerCase();
  return (
    msg.includes("404") ||
    msg.includes("not_found") ||
    msg.includes("no longer available")
  );
}

function isAuthError(err: unknown): boolean {
  const msg = String(err).toLowerCase();
  return (
    msg.includes("401") ||
    msg.includes("403") ||
    msg.includes("unauthenticated") ||
    msg.includes("permission_denied") ||
    msg.includes("api key not valid") ||
    msg.includes("api_key_invalid")
  );
}

function isRateLimitError(err: unknown): boolean {
  const msg = String(err).toLowerCase();
  return msg.includes("429") || msg.includes("resource_exhausted");
}

function isBadRequestError(err: unknown): boolean {
  const msg = String(err).toLowerCase();
  return (
    msg.includes("400") ||
    msg.includes("badrequesterror") ||
    msg.includes("invalid_argument")
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function getUserGeminiConfig(userId: string): Promise<{
  apiKey: string;
  preferredModel: string;
}> {
  const record = await prisma.userApiKey.findUnique({
    where: { userId },
  });
  if (!record) {
    throw new GeminiKeyError(
      "MISSING_API_KEY",
      "Bạn chưa cấu hình Gemini API key. Vui lòng vào Cài đặt để thêm key."
    );
  }

  const apiKey = decryptApiKey({
    encryptedKey: record.encryptedKey,
    iv: record.iv,
    authTag: record.authTag,
  });

  return {
    apiKey,
    preferredModel: record.preferredModel,
  };
}

export type GeminiInputContent =
  | string
  | Array<
      | { type: "text"; text: string }
      | { type: "audio"; data: string; mime_type: string }
      | { type: "document"; data: string; mime_type: string }
      | { type: "image"; data: string; mime_type: string }
    >;

export function buildModelFallbackChain(preferredModel?: string): string[] {
  const preferred = preferredModel || "gemini-4-hydrogen";
  return Array.from(new Set<string>([preferred, ...SUPPORTED_GEMINI_MODELS]));
}

export async function runGeminiInteraction(params: {
  apiKey: string;
  preferredModel?: string;
  input: GeminiInputContent;
  systemInstruction?: string;
  jsonSchema?: Record<string, unknown>;
  userIdForLog?: string;
  feature?: string;
}): Promise<GeminiCallResult> {
  const ai = createGeminiClient(params.apiKey);
  const preferred = params.preferredModel || "gemini-4-hydrogen";
  const candidates = buildModelFallbackChain(params.preferredModel);

  const startedAt = Date.now();
  let lastErr: unknown = null;
  let sawRateLimit = false;

  for (const model of candidates) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const interaction = await ai.interactions.create({
          model,
          input: params.input,
          ...(params.systemInstruction
            ? { system_instruction: params.systemInstruction }
            : {}),
          ...(params.jsonSchema
            ? {
                response_format: {
                  type: "text" as const,
                  mime_type: "application/json",
                  schema: params.jsonSchema,
                },
              }
            : {}),
          store: false,
        });

        const latencyMs = Date.now() - startedAt;
        const inputTokens = interaction.usage?.total_input_tokens ?? 0;
        const outputTokens = interaction.usage?.total_output_tokens ?? 0;
        const totalTokens =
          interaction.usage?.total_tokens ?? inputTokens + outputTokens;

        if (params.userIdForLog && params.feature) {
          await prisma.aiUsageLog.create({
            data: {
              userId: params.userIdForLog,
              feature: params.feature,
              modelUsed: model,
              inputTokens,
              outputTokens,
              totalTokens,
              latencyMs,
              status: "success",
            },
          });
        }

        return {
          text: interaction.output_text ?? "",
          modelUsed: model,
          inputTokens,
          outputTokens,
          totalTokens,
          latencyMs,
        };
      } catch (err) {
        lastErr = err;
        if (isAuthError(err)) {
          if (params.userIdForLog && params.feature) {
            await prisma.aiUsageLog.create({
              data: {
                userId: params.userIdForLog,
                feature: params.feature,
                modelUsed: model,
                latencyMs: Date.now() - startedAt,
                status: "error",
                errorCode: "INVALID_API_KEY",
              },
            });
          }
          throw new GeminiKeyError(
            "INVALID_API_KEY",
            "Gemini API key không hợp lệ hoặc đã bị thu hồi. Vui lòng kiểm tra lại trong Cài đặt."
          );
        }
        if (isRateLimitError(err)) {
          sawRateLimit = true;
          break;
        }
        if (isBadRequestError(err)) {
          if (params.userIdForLog && params.feature) {
            await prisma.aiUsageLog.create({
              data: {
                userId: params.userIdForLog,
                feature: params.feature,
                modelUsed: model,
                latencyMs: Date.now() - startedAt,
                status: "error",
                errorCode: "AI_BAD_REQUEST",
              },
            });
          }
          throw new GeminiKeyError(
            "AI_BAD_REQUEST",
            `Yêu cầu gửi tới Gemini không hợp lệ (400): ${String(err)}`
          );
        }
        if (isModelNotFound404(err)) {
          break;
        }
        if (isTransient503(err) && attempt === 0) {
          await sleep(1500);
          continue;
        }
        break;
      }
    }
  }

  if (sawRateLimit) {
    if (params.userIdForLog && params.feature) {
      await prisma.aiUsageLog.create({
        data: {
          userId: params.userIdForLog,
          feature: params.feature,
          modelUsed: preferred,
          latencyMs: Date.now() - startedAt,
          status: "error",
          errorCode: "AI_RATE_LIMITED",
        },
      });
    }

    throw new GeminiKeyError(
      "AI_RATE_LIMITED",
      `Tất cả model dự phòng (${candidates.join(", ")}) đều đang chạm giới hạn lượt gọi (429). Vui lòng chờ ~1 phút rồi thử lại hoặc đợi reset hạn mức ngày.`
    );
  }

  if (params.userIdForLog && params.feature) {
    await prisma.aiUsageLog.create({
      data: {
        userId: params.userIdForLog,
        feature: params.feature,
        modelUsed: preferred,
        latencyMs: Date.now() - startedAt,
        status: "error",
        errorCode: "AI_UNAVAILABLE",
      },
    });
  }

  throw new GeminiKeyError(
    "AI_UNAVAILABLE",
    `Gemini đang quá tải tạm thời, vui lòng thử lại sau ít phút. (${String(lastErr)})`
  );
}

export async function verifyGeminiApiKey(
  apiKey: string,
  preferredModel = "gemini-3.5-flash-lite",
  userIdForLog?: string
): Promise<{ modelUsed: string; latencyMs: number }> {
  const res = await runGeminiInteraction({
    apiKey,
    preferredModel,
    input: "Reply with the single word OK.",
    userIdForLog,
    feature: "key_verify",
  });
  return { modelUsed: res.modelUsed, latencyMs: res.latencyMs };
}
