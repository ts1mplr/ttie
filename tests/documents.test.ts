import { describe, expect, it } from "vitest";
import { documentAnalysisSchema } from "@/lib/ai/document-processor";
import { detectDocumentType } from "@/lib/storage/document-storage";

describe("Document storage & AI analysis schema", () => {
  it("detects supported document mime types and extensions", () => {
    expect(detectDocumentType("lecture.pdf", "application/pdf")).toEqual({
      fileType: "pdf",
      mimeType: "application/pdf",
      extension: "pdf",
    });
    expect(
      detectDocumentType(
        "notes.docx",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      )
    ).toEqual({
      fileType: "docx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      extension: "docx",
    });
    expect(detectDocumentType("chart.png", "image/png")).toEqual({
      fileType: "image",
      mimeType: "image/png",
      extension: "png",
    });
    expect(detectDocumentType("malware.exe", "application/octet-stream")).toBeNull();
  });

  it("validates AI document summary, vocab, and extracted prompts", () => {
    const sample = {
      summary_vi: "Tài liệu hướng dẫn cách viết mở bài và thân bài Task 2.",
      extracted_vocab: [
        {
          word_or_phrase: "mitigate the impact",
          meaning_vi: "giảm thiểu tác động",
          example_en: "Governments should take action to mitigate the impact of climate change.",
        },
      ],
      extracted_prompts: [
        {
          skill: "writing",
          task_or_part: "task2",
          topic: "Environment",
          prompt_text: "Some people think individuals cannot solve environmental problems.",
          model_answer: null,
        },
      ],
    };

    const parsed = documentAnalysisSchema.parse(sample);
    expect(parsed.extracted_vocab).toHaveLength(1);
    expect(parsed.extracted_prompts[0].skill).toBe("writing");
  });
});
