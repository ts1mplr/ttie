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

function makeSpeakingCriterionJsonSchema(config: {
  strengthsDesc: string;
  weaknessesDesc: string;
  rationaleDesc: string;
  bandDesc: string;
}) {
  return {
    type: "object",
    properties: {
      strengths_vi: {
        type: "array",
        items: { type: "string" },
        description: config.strengthsDesc,
      },
      weaknesses_vi: {
        type: "array",
        items: { type: "string" },
        description: config.weaknessesDesc,
      },
      rationale_vi: {
        type: "string",
        description: config.rationaleDesc,
      },
      band: {
        type: "integer",
        minimum: 0,
        maximum: 9,
        description: config.bandDesc,
      },
    },
    required: ["strengths_vi", "weaknesses_vi", "rationale_vi", "band"],
    additionalProperties: false,
  };
}

export const SPEAKING_GRADE_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    question_transcripts: {
      type: "array",
      description:
        "BƯỚC 1 (LÀM TRƯỚC TIÊN): Ghi lại transcript nguyên văn lời thí sinh từ audio cho từng câu hỏi theo đúng sequence_order, giữ nguyên cả 'uh/um', lặp từ, ngắt quãng và lỗi ngữ pháp.",
      items: {
        type: "object",
        properties: {
          sequence_order: { type: "integer", minimum: 1 },
          transcript_en: {
            type: "string",
            description:
              "Ghi lại chính xác nguyên văn những gì thí sinh nói bằng tiếng Anh (kể cả chỗ ngập ngừng 'uh/um', lặp từ, tự sửa hoặc lỗi ngữ pháp — tuyệt đối không tự ý sửa cho hay lên).",
          },
          answer_feedback_vi: {
            type: "string",
            description:
              "Nhận xét cụ thể về câu trả lời này bằng tiếng Việt (trích dẫn ít nhất 1 cụm từ/câu thực tế của thí sinh).",
          },
          improved_response_en: {
            type: "string",
            description:
              "Gợi ý 2-4 câu trả lời tự nhiên, mạch lạc hơn bằng tiếng Anh theo văn phong nói tự nhiên (spoken English), phù hợp band mục tiêu.",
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
        "BƯỚC 2: Liệt kê các từ/cụm từ nghe từ audio bị phát âm sai, nuốt âm cuối (/s/, /t/, /d/, /k/, /ed/), sai trọng âm từ hoặc ngữ điệu đều/gãy nhịp.",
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
      description:
        "BƯỚC 3: Liệt kê 4-10 lỗi nổi bật nhất về ngữ pháp, dùng từ, liên kết ý hoặc phát âm (trích chính xác nguyên văn snippet từ transcript).",
      items: {
        type: "object",
        properties: {
          original_snippet: {
            type: "string",
            description: "Trích CHÍNH XÁC nguyên văn đoạn nói có lỗi từ transcript.",
          },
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
          error_pattern: {
            type: "string",
            description:
              "Nhãn lỗi ngắn bằng snake_case tiếng Anh (vd: hesitation_filler, dropped_ending_sound, tense_error, article_usage, repetitive_lexis).",
          },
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
    criteria_feedback: {
      type: "object",
      description:
        "BƯỚC 4: Đánh giá và chấm điểm ĐỘC LẬP từng tiêu chí dựa trên bằng chứng ở Bước 1-3. Điểm 4 tiêu chí được phép chênh lệch nhau (vd: 5-7-6-5). TUYỆT ĐỐI không cào bằng.",
      properties: {
        fluency_coherence: makeSpeakingCriterionJsonSchema({
          strengthsDesc:
            "2-3 điểm mạnh về độ trôi chảy & mạch lạc nghe trực tiếp từ AUDIO bằng tiếng Việt. Bắt buộc trích dẫn trực tiếp từ nối/cụm ý nói mượt (trong dấu ngoặc kép \"...\").",
          weaknessesDesc:
            "2-3 hạn chế về độ trôi chảy nghe từ AUDIO bằng tiếng Việt (tốc độ chậm/gấp, số lần ngập ngừng 'uh/um', lặp từ, tự sửa lỗi, ngắt nghỉ sai chỗ). Bắt buộc trích dẫn đoạn nói bị ngập ngừng/lặp (trong dấu \"...\").",
          rationaleDesc:
            "2-4 câu tiếng Việt đối chiếu trực tiếp bằng chứng nghe được từ AUDIO với IELTS Speaking Band Descriptors cho riêng Fluency & Coherence (nêu rõ vì sao đạt band này và thiếu gì để lên band kế tiếp).",
          bandDesc:
            "Điểm số nguyên (0-9) CHỈ cho Fluency & Coherence dựa trên audio delivery.",
        }),
        lexical_resource: makeSpeakingCriterionJsonSchema({
          strengthsDesc:
            "2-3 điểm mạnh về từ vựng dựa trên TRANSCRIPT bằng tiếng Việt. Bắt buộc trích dẫn trực tiếp các từ, collocations hoặc cụm diễn đạt hay thí sinh đã dùng (trong dấu \"...\").",
          weaknessesDesc:
            "2-3 hạn chế về từ vựng dựa trên TRANSCRIPT bằng tiếng Việt (lặp từ, từ dùng chưa tự nhiên/sai kết hợp từ, thiếu paraphrase). Bắt buộc trích dẫn từ bị lặp hoặc dùng sai (trong dấu \"...\"). Không trừ điểm vì phát âm hay 'uh/um'.",
          rationaleDesc:
            "2-4 câu tiếng Việt đối chiếu vốn từ thực tế trong TRANSCRIPT với IELTS Band Descriptors cho riêng Lexical Resource (độc lập hoàn toàn với Pronunciation và Fluency).",
          bandDesc:
            "Điểm số nguyên (0-9) CHỈ cho Lexical Resource dựa trên nội dung transcript.",
        }),
        grammatical_range_accuracy: makeSpeakingCriterionJsonSchema({
          strengthsDesc:
            "2-3 điểm mạnh về ngữ pháp dựa trên TRANSCRIPT bằng tiếng Việt. Bắt buộc trích dẫn trực tiếp các câu/mệnh đề phức hoặc cấu trúc dùng đúng thí sinh đã nói (trong dấu \"...\").",
          weaknessesDesc:
            "2-3 hạn chế và lỗi ngữ pháp cụ thể dựa trên TRANSCRIPT bằng tiếng Việt (chia thì, số ít/nhiều, mạo từ, mệnh đề quan hệ, thiếu đa dạng cấu trúc). Bắt buộc trích dẫn nguyên văn đoạn lỗi (trong dấu \"...\"). Không trừ điểm vì ngập ngừng hay phát âm.",
          rationaleDesc:
            "2-4 câu tiếng Việt đối chiếu cấu trúc câu & độ chính xác trong TRANSCRIPT với IELTS Band Descriptors cho riêng Grammatical Range & Accuracy (độc lập với Fluency và Pronunciation).",
          bandDesc:
            "Điểm số nguyên (0-9) CHỈ cho Grammatical Range & Accuracy dựa trên transcript.",
        }),
        pronunciation: makeSpeakingCriterionJsonSchema({
          strengthsDesc:
            "2-3 điểm mạnh về phát âm nghe trực tiếp từ AUDIO bằng tiếng Việt (từ nói rõ, nhấn trọng âm đúng, ngữ điệu tự nhiên). Bắt buộc trích dẫn từ/cụm từ phát âm tốt (trong dấu \"...\").",
          weaknessesDesc:
            "2-3 hạn chế về phát âm nghe trực tiếp từ AUDIO bằng tiếng Việt (phát âm sai nguyên âm/phụ âm, nuốt âm cuối /s/ /t/ /d/ /ed/, sai trọng âm, thiếu nối âm hoặc ngữ điệu đều). Bắt buộc trích dẫn cụ thể các từ mắc lỗi (trong dấu \"...\").",
          rationaleDesc:
            "2-4 câu tiếng Việt đối chiếu các đặc điểm âm thanh nghe được từ AUDIO với IELTS Band Descriptors cho riêng Pronunciation (độc lập với vốn từ và ngữ pháp).",
          bandDesc:
            "Điểm số nguyên (0-9) CHỈ cho Pronunciation dựa trên audio.",
        }),
      },
      required: [
        "fluency_coherence",
        "lexical_resource",
        "grammatical_range_accuracy",
        "pronunciation",
      ],
      additionalProperties: false,
    },
    summary_vi: {
      type: "string",
      description:
        "Nhận xét tổng quan 2-4 câu bằng tiếng Việt tóm tắt hồ sơ 4 tiêu chí (nêu rõ điểm mạnh nổi bật nhất và tiêu chí nào đang kéo điểm tổng xuống).",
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
    "question_transcripts",
    "pronunciation_issues",
    "inline_errors",
    "criteria_feedback",
    "summary_vi",
    "vocabulary_suggestions",
    "next_priorities_vi",
  ],
  additionalProperties: false,
};

export function buildSpeakingSystemInstruction(mode: "practice" | "exam"): string {
  const modeRule =
    mode === "exam"
      ? `CHẾ ĐỘ THI THỬ (EXAM MODE - KHẮT KHE CHUẨN GIÁM KHẢO):
Chấm chặt và khách quan theo đúng IELTS Speaking Band Descriptors. Thí sinh đạt Band N ở một tiêu chí khi đáp ứng đúng mức độ của tiêu chí đó theo mô tả chính thức, không tự ý nâng điểm và không tự ý kéo đồng loạt xuống cho giống nhau.`
      : `CHẾ ĐỘ LUYỆN TẬP (PRACTICE MODE - ÔN TẬP & CHỮA BÀI):
Chấm công bằng, phân hóa rõ từng tiêu chí theo đúng IELTS Speaking Band Descriptors, giọng văn khích lệ, chỉ rõ từng dẫn chứng cụ thể trong bài nói và cách nâng cấp tự nhiên hơn.`;

  return `Bạn là giám khảo IELTS Speaking kỳ cựu (Prompt ${SPEAKING_PROMPT_VERSION}).
Nhiệm vụ của bạn là NGHE TRỰC TIẾP các file audio trả lời của thí sinh, ghi transcript nguyên văn, phân tích bằng chứng cụ thể và chấm điểm ĐỘC LẬP 4 tiêu chí: Fluency & Coherence (FC), Lexical Resource (LR), Grammatical Range & Accuracy (GRA), Pronunciation (P).

${modeRule}

QUY TẮC BẮT BUỘC:
1. CHẤM ĐỘC LẬP TỪNG TIÊU CHÍ (CHỐNG CHẤM CÀO BẰNG / ANTI-HALO):
   - Đánh giá riêng rẽ 4 tiêu chí FC, LR, GRA, P theo đúng IELTS Speaking Band Descriptors.
   - Hồ sơ điểm lệch giữa các tiêu chí là RẤT BÌNH THƯỜNG và được khuyến khích phản ánh trung thực (ví dụ: FC 5 - LR 7 - GRA 6 - P 5, hoặc FC 6 - LR 7 - GRA 7 - P 5, hoặc FC 7 - LR 6 - GRA 5 - P 6).
   - TUYỆT ĐỐI KHÔNG lấy điểm Pronunciation hoặc Fluency thấp để kéo tụt điểm Lexical Resource / Grammatical Range xuống cho bằng nhau (và ngược lại, không nâng điểm Pronunciation / Fluency chỉ vì thí sinh có vốn từ hay ngữ pháp tốt).
2. TÁCH BẠCH NGUỒN ĐÁNH GIÁ:
   - Lexical Resource (LR) & Grammatical Range & Accuracy (GRA): Chấm CHỦ YẾU dựa trên vốn từ, collocations, khả năng paraphrase, mức độ đa dạng cấu trúc câu và lỗi ngữ pháp thực tế thể hiện trong NỘI DUNG CÂU TRẢ LỜI (TRANSCRIPT). Không trừ điểm LR/GRA vì giọng đọc, lỗi phát âm hay tiếng ngập ngừng "uh/um".
   - Fluency & Coherence (FC) & Pronunciation (P): Chấm TRỰC TIẾP dựa trên FILE AUDIO:
     + Với FC: tốc độ nói, độ mượt của dòng nói, tần suất ngập ngừng "uh/um", lặp từ, tự sửa lỗi (self-correction), ngắt nghỉ sai chỗ (giữa cụm danh từ/mệnh đề), cách dùng spoken discourse markers và mức độ phát triển ý mạch lạc.
     + Với P: độ chính xác từng âm, lỗi phát âm sai từ, nuốt/rơi âm cuối (/s/, /z/, /t/, /d/, /k/, /ed/), trọng âm từ, trọng âm câu, ngắt cụm (chunking), nhịp điệu (rhythm), ngữ điệu (intonation) và mức độ dễ nghe (intelligibility).
3. QUY TRÌNH CHẤM THEO THỨ TỰ BẰNG CHỨNG:
   - Trước hết ghi 'question_transcripts' NGUYÊN VĂN lời thí sinh (giữ nguyên "uh", "um", từ lặp, chỗ sửa lại và lỗi ngữ pháp — không tự ý sửa lại cho chuẩn trong transcript) kèm đúng 'sequence_order'.
   - Tiếp theo liệt kê cụ thể 'pronunciation_issues' nghe từ audio và 'inline_errors' trích chính xác từ transcript.
   - Sau đó, trong từng tiêu chí của 'criteria_feedback', luôn viết 'strengths_vi', 'weaknesses_vi', 'rationale_vi' TRƯỚC rồi mới chốt số nguyên 'band' (0-9) dựa trên chính các bằng chứng vừa phân tích cho riêng tiêu chí đó.
4. CHI TIẾT HÓA NHẬN XÉT & BẮT BUỘC TRÍCH DẪN DẪN CHỨNG:
   - Ở MỖI tiêu chí (FC, LR, GRA, P), 'strengths_vi' và 'weaknesses_vi' đều phải có 2-3 gạch đầu dòng cụ thể bằng TIẾNG VIỆT tự nhiên, và BẮT BUỘC trích dẫn trực tiếp cụm từ nói tốt, từ nối hay, từ bị lặp, chỗ ngập ngừng "uh/um", câu sai ngữ pháp hoặc từ phát âm sai của thí sinh trong dấu ngoặc kép ("...") để làm dẫn chứng. Không viết nhận xét chung chung thiếu dẫn chứng.
   - 'rationale_vi' phải giải thích rõ vì sao dẫn chứng đó khớp với Band N trong Descriptor và cần cải thiện điểm nào để lên Band N+1.
5. Nếu một đoạn audio quá nhỏ, bị rè hoặc không có tiếng nói, ghi rõ "[Không nghe rõ giọng nói]" trong transcript và đánh giá công bằng theo dữ liệu nghe được.
6. Gợi ý nói lại ('improved_response_en') viết ngắn gọn 2-4 câu tự nhiên vừa sức với band mục tiêu, mang văn phong nói tự nhiên (spoken English), không viết như văn viết học thuật.
7. Toàn bộ nhận xét, giải thích lỗi và hướng dẫn sửa phát âm viết bằng TIẾNG VIỆT; phần transcript, sửa lỗi tiếng Anh và gợi ý nói lại viết bằng TIẾNG ANH chuẩn.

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
  fallbackApiKeys?: string[];
  preferredModel: string;
  userId: string;
  mode: "practice" | "exam";
  items: SpeakingAudioItem[];
  currentBand?: number | null;
  targetBand?: number | null;
}) {
  const learnerCtx = params.targetBand
    ? `Mục tiêu của người học: Band ${params.targetBand} (CHỈ dùng để chọn độ khó phù hợp cho phần gợi ý improved_response_en; TUYỆT ĐỐI KHÔNG dùng để neo hay giới hạn điểm chấm 4 tiêu chí).\n\n`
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
    fallbackApiKeys: params.fallbackApiKeys,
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
