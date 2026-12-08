import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api/response";
import { getSession } from "@/lib/auth/session";

const createSampleSchema = z.object({
  task_type: z.enum(["task1_academic", "task2"]).default("task2"),
  prompt_text: z.string().trim().min(10),
  essay_text: z.string().trim().min(30),
  expected_overall: z.number().min(0).max(9),
  source_label: z.string().trim().min(1).max(100),
});

export async function GET() {
  const session = await getSession();
  if (!session) {
    return apiError(401, "UNAUTHORIZED", "Bạn chưa đăng nhập.");
  }
  if (session.role !== "admin") {
    return apiError(403, "FORBIDDEN", "Chỉ Admin mới truy cập Bộ hiệu chỉnh.");
  }

  const items = await prisma.calibrationSample.findMany({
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
    return apiError(403, "FORBIDDEN", "Chỉ Admin mới thêm mẫu hiệu chỉnh.");
  }

  const body = await request.json().catch(() => null);
  const parsed = createSampleSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Dữ liệu bài mẫu chuẩn chưa hợp lệ.");
  }

  const d = parsed.data;
  const sample = await prisma.calibrationSample.create({
    data: {
      taskType: d.task_type,
      promptText: d.prompt_text,
      essayText: d.essay_text,
      expectedOverall: d.expected_overall,
      sourceLabel: d.source_label,
      createdBy: session.sub,
    },
  });

  return NextResponse.json({ sample }, { status: 201 });
}
