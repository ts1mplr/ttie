import { describe, expect, it } from "vitest";
import {
  buildModelFallbackChain,
  createGeminiClient,
  GEMINI_API_VERSION,
} from "@/lib/ai/gemini-client";
import { SPEAKING_PROMPT_VERSION } from "@/lib/ai/rubrics";
import {
  buildSpeakingSystemInstruction,
  SPEAKING_GRADE_JSON_SCHEMA,
  speakingGradeResultSchema,
} from "@/lib/ai/speaking-grader";
import { calculateOverallBand } from "@/lib/scoring/band";
import { normalizeAudioMimeType } from "@/lib/storage/audio-storage";

describe("Speaking audio & grader helpers", () => {
  it("normalizes browser MediaRecorder mime types for Gemini", () => {
    expect(normalizeAudioMimeType("audio/webm;codecs=opus")).toEqual({
      mimeType: "audio/webm",
      extension: "webm",
    });
    expect(normalizeAudioMimeType("audio/mp4")).toEqual({
      mimeType: "audio/m4a",
      extension: "m4a",
    });
    expect(normalizeAudioMimeType("audio/ogg;codecs=opus")).toEqual({
      mimeType: "audio/ogg",
      extension: "ogg",
    });
  });

  it("includes official Speaking descriptors in system instruction", () => {
    const exam = buildSpeakingSystemInstruction("exam");
    expect(exam).toContain("Fluency & Coherence (FC)");
    expect(exam).toContain("Pronunciation (P)");
    expect(exam).toContain("CHẾ ĐỘ THI THỬ");

    const practice = buildSpeakingSystemInstruction("practice");
    expect(practice).toContain("CHẾ ĐỘ LUYỆN TẬP");
  });

  it("validates structured JSON output with speakingGradeResultSchema", () => {
    const sample = {
      summary_vi: "Bài nói tự nhiên, ý rõ ràng.",
      criteria_feedback: {
        fluency_coherence: {
          band: 6,
          rationale_vi: "Nói trôi chảy ở câu đơn, thỉnh thoảng ngập ngừng.",
          strengths_vi: ["Giữ được mạch trả lời"],
          weaknesses_vi: ["Lặp từ nối"],
        },
        lexical_resource: {
          band: 6,
          rationale_vi: "Đủ từ cho chủ đề quen thuộc.",
          strengths_vi: ["Dùng từ hợp ngữ cảnh"],
          weaknesses_vi: ["Chưa có idiom tự nhiên"],
        },
        grammatical_range_accuracy: {
          band: 6,
          rationale_vi: "Dùng được câu phức cơ bản.",
          strengths_vi: ["Chia thì tương đối ổn"],
          weaknesses_vi: ["Thiếu mạo từ"],
        },
        pronunciation: {
          band: 6,
          rationale_vi: "Dễ hiểu, đôi chỗ thiếu âm cuối.",
          strengths_vi: ["Ngữ điệu rõ ràng"],
          weaknesses_vi: ["Rơi âm cuối /s/"],
        },
      },
      question_transcripts: [
        {
          sequence_order: 1,
          transcript_en: "I really love my hometown because it is peaceful.",
          answer_feedback_vi: "Trả lời đúng trọng tâm, nên mở rộng thêm 1-2 ví dụ.",
          improved_response_en:
            "I'm really fond of my hometown, mainly because of its laid-back atmosphere and friendly locals.",
        },
      ],
      pronunciation_issues: [
        {
          word_or_phrase: "peaceful",
          issue_vi: "Chú ý âm /l/ ở cuối từ.",
          tip_vi: "Đặt đầu lưỡi chạm nhẹ chân răng trên khi kết thúc từ.",
        },
      ],
      inline_errors: [
        {
          original_snippet: "it have many park",
          correction_en: "it has many parks",
          category: "grammar",
          criterion: "GRA",
          error_pattern: "subject_verb_agreement",
          explanation_vi: "Chủ ngữ 'it' đi với 'has' và danh từ số nhiều 'parks'.",
        },
      ],
      vocabulary_suggestions: [
        {
          word_or_phrase: "laid-back atmosphere",
          meaning_vi: "bầu không khí thư thái, bình yên",
          example_en: "I enjoy the laid-back atmosphere of my coastal hometown.",
        },
      ],
      next_priorities_vi: ["Luyện phát âm rõ âm cuối /s/ và /l/."],
    };

    const parsed = speakingGradeResultSchema.parse(sample);
    expect(parsed.criteria_feedback.pronunciation.band).toBe(6);
    expect(parsed.question_transcripts[0].sequence_order).toBe(1);
  });

  it("configures Gemini client with v1beta for multimodal audio support", () => {
    expect(GEMINI_API_VERSION).toBe("v1beta");
    const client = createGeminiClient("test-key") as unknown as {
      apiClient: { getApiVersion(): string };
    };
    expect(client.apiClient.getApiVersion()).toBe("v1beta");
  });

  it("enforces anti-halo independent scoring, source separation, and direct quotes in system prompt", () => {
    const prompt = buildSpeakingSystemInstruction("practice");
    expect(SPEAKING_PROMPT_VERSION).toBe("v2");
    expect(prompt).toContain("Prompt v2");
    expect(prompt).toContain("CHẤM ĐỘC LẬP TỪNG TIÊU CHÍ");
    expect(prompt).toContain("TÁCH BẠCH NGUỒN ĐÁNH GIÁ");
    expect(prompt).toContain("TRANSCRIPT");
    expect(prompt).toContain("FILE AUDIO");
    expect(prompt).toContain("BẮT BUỘC trích dẫn trực tiếp");
  });

  it("orders evidence fields before criterion band in SPEAKING_GRADE_JSON_SCHEMA", () => {
    const topRequired = SPEAKING_GRADE_JSON_SCHEMA.required as string[];
    expect(topRequired.indexOf("question_transcripts")).toBeLessThan(
      topRequired.indexOf("criteria_feedback")
    );
    expect(topRequired.indexOf("pronunciation_issues")).toBeLessThan(
      topRequired.indexOf("criteria_feedback")
    );
    expect(topRequired.indexOf("inline_errors")).toBeLessThan(
      topRequired.indexOf("criteria_feedback")
    );

    const criteriaProps = (
      SPEAKING_GRADE_JSON_SCHEMA.properties as Record<
        string,
        { properties: Record<string, { required: string[] }> }
      >
    ).criteria_feedback.properties;

    for (const key of [
      "fluency_coherence",
      "lexical_resource",
      "grammatical_range_accuracy",
      "pronunciation",
    ]) {
      const req = criteriaProps[key].required;
      expect(req.indexOf("strengths_vi")).toBeLessThan(req.indexOf("band"));
      expect(req.indexOf("weaknesses_vi")).toBeLessThan(req.indexOf("band"));
      expect(req.indexOf("rationale_vi")).toBeLessThan(req.indexOf("band"));
    }
  });

  it("calculates official IELTS Overall Band rounded to nearest 0.5 for uneven Speaking profiles", () => {
    expect(calculateOverallBand(5, 7, 6, 7)).toBe(6.5); // 6.25 -> 6.5
    expect(calculateOverallBand(7, 7, 7, 6)).toBe(7.0); // 6.75 -> 7.0
    expect(calculateOverallBand(5, 7, 6, 5)).toBe(6.0); // 5.75 -> 6.0
    expect(calculateOverallBand(5, 6, 6, 5)).toBe(5.5); // 5.5 -> 5.5
    expect(calculateOverallBand(5, 5, 6, 5)).toBe(5.5); // 5.25 -> 5.5
  });

  it("builds model fallback chain with flash-lite alternatives for 429 fallback", () => {
    expect(buildModelFallbackChain("gemini-4-hydrogen")).toEqual([
      "gemini-4-hydrogen",
      "gemini-3.5-flash-lite",
      "gemini-3.1-flash-lite",
      "gemini-4-carbon",
    ]);

    const flashFirst = buildModelFallbackChain("gemini-3.5-flash-lite");
    expect(flashFirst[0]).toBe("gemini-3.5-flash-lite");
    expect(flashFirst).toContain("gemini-3.1-flash-lite");
  });
});
