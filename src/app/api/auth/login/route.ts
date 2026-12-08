import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api/response";
import { attachSessionCookie, verifyPassword } from "@/lib/auth/session";
import { loginSchema } from "@/lib/validation/schemas";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        400,
        "VALIDATION_ERROR",
        "Email hoặc mật khẩu không hợp lệ.",
        parsed.error.flatten()
      );
    }

    const { email, password } = parsed.data;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return apiError(401, "UNAUTHORIZED", "Sai email hoặc mật khẩu.");
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      return apiError(401, "UNAUTHORIZED", "Sai email hoặc mật khẩu.");
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const response = NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    });

    return attachSessionCookie(response, {
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role === "admin" ? "admin" : "member",
    });
  } catch (error) {
    console.error("Login error:", error);
    return apiError(500, "INTERNAL_ERROR", "Lỗi đăng nhập hệ thống.");
  }
}
