import { z } from "zod";
import {
  GeminiInputContent,
  runGeminiInteraction,
} from "@/lib/ai/gemini-client";
import {
  SPEAKING_BAND_DESCRIPTORS_2023,
  SPEAKING_PROMPT_VERSION,
} from "@/lib/ai/rubrics";
import { calculateOverallBand } from "@/lib/scoring/band";

export const speakingCriterionFeedbackSchema = z.object({
  band: z.number().int().min(0).max(9),
  rationale_vi: z.string(),
  strengths_vi: z.array(z.string()),
  weaknesses_vi: z.array(z.string()),
});

export const questionTranscriptSchema = z.object({
  sequence_order: z.number().int().min(1),
  transcript_en: z.string(),
  answer_feedback_vi: z.string(),
  improved_response_en: z.string(),
});

export const pronunciationIssueSchema = z.object({
  word_or_phrase: z.string(),
  issue_vi: z.string(),
  tip_vi: z.string(),
});

export const speakingInlineErrorSchema = z.object({
  original_snippet: z.string(),
  correction_en: z.string(),
  category: z.enum([
    "grammar",
    "vocabulary",
    "cohesion",
    "pronunciation",
    "task",
  ]),
  criterion: z.enum(["FC", "LR", "GRA", "P"]),
  error_pattern: z.string(),
  explanation_vi: z.string(),
});

export const speakingVocabSuggestionSchema = z.object({
  word_or_phrase: z.string(),
  meaning_vi: z.string(),
  example_en: z.string(),
});

export const speakingGradeResultSchema = z.object({
  summary_vi: z.string(),
  criteria_feedback: z.object({
    fluency_coherence: speakingCriterionFeedbackSchema,
    lexical_resource: speakingCriterionFeedbackSchema,
    grammatical_range_accuracy: speakingCriterionFeedbackSchema,
    pronunciation: speakingCriterionFeedbackSchema,
  }),
  question_transcripts: z.array(questionTranscriptSchema),
  pronunciation_issues: z.array(pronunciationIssueSchema),
  inline_errors: z.array(speakingInlineErrorSchema),
  vocabulary_suggestions: z.array(speakingVocabSuggestionSchema),
  next_priorities_vi: z.array(z.string()),
});

export type SpeakingGradeResult = z.infer<typeof speakingGradeResultSchema>;

const speakingCriterionJsonSchema = {
  type: "object",
  properties: {
    band: { type: "integer", minimum: 0, maximum: 9 },
    rationale_vi: { type: "string" },
    strengths_vi: { type: "array", items: { type: "string" } },
    weaknesses_vi: { type: "array", items: { type: "string" } },
  },
  required: ["band", "rationale_vi", "strengths_vi", "weaknesses_vi"],
  additionalProperties: false,
};

export const SPEAKING_GRADE_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    summary_vi: {
      type: "string",
      description: "Nhận xét tổng quan bài nói bằng tiếng Việt (2-4 câu).",
    },
    criteria_feedback: {
      type: "object",
      properties: {
        fluency_coherence: speakingCriterionJsonSchema,
        lexical_resource: speakingCriterionJsonSchema,
        grammatical_range_accuracy: speakingCriterionJsonSchema,
        pronunciation: speakingCriterionJsonSchema,
      },
      required: [
        "fluency_coherence",
        "lexical_resource",
        "grammatical_range_accuracy",
        "pronunciation",
      ],
      additionalProperties: false,
    },
    question_transcripts: {
      type: "array",
      description:
        "Transcript và gợi ý nói lại tự nhiên hơn cho từng câu hỏi theo đúng sequence_order.",
      items: {
        type: "object",
        properties: {
          sequence_order: { type: "integer", minimum: 1 },
          transcript_en: {
            type: "string",
            description:
              "Ghi lại chính xác những gì thí sinh nói bằng tiếng Anh (kể cả chỗ ngập ngừng hoặc lỗi ngữ pháp).",
          },
          answer_feedback_vi: {
            type: "string",
            description: "Nhận xét ngắn về câu trả lời này (tiếng Việt).",
          },
          improved_response_en: {
            type: "string",
            description:
              "Gợi ý 2-4 câu trả lời tự nhiên, mạch lạc hơn bằng tiếng Anh phù hợp band mục tiêu (không làm quá dài).",
          },
        },
        required: [
          "sequence_order",
          "transcript_en",
          "answer_feedback_vi",
          "improved_response_en",
        ],
        additionalProperties: false,
      },
    },
    pronunciation_issues: {
      type: "array",
      description:
        "Các từ, âm đuôi, trọng âm hoặc ngữ điệu nghe chưa rõ trong audio.",
      items: {
        type: "object",
        properties: {
          word_or_phrase: { type: "string" },
          issue_vi: { type: "string" },
          tip_vi: { type: "string" },
        },
        required: ["word_or_phrase", "issue_vi", "tip_vi"],
        additionalProperties: false,
      },
    },
    inline_errors: {
      type: "array",
      description: "Các lỗi ngữ pháp / dùng từ / phát âm nổi bật nhất.",
      items: {
        type: "object",
        properties: {
          original_snippet: { type: "string" },
          correction_en: { type: "string" },
          category: {
            type: "string",
            enum: [
              "grammar",
              "vocabulary",
              "cohesion",
              "pronunciation",
              "task",
            ],
          },
          criterion: { type: "string", enum: ["FC", "LR", "GRA", "P"] },
          error_pattern: { type: "string" },
          explanation_vi: { type: "string" },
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
    },
  },
  required: [
    "summary_vi",
    "criteria_feedback",
    "question_transcripts",
    "pronunciation_issues",
    "inline_errors",
    "vocabulary_suggestions",
    "next_priorities_vi",
  ],
  additionalProperties: false,
};

