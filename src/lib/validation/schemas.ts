import { z } from "zod";

const halfBandSchema = z
  .number()
  .min(0)
  .max(9)
  .refine((v) => Math.round(v * 2) === v * 2, {
    message: "Band phải là bội số của 0.5",
  });

const nullableHalfBand = halfBandSchema.nullable().optional();

export const loginSchema = z.object({
  email: z.string().trim().email("Email không hợp lệ").toLowerCase(),
  password: z.string().min(6, "Mật khẩu tối thiểu 6 ký tự"),
});

export const registerWithInviteSchema = z.object({
  invite_code: z.string().trim().min(3, "Vui lòng nhập mã mời"),
  email: z.string().trim().email("Email không hợp lệ").toLowerCase(),
  name: z.string().trim().min(2, "Tên tối thiểu 2 ký tự").max(60),
  password: z.string().min(6, "Mật khẩu tối thiểu 6 ký tự").max(100),
});

const writingCriteriaSchema = z.object({
  ta_tr: nullableHalfBand,
  cc: nullableHalfBand,
  lr: nullableHalfBand,
  gra: nullableHalfBand,
});

const speakingCriteriaSchema = z.object({
  fc: nullableHalfBand,
  lr: nullableHalfBand,
  gra: nullableHalfBand,
  p: nullableHalfBand,
});

export const profileSchema = z.object({
  exam_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày thi dạng YYYY-MM-DD")
    .nullable()
    .optional(),
  current_overall: nullableHalfBand,
  current_writing: nullableHalfBand,
  current_speaking: nullableHalfBand,
  current_criteria_json: z
    .object({
      writing: writingCriteriaSchema.optional(),
      speaking: speakingCriteriaSchema.optional(),
    })
    .nullable()
    .optional(),
  target_overall: nullableHalfBand,
  target_criteria_json: z
    .object({
      writing: writingCriteriaSchema.optional(),
      speaking: speakingCriteriaSchema.optional(),
    })
    .nullable()
    .optional(),
});

export const SUPPORTED_GEMINI_MODELS = [
  "gemini-4-hydrogen",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-4-carbon",
] as const;

export const apiKeyUpsertSchema = z.object({
  api_key: z
    .string()
    .trim()
    .min(15, "API key quá ngắn, vui lòng kiểm tra lại")
    .max(300),
  preferred_model: z.enum(SUPPORTED_GEMINI_MODELS).default("gemini-4-hydrogen"),
});

export const apiKeyVerifySchema = z.object({
  api_key: z.string().trim().min(15).max(300).optional(),
  preferred_model: z.enum(SUPPORTED_GEMINI_MODELS).optional(),
});

export const createInviteSchema = z.object({
  max_uses: z.number().int().min(1).max(100).default(5),
  expires_at: z.string().datetime().nullable().optional(),
});

export const createWritingPromptSchema = z.object({
  task_type: z.enum(["task1_academic", "task2"]),
  question_type: z.string().trim().max(60).optional().nullable(),
  topic: z.string().trim().min(2, "Vui lòng nhập chủ đề").max(100),
  prompt_text: z.string().trim().min(15, "Đề bài quá ngắn").max(5000),
  source: z.string().trim().max(100).optional().nullable(),
  model_answer: z.string().trim().max(10000).optional().nullable(),
  visibility: z.enum(["private", "shared"]).default("private"),
});

export const createWritingSubmissionSchema = z.object({
  prompt_id: z.string().uuid(),
  mode: z.enum(["practice", "exam"]),
  essay_text: z.string().default(""),
  time_spent_sec: z.number().int().min(0).default(0),
});

export const updateWritingSubmissionSchema = z.object({
  essay_text: z.string().optional(),
  time_spent_sec: z.number().int().min(0).optional(),
});

export const gradeWritingSubmissionSchema = z.object({
  essay_text: z.string().trim().min(10, "Bài viết quá ngắn để chấm."),
  time_spent_sec: z.number().int().min(0).default(0),
});

export const createVocabSchema = z.object({
  word_or_phrase: z.string().trim().min(1).max(200),
  meaning_vi: z.string().trim().min(1).max(500),
  example_en: z.string().trim().max(1000).optional().nullable(),
  source_type: z.enum(["writing", "speaking", "document", "manual"]).default("writing"),
  source_id: z.string().uuid().optional().nullable(),
});

export const createSpeakingPromptSchema = z.object({
  part: z.enum(["1", "2", "3"]),
  topic: z.string().trim().min(2, "Vui lòng nhập chủ đề").max(100),
  quarter: z.string().trim().max(30).optional().nullable(),
  question_text: z.string().trim().min(5, "Câu hỏi quá ngắn").max(3000),
  cue_card_points: z.array(z.string().trim().min(1)).max(8).optional().nullable(),
  visibility: z.enum(["private", "shared"]).default("private"),
});

export const createSpeakingSessionSchema = z.object({
  mode: z.enum(["practice", "exam"]),
});
