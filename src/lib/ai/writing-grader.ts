import { z } from "zod";
import { runGeminiInteraction } from "@/lib/ai/gemini-client";
import {
  WRITING_PROMPT_VERSION,
  WRITING_TASK1_ACADEMIC_DESCRIPTORS_2023,
  WRITING_TASK2_DESCRIPTORS_2023,
} from "@/lib/ai/rubrics";
import { calculateOverallBand } from "@/lib/scoring/band";

export const criterionFeedbackSchema = z.object({
  band: z.number().int().min(0).max(9),
  rationale_vi: z.string(),
  strengths_vi: z.array(z.string()),
  weaknesses_vi: z.array(z.string()),
});

export const inlineErrorSchema = z.object({
  original_snippet: z.string(),
  correction_en: z.string(),
  category: z.enum([
    "grammar",
    "vocabulary",
    "spelling",
    "cohesion",
    "punctuation",
    "task",
  ]),
  criterion: z.enum(["TR", "TA", "CC", "LR", "GRA"]),
  error_pattern: z.string(),
  explanation_vi: z.string(),
});

export const sentenceRewriteSchema = z.object({
  original_en: z.string(),
  improved_en: z.string(),
  reason_vi: z.string(),
  criteria_improved: z.array(z.enum(["TR", "TA", "CC", "LR", "GRA"])),
});

export const vocabSuggestionSchema = z.object({
  word_or_phrase: z.string(),
  meaning_vi: z.string(),
  example_en: z.string(),
});

export const writingGradeResultSchema = z.object({
  summary_vi: z.string(),
  criteria_feedback: z.object({
    task_response: criterionFeedbackSchema,
    coherence_cohesion: criterionFeedbackSchema,
    lexical_resource: criterionFeedbackSchema,
    grammatical_range_accuracy: criterionFeedbackSchema,
  }),
  inline_errors: z.array(inlineErrorSchema),
  sentence_rewrites: z.array(sentenceRewriteSchema),
  vocabulary_suggestions: z.array(vocabSuggestionSchema),
  next_priorities_vi: z.array(z.string()),
});

export type WritingGradeResult = z.infer<typeof writingGradeResultSchema>;

const criterionJsonSchema = {
  type: "object",
  properties: {
    band: {
      type: "integer",
      minimum: 0,
      maximum: 9,
      description: "Integer band score 0-9 per official IELTS scale.",
    },
    rationale_vi: {
      type: "string",
      description:
        "Lý do cho mức band này bằng tiếng Việt, đối chiếu trực tiếp với descriptor.",
    },
    strengths_vi: {
      type: "array",
      items: { type: "string" },
      description: "2-3 điểm mạnh cụ thể bằng tiếng Việt.",
    },
    weaknesses_vi: {
      type: "array",
      items: { type: "string" },
      description: "2-3 điểm yếu hoặc lỗi giới hạn band bằng tiếng Việt.",
    },
  },
  required: ["band", "rationale_vi", "strengths_vi", "weaknesses_vi"],
  additionalProperties: false,
};

