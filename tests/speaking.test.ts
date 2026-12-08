import { describe, expect, it } from "vitest";
import {
  createGeminiClient,
  GEMINI_API_VERSION,
} from "@/lib/ai/gemini-client";
import {
  buildSpeakingSystemInstruction,
  speakingGradeResultSchema,
} from "@/lib/ai/speaking-grader";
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
});
