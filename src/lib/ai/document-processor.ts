import mammoth from "mammoth";
import { z } from "zod";
import {
  GeminiInputContent,
  runGeminiInteraction,
} from "@/lib/ai/gemini-client";

export const extractedVocabItemSchema = z.object({
  word_or_phrase: z.string(),
  meaning_vi: z.string(),
  example_en: z.string(),
});

export const extractedPromptDraftSchema = z.object({
  skill: z.enum(["writing", "speaking"]),
  task_or_part: z.string(),
  topic: z.string(),
  prompt_text: z.string(),
  model_answer: z.string().nullable().optional(),
});

export const documentAnalysisSchema = z.object({
  summary_vi: z.string(),
  extracted_vocab: z.array(extractedVocabItemSchema),
  extracted_prompts: z.array(extractedPromptDraftSchema),
});

export type DocumentAnalysis = z.infer<typeof documentAnalysisSchema>;

export const DOCUMENT_ANALYSIS_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    summary_vi: {
      type: "string",
      description:
        "Bản tóm tắt chi tiết nội dung chính, cấu trúc làm bài và lưu ý quan trọng từ tài liệu bằng tiếng Việt (trình bày mạch lạc, chia đoạn rõ ràng).",
    },
    extracted_vocab: {
      type: "array",
      description:
        "8-15 từ vựng, collocations hoặc cấu trúc ăn điểm nổi bật rút ra từ tài liệu.",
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
    extracted_prompts: {
      type: "array",
      description:
        "Nếu tài liệu có đề bài IELTS Writing/Speaking (và bài mẫu), tách ra từng đề riêng. Nếu không phải sách đề thì trả mảng rỗng [].",
      items: {
        type: "object",
        properties: {
          skill: { type: "string", enum: ["writing", "speaking"] },
          task_or_part: {
            type: "string",
            description:
              "Với Writing: 'task1_academic' hoặc 'task2'. Với Speaking: '1', '2', hoặc '3'.",
          },
          topic: { type: "string" },
          prompt_text: { type: "string" },
          model_answer: { type: ["string", "null"] },
        },
        required: [
          "skill",
          "task_or_part",
          "topic",
          "prompt_text",
          "model_answer",
        ],
        additionalProperties: false,
      },
    },
  },
  required: ["summary_vi", "extracted_vocab", "extracted_prompts"],
  additionalProperties: false,
};

export async function processDocumentWithAI(params: {
  apiKey: string;
  preferredModel: string;
  userId: string;
  title: string;
  fileType: string;
  isExamBook: boolean;
  buffer: Buffer;
}) {
  const instructionText = params.isExamBook
    ? `Hãy đọc tài liệu IELTS "${params.title}":
1) Tóm tắt nội dung và mẹo làm bài chính bằng tiếng Việt.
2) Rút ra 8-15 từ vựng/collocations hay kèm nghĩa tiếng Việt và câu ví dụ tiếng Anh.
3) Đây là tài liệu/sách đề: hãy tách các đề Writing (task1_academic hoặc task2) / Speaking (part 1, 2, 3) có trong tài liệu (tối đa 15 đề tiêu biểu nếu sách dài) kèm bài mẫu nếu có.`
    : `Hãy đọc tài liệu học IELTS "${params.title}":
1) Tóm tắt nội dung chính bằng tiếng Việt dễ hiểu, có ý chính rõ ràng.
2) Rút ra 8-15 từ vựng/collocations học thuật quan trọng kèm nghĩa tiếng Việt và câu ví dụ tiếng Anh.
3) Nếu trong tài liệu có đề thi/câu hỏi luyện tập thì tách ra vào 'extracted_prompts', không có thì để mảng rỗng [].`;

  let inputContent: GeminiInputContent;

  if (params.fileType === "pdf") {
    inputContent = [
      { type: "text", text: instructionText },
      {
        type: "document",
        data: params.buffer.toString("base64"),
        mime_type: "application/pdf",
      },
    ];
  } else if (params.fileType === "image") {
    inputContent = [
      { type: "text", text: instructionText },
      {
        type: "image",
        data: params.buffer.toString("base64"),
        mime_type: "image/jpeg",
      },
    ];
  } else if (params.fileType === "docx") {
    const extracted = await mammoth.extractRawText({ buffer: params.buffer });
    const text = extracted.value.slice(0, 60000);
    inputContent = `${instructionText}\n\n=== NỘI DUNG TÀI LIỆU DOCX ===\n${text}`;
  } else {
    const text = params.buffer.toString("utf8").slice(0, 60000);
    inputContent = `${instructionText}\n\n=== NỘI DUNG TÀI LIỆU ===\n${text}`;
  }

  const aiRes = await runGeminiInteraction({
    apiKey: params.apiKey,
    preferredModel: params.preferredModel,
    systemInstruction:
      "Bạn là trợ lý học thuật IELTS Academic. Luôn tóm tắt rõ ràng bằng tiếng Việt, rút từ vựng tiếng Anh chuẩn xác, và trả về đúng JSON Schema.",
    input: inputContent,
    jsonSchema: DOCUMENT_ANALYSIS_JSON_SCHEMA,
    userIdForLog: params.userId,
    feature: params.isExamBook ? "doc_extract" : "doc_summary",
  });

  const analysis = documentAnalysisSchema.parse(JSON.parse(aiRes.text));
  return {
    analysis,
    modelUsed: aiRes.modelUsed,
    inputTokens: aiRes.inputTokens,
    outputTokens: aiRes.outputTokens,
  };
}