export function buildSpeakingSystemInstruction(mode: "practice" | "exam"): string {
  const modeRule =
    mode === "exam"
      ? `CHẾ ĐỘ THI THỬ (EXAM MODE): Chấm chặt theo đúng IELTS Speaking Band Descriptors. Đánh giá tổng hợp cả phần nói trên 4 tiêu chí (FC, LR, GRA, Pronunciation).`
      : `CHẾ ĐỘ LUYỆN TẬP (PRACTICE MODE): Chấm đúng theo band descriptors với giọng văn khích lệ, chỉ rõ chỗ ngập ngừng, lỗi ngữ pháp và cách diễn đạt tự nhiên hơn.`;

  return `Bạn là giám khảo IELTS Speaking giàu kinh nghiệm (Prompt ${SPEAKING_PROMPT_VERSION}).
Nhiệm vụ của bạn là NGHE TRỰC TIẾP các file audio trả lời của thí sinh, ghi lại transcript chính xác và chấm điểm 4 tiêu chí: Fluency & Coherence (FC), Lexical Resource (LR), Grammatical Range & Accuracy (GRA), Pronunciation (P).

${modeRule}

QUY TẮC BẮT BUỘC:
1. Điểm mỗi tiêu chí là SỐ NGUYÊN từ 0 đến 9.
2. Tất cả nhận xét, giải thích lỗi và hướng dẫn sửa phát âm viết bằng TIẾNG VIỆT tự nhiên.
3. Transcript, phần sửa lỗi và câu trả lời gợi ý viết bằng TIẾNG ANH chuẩn.
4. Với 'question_transcripts', phải ghi lại nguyên văn lời thí sinh (không tự ý sửa lỗi ngữ pháp trong transcript) và trả về đúng 'sequence_order' của từng câu.
5. Nếu một đoạn audio quá nhỏ, bị rè hoặc không có tiếng nói, ghi rõ "[Không nghe rõ giọng nói]" trong transcript và đánh giá công bằng theo dữ liệu nghe được.
6. Gợi ý nói lại ('improved_response_en') viết ngắn gọn 2-4 câu tự nhiên vừa sức với band mục tiêu, mang văn phong nói tự nhiên (spoken English), không viết như văn viết học thuật.

=== OFFICIAL IELTS SPEAKING BAND DESCRIPTORS ===
${SPEAKING_BAND_DESCRIPTORS_2023}`;
}

export interface SpeakingAudioItem {
  sequenceOrder: number;
  part: string;
  topic: string;
  questionText: string;
  durationSec: number;
  mimeType: string;
  base64Data: string;
}

export async function gradeSpeakingSession(params: {
  apiKey: string;
  preferredModel: string;
  userId: string;
  mode: "practice" | "exam";
  items: SpeakingAudioItem[];
  currentBand?: number | null;
  targetBand?: number | null;
}) {
  const learnerCtx =
    params.currentBand || params.targetBand
      ? `Hồ sơ người học: Speaking hiện tại = ${params.currentBand ?? "chưa rõ"}, Mục tiêu = ${params.targetBand ?? "chưa rõ"}.\n\n`
      : "";

  const contentParts: GeminiInputContent = [
    {
      type: "text",
      text: `${learnerCtx}Dưới đây là ${params.items.length} câu hỏi và bản ghi âm trả lời của thí sinh theo thứ tự:`,
    },
  ];

  for (const item of params.items) {
    contentParts.push({
      type: "text",
      text: `\n--- Câu #${item.sequenceOrder} (Part ${item.part} · ${item.topic} · ${item.durationSec}s) ---\nCâu hỏi: ${item.questionText}`,
    });
    contentParts.push({
      type: "audio",
      data: item.base64Data,
      mime_type: item.mimeType,
    });
  }

  const aiRes = await runGeminiInteraction({
    apiKey: params.apiKey,
    preferredModel: params.preferredModel,
    systemInstruction: buildSpeakingSystemInstruction(params.mode),
    input: contentParts,
    jsonSchema: SPEAKING_GRADE_JSON_SCHEMA,
    userIdForLog: params.userId,
    feature: "speaking_grade",
  });

  const feedback = speakingGradeResultSchema.parse(JSON.parse(aiRes.text));
  const cf = feedback.criteria_feedback;
  const overallBand = calculateOverallBand(
    cf.fluency_coherence.band,
    cf.lexical_resource.band,
    cf.grammatical_range_accuracy.band,
    cf.pronunciation.band
  );

  return {
    feedback,
    overallBand,
    promptVersion: SPEAKING_PROMPT_VERSION,
    modelUsed: aiRes.modelUsed,
    inputTokens: aiRes.inputTokens,
    outputTokens: aiRes.outputTokens,
  };
}
