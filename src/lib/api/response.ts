import { NextResponse } from "next/server";

export type ApiErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHORIZED"
  | "INVALID_API_KEY"
  | "FORBIDDEN"
  | "MISSING_API_KEY"
  | "NOT_FOUND"
  | "CONFLICT"
  | "AI_RATE_LIMITED"
  | "AI_BAD_REQUEST"
  | "AI_UNAVAILABLE"
  | "INTERNAL_ERROR";

export function apiError(
  status: number,
  code: ApiErrorCode,
  messageVi: string,
  details?: unknown
) {
  return NextResponse.json(
    {
      error: {
        code,
        message_vi: messageVi,
        ...(details !== undefined ? { details } : {}),
      },
    },
    { status }
  );
}
