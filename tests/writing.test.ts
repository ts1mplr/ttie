import { describe, expect, it } from "vitest";
import {
  buildWritingSystemInstruction,
  countWords,
  writingGradeResultSchema,
} from "@/lib/ai/writing-grader";

describe("Writing grader helpers", () => {
  it("counts words accurately across whitespace and newlines", () => {
    expect(countWords("")).toBe(0);
    expect(countWords("   \n\t  ")).toBe(0);
    expect(countWords("Hello world\nthis is  an essay.")).toBe(6);
  });

  it("includes May 2023 descriptors and v1.1 calibration rules in system prompt", () => {
    const examPrompt = buildWritingSystemInstruction("task2", "exam");
    expect(examPrompt).toContain("Updated May 2023");
    expect(examPrompt).toContain("v1.1");
    expect(examPrompt).toContain("CHẾ ĐỘ THI THỬ");
    expect(examPrompt).toContain("250 từ");
    expect(examPrompt).toContain("CHỈ đánh dấu lỗi sai THẬT");

    const task1Practice = buildWritingSystemInstruction("task1_academic", "practice");
    expect(task1Practice).toContain("Task Achievement (TA)");
    expect(task1Practice).toContain("150 từ");
    expect(task1Practice).toContain("CHẾ ĐỘ LUYỆN TẬP");
  });

  it("validates structured JSON output with writingGradeResultSchema", () => {
    const sample = {
      summary_vi: "Bài viết rõ ràng, bố cục hợp lý.",
      criteria_feedback: {
        task_response: {
          band: 7,
          rationale_vi: "Trả lời đầy đủ các phần của đề.",
          strengths_vi: ["Quan điểm rõ"],
          weaknesses_vi: ["Một ý hơi khái quát"],
        },
        coherence_cohesion: {
          band: 7,
          rationale_vi: "Mạch lạc tốt.",
          strengths_vi: ["Phân đoạn hợp lý"],
          weaknesses_vi: ["Từ nối lặp nhẹ"],
        },
        lexical_resource: {
          band: 6,
          rationale_vi: "Đủ từ nhưng còn lặp.",
          strengths_vi: ["Đúng ngữ cảnh"],
          weaknesses_vi: ["Thiếu collocation"],
        },
        grammatical_range_accuracy: {
          band: 6,
          rationale_vi: "Có câu phức nhưng còn lỗi nhỏ.",
          strengths_vi: ["Câu đơn chuẩn"],
          weaknesses_vi: ["Lỗi sở hữu cách"],
        },
      },
      inline_errors: [
        {
          original_snippet: "more stronger",
          correction_en: "stronger",
          category: "grammar",
          criterion: "GRA",
          error_pattern: "double_comparative",
          explanation_vi: "Không dùng more trước tính từ ngắn đã thêm -er.",
        },
      ],
      sentence_rewrites: [
        {
          original_en: "Men are more stronger.",
          improved_en: "Men generally possess greater physical strength.",
          reason_vi: "Sửa lỗi so sánh và nâng cấp từ vựng.",
          criteria_improved: ["GRA", "LR"],
        },
      ],
      vocabulary_suggestions: [
        {
          word_or_phrase: "gender parity",
          meaning_vi: "bình đẳng giới",
          example_en: "Gender parity in media coverage remains essential.",
        },
      ],
      next_priorities_vi: ["Kiểm tra lại câu so sánh."],
    };

    const parsed = writingGradeResultSchema.parse(sample);
    expect(parsed.criteria_feedback.task_response.band).toBe(7);
    expect(parsed.inline_errors[0].error_pattern).toBe("double_comparative");
  });
});
