import { NextResponse } from "next/server";
import { apiError } from "@/lib/api/response";
import { getCurrentUser } from "@/lib/auth/session";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return apiError(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }
  return NextResponse.json({ user });
}