export const WRITING_GRADE_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    summary_vi: {
      type: "string",
      description: "Nhận xét tổng quan 2-4 câu bằng tiếng Việt.",
    },
    criteria_feedback: {
      type: "object",
      properties: {
        task_response: criterionJsonSchema,
        coherence_cohesion: criterionJsonSchema,
        lexical_resource: criterionJsonSchema,
        grammatical_range_accuracy: criterionJsonSchema,
      },
      required: [
        "task_response",
        "coherence_cohesion",
        "lexical_resource",
        "grammatical_range_accuracy",
      ],
      additionalProperties: false,
    },
    inline_errors: {
      type: "array",
      description:
        "5-12 lỗi sai THỰC SỰ nổi bật nhất trong bài (ngữ pháp, chính tả, từ sai, liên kết lỗi). Không đánh dấu câu chỉ muốn nâng cấp văn phong.",
      items: {
        type: "object",
        properties: {
          original_snippet: {
            type: "string",
            description: "Trích CHÍNH XÁC nguyên văn từ bài làm của thí sinh.",
          },
          correction_en: {
            type: "string",
            description: "Cách sửa đúng bằng tiếng Anh.",
          },
          category: {
            type: "string",
            enum: [
              "grammar",
              "vocabulary",
              "spelling",
              "cohesion",
              "punctuation",
              "task",
            ],
          },
          criterion: {
            type: "string",
            enum: ["TR", "TA", "CC", "LR", "GRA"],
          },
          error_pattern: {
            type: "string",
            description:
              "Nhãn lỗi ngắn bằng snake_case tiếng Anh (vd: article_usage, comma_splice, subject_verb_agreement, word_form, comparative_form).",
          },
          explanation_vi: {
            type: "string",
            description: "Giải thích lỗi ngắn gọn bằng tiếng Việt.",
          },
        },
        required: [
          "original_snippet",
          "correction_en",
          "category",
          "criterion",
          "error_pattern",
          "explanation_vi",
        ],
        additionalProperties: false,
      },
    },
    sentence_rewrites: {
      type: "array",
      description:
        "4-7 câu yếu hoặc có lỗi để viết lại cho mạch lạc, tự nhiên hơn. KHÔNG viết lại cả bài.",
      items: {
        type: "object",
        properties: {
          original_en: {
            type: "string",
            description:
              "Trích CHÍNH XÁC nguyên văn câu gốc trong bài viết của thí sinh.",
          },
          improved_en: {
            type: "string",
            description:
              "Câu viết lại bằng tiếng Anh, mạch lạc và phù hợp với band mục tiêu.",
          },
          reason_vi: {
            type: "string",
            description: "Giải thích vì sao câu sửa tốt hơn (tiếng Việt).",
          },
          criteria_improved: {
            type: "array",
            items: {
              type: "string",
              enum: ["TR", "TA", "CC", "LR", "GRA"],
            },
          },
        },
        required: [
          "original_en",
          "improved_en",
          "reason_vi",
          "criteria_improved",
        ],
        additionalProperties: false,
      },
    },
    vocabulary_suggestions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          word_or_phrase: { type: "string" },
          meaning_vi: { type: "string" },
          example_en: { type: "string" },
        },
        required: ["word_or_phrase", "meaning_vi", "example_en"],
        additionalProperties: false,
      },
    },
    next_priorities_vi: {
      type: "array",
      items: { type: "string" },
      description: "2-3 ưu tiên cải thiện cho bài viết tiếp theo (tiếng Việt).",
    },
  },
  required: [
    "summary_vi",
    "criteria_feedback",
    "inline_errors",
    "sentence_rewrites",
    "vocabulary_suggestions",
    "next_priorities_vi",
  ],
  additionalProperties: false,
};

export const writingHintSchema = z.object({
  outline_vi: z.array(z.string()),
  suggested_vocab: z.array(
    z.object({
      word_or_phrase: z.string(),
      meaning_vi: z.string(),
    })
  ),
});

export const WRITING_HINT_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    outline_vi: {
      type: "array",
      items: { type: "string" },
      description: "4-5 bước dàn ý ngắn gọn bằng tiếng Việt (Mở bài, Thân 1, Thân 2, Kết bài).",
    },
    suggested_vocab: {
      type: "array",
      items: {
        type: "object",
        properties: {
          word_or_phrase: { type: "string" },
          meaning_vi: { type: "string" },
        },
        required: ["word_or_phrase", "meaning_vi"],
        additionalProperties: false,
      },
    },
  },
  required: ["outline_vi", "suggested_vocab"],
  additionalProperties: false,
};

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function buildWritingSystemInstruction(
  taskType: "task1_academic" | "task2",
  mode: "practice" | "exam"
): string {
  const isTask1 = taskType === "task1_academic";
  const rubric = isTask1
    ? WRITING_TASK1_ACADEMIC_DESCRIPTORS_2023
    : WRITING_TASK2_DESCRIPTORS_2023;
  const minWords = isTask1 ? 150 : 250;
  const firstCriterion = isTask1 ? "Task Achievement (TA)" : "Task Response (TR)";

  const modeRule =
    mode === "exam"
      ? `CHẾ ĐỘ THI THỬ (EXAM MODE - KHẮT KHE CHUẨN GIÁM KHẢO):
Chấm đúng theo band descriptors chính thức. Một bài viết đạt band N khi đáp ứng đầy đủ các đặc điểm tích cực của band N và không có lỗi nặng giới hạn ở mức N-1. Không tự ý nới lỏng, cũng không ép tụt xuống Band 6 nếu bài thực sự đạt Band 7+ theo descriptors.`
      : `CHẾ ĐỘ LUYỆN TẬP (PRACTICE MODE - ÔN TẬP & CHỮA BÀI):
Chấm công bằng theo band descriptors, giọng văn khích lệ, giải thích chi tiết và chỉ rõ từng bước nâng cấp lập luận và câu văn.`;

  return `Bạn là giám khảo IELTS Academic Writing giàu kinh nghiệm (Prompt ${WRITING_PROMPT_VERSION}).
Nhiệm vụ của bạn là chấm và chữa bài ${isTask1 ? "IELTS Writing Task 1 (Academic)" : "IELTS Writing Task 2"} dựa trên thang điểm chính thức của IELTS (Updated May 2023).
${isTask1 ? "Lưu ý JSON: điểm Task Achievement đặt vào field `criteria_feedback.task_response` và dùng criterion `TA`." : ""}

${modeRule}

QUY TẮC BẮT BUỘC:
1. Điểm mỗi tiêu chí (${firstCriterion}, CC, LR, GRA) là SỐ NGUYÊN từ 0 đến 9.
2. Tất cả nhận xét, lý do, giải thích viết bằng TIẾNG VIỆT tự nhiên, rõ ràng.
3. Tất cả phần sửa lỗi, viết lại câu, từ vựng gợi ý viết bằng TIẾNG ANH chuẩn.
4. PHÂN BIỆT RÕ 'inline_errors' VÀ 'sentence_rewrites':
   - 'inline_errors': CHỈ đánh dấu lỗi sai THẬT (ngữ pháp, chính tả, dùng sai từ/giới từ, comma splice, lỗi trả lời đề). KHÔNG đưa gợi ý nâng cấp văn phong vào 'inline_errors'. 'original_snippet' phải trích CHÍNH XÁC nguyên văn từ bài làm.
   - 'sentence_rewrites': KHÔNG viết lại cả bài. Chỉ chọn 4-7 câu yếu hoặc có lỗi để viết lại cho mạch lạc, vừa sức với band mục tiêu. 'original_en' phải trích CHÍNH XÁC nguyên văn câu gốc trong bài.
5. Nếu bài dưới ${minWords} từ, cần phản ánh mức độ phát triển ý/dữ liệu bị hạn chế vào ${firstCriterion}.

=== OFFICIAL BAND DESCRIPTORS (MAY 2023) ===
${rubric}`;
}

