import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api/response";
import { attachSessionCookie, hashPassword } from "@/lib/auth/session";
import { registerWithInviteSchema } from "@/lib/validation/schemas";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = registerWithInviteSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        400,
        "VALIDATION_ERROR",
        "Thông tin đăng ký chưa hợp lệ.",
        parsed.error.flatten()
      );
    }

    const { invite_code, email, name, password } = parsed.data;

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return apiError(409, "CONFLICT", "Email này đã được đăng ký.");
    }

    const invite = await prisma.inviteCode.findUnique({
      where: { code: invite_code },
    });

    if (!invite || !invite.isActive) {
      return apiError(403, "FORBIDDEN", "Mã mời không tồn tại hoặc đã bị khóa.");
    }
    if (invite.expiresAt && invite.expiresAt < new Date()) {
      return apiError(403, "FORBIDDEN", "Mã mời đã hết hạn.");
    }
    if (invite.usedCount >= invite.maxUses) {
      return apiError(403, "FORBIDDEN", "Mã mời đã hết lượt sử dụng.");
    }

    const passwordHash = await hashPassword(password);

    const user = await prisma.$transaction(async (tx) => {
      const updatedInvite = await tx.inviteCode.updateMany({
        where: {
          id: invite.id,
          isActive: true,
          usedCount: { lt: invite.maxUses },
        },
        data: { usedCount: { increment: 1 } },
      });

      if (updatedInvite.count === 0) {
        throw new Error("INVITE_EXHAUSTED");
      }

      return tx.user.create({
        data: {
          email,
          name,
          passwordHash,
          role: "member",
          invitedByCodeId: invite.id,
          lastLoginAt: new Date(),
        },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
        },
      });
    });

    const response = NextResponse.json({ user }, { status: 201 });
    return attachSessionCookie(response, {
      sub: user.id,
      email: user.email,
      name: user.name,
      role: "member",
    });
  } catch (error) {
    if (error instanceof Error && error.message === "INVITE_EXHAUSTED") {
      return apiError(403, "FORBIDDEN", "Mã mời đã hết lượt sử dụng.");
    }
    console.error("Register error:", error);
    return apiError(500, "INTERNAL_ERROR", "Không thể tạo tài khoản lúc này.");
  }
}
