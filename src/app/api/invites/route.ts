import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api/response";
import { getSession } from "@/lib/auth/session";
import { createInviteSchema } from "@/lib/validation/schemas";

function generateInviteCode(): string {
  const token = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `TTIE-${token}`;
}

export async function GET() {
  const session = await getSession();
  if (!session) {
    return apiError(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }
  if (session.role !== "admin") {
    return apiError(403, "FORBIDDEN", "Chỉ Admin mới có quyền xem mã mời.");
  }

  const items = await prisma.inviteCode.findMany({
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ items });
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return apiError(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }
  if (session.role !== "admin") {
    return apiError(403, "FORBIDDEN", "Chỉ Admin mới có quyền tạo mã mời.");
  }

  const body = await request.json().catch(() => ({}));
  const parsed = createInviteSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Thông tin mã mời không hợp lệ.",
      parsed.error.flatten()
    );
  }

  const code = generateInviteCode();
  const invite = await prisma.inviteCode.create({
    data: {
      code,
      createdBy: session.sub,
      maxUses: parsed.data.max_uses,
      expiresAt: parsed.data.expires_at ? new Date(parsed.data.expires_at) : null,
      isActive: true,
    },
  });

  return NextResponse.json({ invite }, { status: 201 });
}