export async function gradeWritingEssay(params: {
  apiKey: string;
  fallbackApiKeys?: string[];
  preferredModel: string;
  userId: string;
  taskType: "task1_academic" | "task2";
  mode: "practice" | "exam";
  promptText: string;
  essayText: string;
  currentBand?: number | null;
  targetBand?: number | null;
}) {
  const wordCount = countWords(params.essayText);
  const learnerCtx =
    params.currentBand || params.targetBand
      ? `Hồ sơ người học: Band hiện tại = ${params.currentBand ?? "chưa rõ"}, Band mục tiêu = ${params.targetBand ?? "chưa rõ"}.\n\n`
      : "";

  const userInput = `${learnerCtx}=== ĐỀ BÀI (${params.taskType === "task1_academic" ? "TASK 1 ACADEMIC" : "TASK 2"}) ===
${params.promptText.trim()}

=== BÀI LÀM CỦA THÍ SINH (${wordCount} từ) ===
${params.essayText.trim()}`;

  const aiRes = await runGeminiInteraction({
    apiKey: params.apiKey,
    fallbackApiKeys: params.fallbackApiKeys,
    preferredModel: params.preferredModel,
    systemInstruction: buildWritingSystemInstruction(params.taskType, params.mode),
    input: userInput,
    jsonSchema: WRITING_GRADE_JSON_SCHEMA,
    userIdForLog: params.userId,
    feature: "writing_grade",
  });

  const parsed = writingGradeResultSchema.parse(JSON.parse(aiRes.text));
  const cf = parsed.criteria_feedback;
  const overallBand = calculateOverallBand(
    cf.task_response.band,
    cf.coherence_cohesion.band,
    cf.lexical_resource.band,
    cf.grammatical_range_accuracy.band
  );

  return {
    feedback: parsed,
    overallBand,
    promptVersion: WRITING_PROMPT_VERSION,
    modelUsed: aiRes.modelUsed,
    inputTokens: aiRes.inputTokens,
    outputTokens: aiRes.outputTokens,
    wordCount,
  };
}

export async function generateWritingHint(params: {
  apiKey: string;
  fallbackApiKeys?: string[];
  userId: string;
  taskType: "task1_academic" | "task2";
  promptText: string;
}) {
  const aiRes = await runGeminiInteraction({
    apiKey: params.apiKey,
    fallbackApiKeys: params.fallbackApiKeys,
    preferredModel: "gemini-3.5-flash-lite",
    systemInstruction:
      "Bạn là trợ giảng IELTS Academic Writing. Hãy gợi ý dàn ý ngắn gọn bằng tiếng Việt (4-5 gạch đầu dòng) và 5-6 từ/cụm từ tiếng Anh hữu ích kèm nghĩa tiếng Việt cho đề bài sau. Không viết bài mẫu hoàn chỉnh.",
    input: `Task: ${params.taskType}\nPrompt: ${params.promptText}`,
    jsonSchema: WRITING_HINT_JSON_SCHEMA,
    userIdForLog: params.userId,
    feature: "writing_hint",
  });

  const hint = writingHintSchema.parse(JSON.parse(aiRes.text));
  return { hint, modelUsed: aiRes.modelUsed };
}
