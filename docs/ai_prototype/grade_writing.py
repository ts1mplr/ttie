"""
Prototype chấm thử IELTS Writing Task 2 bằng Gemini API (Interactions API + Structured Output).

Ví dụ chạy trên PowerShell:
    $env:GEMINI_API_KEY="AQ...."
    python "d:\TranTuan\HUST_IT2\Ielts\Web\Design\ai_prototype\grade_writing.py" --mode exam --model gemini-4-hydrogen
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
from pathlib import Path
from typing import Literal

from google import genai
from pydantic import BaseModel, Field

ROOT = Path(__file__).resolve().parent.parent
RUBRIC_PATH = ROOT / "rubrics" / "writing_task2_descriptors_2023.md"
SAMPLE_DIR = ROOT.parent / "Writing" / "Sample"
OUTPUT_DIR = Path(__file__).resolve().parent / "results"


# ---------- JSON Schema (Pydantic) ----------

class CriterionFeedback(BaseModel):
    band: int = Field(ge=0, le=9, description="Integer band score 0-9 per official IELTS scale.")
    rationale_vi: str = Field(description="Lý do cho mức band này bằng tiếng Việt, đối chiếu trực tiếp với descriptor.")
    strengths_vi: list[str] = Field(description="2-3 điểm mạnh cụ thể (tiếng Việt).")
    weaknesses_vi: list[str] = Field(description="2-3 điểm yếu hoặc lỗi giới hạn band (tiếng Việt).")


class CriteriaFeedbackMap(BaseModel):
    task_response: CriterionFeedback
    coherence_cohesion: CriterionFeedback
    lexical_resource: CriterionFeedback
    grammatical_range_accuracy: CriterionFeedback


class InlineError(BaseModel):
    original_snippet: str = Field(description="Exact substring copied verbatim from the candidate essay.")
    correction_en: str = Field(description="Corrected English phrasing.")
    category: Literal["grammar", "vocabulary", "spelling", "cohesion", "punctuation", "task"]
    criterion: Literal["TR", "CC", "LR", "GRA"]
    explanation_vi: str = Field(description="Giải thích ngắn gọn bằng tiếng Việt.")


class SentenceRewrite(BaseModel):
    original_en: str = Field(description="Original sentence from the essay.")
    improved_en: str = Field(description="Rewritten English sentence, natural and aligned with target band.")
    reason_vi: str = Field(description="Giải thích vì sao câu sửa tốt hơn (tiếng Việt).")
    criteria_improved: list[Literal["TR", "CC", "LR", "GRA"]]


class VocabSuggestion(BaseModel):
    word_or_phrase: str = Field(description="Useful English collocation or academic expression.")
    meaning_vi: str = Field(description="Nghĩa tiếng Việt.")
    example_en: str = Field(description="Natural example sentence related to the essay topic.")


class WritingGradeResult(BaseModel):
    summary_vi: str = Field(description="Nhận xét tổng quan 2-4 câu bằng tiếng Việt.")
    criteria_feedback: CriteriaFeedbackMap
    inline_errors: list[InlineError] = Field(description="5-12 lỗi nổi bật nhất trong bài, trích nguyên văn.")
    sentence_rewrites: list[SentenceRewrite] = Field(
        description="4-7 câu yếu/lỗi nhất được viết lại cho mạch lạc. KHÔNG viết lại cả bài."
    )
    vocabulary_suggestions: list[VocabSuggestion] = Field(description="4-6 cụm từ hữu ích theo chủ đề bài viết.")
    next_priorities_vi: list[str] = Field(description="2-3 việc ưu tiên nhất cần cải thiện ở bài viết sau.")


# ---------- Helpers ----------

def calculate_overall_band(tr: int, cc: int, lr: int, gra: int) -> float:
    """IELTS half-band rounding: nearest 0.5 (0.25 -> 0.5, 0.75 -> next whole)."""
    avg = (tr + cc + lr + gra) / 4.0
    return round(avg * 2) / 2


def build_system_instruction(rubric_text: str, mode: Literal["practice", "exam"]) -> str:
    if mode == "exam":
        mode_rule = (
            "CHẾ ĐỘ THI THỬ (EXAM MODE): Chấm khắt khe đúng như giám khảo IELTS thật. "
            "Áp dụng nghiêm ngặt nguyên tắc: bài viết phải đáp ứng ĐẦY ĐỦ các đặc điểm tích cực của mức band đó; "
            "nếu còn phân vân giữa hai mức band (ví dụ 6 và 7), BẮT BUỘC chọn mức thấp hơn. Không nương tay."
        )
    else:
        mode_rule = (
            "CHẾ ĐỘ LUYỆN TẬP (PRACTICE MODE): Vẫn chấm đúng theo band descriptors, "
            "nhưng giọng văn khích lệ, giải thích chi tiết và chỉ rõ cách nâng cấp câu/ý."
        )

    return f"""Bạn là giám khảo IELTS Academic Writing giàu kinh nghiệm.
Nhiệm vụ của bạn là chấm và chữa bài IELTS Writing Task 2 dựa trên thang điểm chính thức của IELTS (Updated May 2023).

{mode_rule}

QUY TẮC BẮT BUỘC:
1. Điểm mỗi tiêu chí (TR, CC, LR, GRA) là số nguyên từ 0 đến 9.
2. Tất cả nhận xét, lý do, giải thích viết bằng TIẾNG VIỆT tự nhiên, rõ ràng, không dịch máy.
3. Tất cả phần sửa lỗi, viết lại câu, ví dụ từ vựng viết bằng TIẾNG ANH chuẩn.
4. KHÔNG viết lại cả bài essay. Chỉ chọn 4-7 câu yếu hoặc có lỗi để gợi ý viết lại cho mạch lạc, phù hợp với band mục tiêu của người học.
5. Với `inline_errors`, `original_snippet` phải trích CHÍNH XÁC nguyên văn từ bài viết của thí sinh.
6. Nếu bài dưới 250 từ, cần lưu ý mức độ phát triển ý bị hạn chế khi đánh giá Task Response.

=== OFFICIAL IELTS WRITING TASK 2 BAND DESCRIPTORS (MAY 2023) ===
{rubric_text}
"""


def _is_transient_503(exc: Exception) -> bool:
    msg = str(exc).lower()
    return "503" in msg or "service_unavailable" in msg or "high demand" in msg


def _is_model_unavailable_404(exc: Exception) -> bool:
    msg = str(exc).lower()
    return "404" in msg or "not_found" in msg or "no longer available" in msg


def grade_essay(
    client: genai.Client,
    prompt_text: str,
    essay_text: str,
    model: str = "gemini-4-hydrogen",
    mode: Literal["practice", "exam"] = "exam",
    current_band: float | None = None,
    target_band: float | None = None,
) -> tuple[WritingGradeResult, float, dict, str]:
    rubric_text = RUBRIC_PATH.read_text(encoding="utf-8")
    word_count = len(essay_text.split())

    learner_ctx = ""
    if current_band or target_band:
        learner_ctx = (
            f"\nHồ sơ người học: Band hiện tại = {current_band or 'chưa rõ'}, "
            f"Mục tiêu = {target_band or 'chưa rõ'}.\n"
        )

    user_input = f"""{learner_ctx}
=== ĐỀ BÀI (TASK 2 PROMPT) ===
{prompt_text.strip()}

=== BÀI LÀM CỦA THÍ SINH ({word_count} từ) ===
{essay_text.strip()}
"""

    candidate_models = list(dict.fromkeys([model, "gemini-3.5-flash-lite", "gemini-4-carbon"]))
    system_instruction = build_system_instruction(rubric_text, mode)
    response_format = {
        "type": "text",
        "mime_type": "application/json",
        "schema": WritingGradeResult.model_json_schema(),
    }

    interaction = None
    model_used = model
    last_exc: Exception | None = None
    for candidate_model in candidate_models:
        for attempt in range(3):
            try:
                interaction = client.interactions.create(
                    model=candidate_model,
                    system_instruction=system_instruction,
                    input=user_input,
                    response_format=response_format,
                    store=False,
                )
                model_used = candidate_model
                break
            except Exception as exc:
                last_exc = exc
                if _is_model_unavailable_404(exc):
                    print(f"   [404] {candidate_model} không khả dụng, chuyển model dự phòng...")
                    break
                if not _is_transient_503(exc):
                    raise
                if attempt < 2:
                    wait_s = 3 * (attempt + 1)
                    print(f"   [503] {candidate_model} quá tải, thử lại sau {wait_s}s...")
                    time.sleep(wait_s)
                else:
                    print(f"   [503] {candidate_model} vẫn quá tải, chuyển model dự phòng...")
        if interaction is not None:
            break

    if interaction is None:
        assert last_exc is not None
        raise last_exc

    result = WritingGradeResult.model_validate_json(interaction.output_text)
    cf = result.criteria_feedback
    overall = calculate_overall_band(
        cf.task_response.band,
        cf.coherence_cohesion.band,
        cf.lexical_resource.band,
        cf.grammatical_range_accuracy.band,
    )
    usage = {}
    if getattr(interaction, "usage", None):
        usage = {
            "total_tokens": getattr(interaction.usage, "total_tokens", None),
            "input_tokens": getattr(interaction.usage, "total_input_tokens", None),
            "output_tokens": getattr(interaction.usage, "total_output_tokens", None),
        }
    return result, overall, usage, model_used


def load_sample_files(sample_dir: Path) -> list[dict]:
    """
    Đọc các file .json hoặc .txt trong Sample/ (kể cả thư mục con như 4_5, 5_6, 6_7, 7_7_5).
    Định dạng .json: {"prompt": "...", "essay": "...", "expected_band": 6.5}
    Định dạng .txt:
        PROMPT: ...
        ---
        <nội dung bài viết>
    """
    items = []
    for path in sorted(sample_dir.rglob("*")):
        if not path.is_file():
            continue
        if path.suffix.lower() == ".json":
            data = json.loads(path.read_text(encoding="utf-8"))
            items.append({
                "name": path.relative_to(sample_dir).as_posix(),
                "prompt": data["prompt"],
                "essay": data["essay"],
                "expected_band": data.get("expected_band"),
            })
        elif path.suffix.lower() == ".txt":
            raw = path.read_text(encoding="utf-8")
            if "---" in raw:
                p, e = raw.split("---", 1)
                prompt = p.replace("PROMPT:", "", 1).strip()
                essay = e.strip()
            else:
                prompt = "(Không có đề riêng — hãy suy luận đề từ bài viết)"
                essay = raw.strip()
            items.append({
                "name": path.relative_to(sample_dir).as_posix(),
                "prompt": prompt,
                "essay": essay,
                "expected_band": path.parent.name if path.parent != sample_dir else None,
            })
    return items


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description="Chấm thử IELTS Writing Task 2 bằng Gemini")
    parser.add_argument("--model", default="gemini-4-hydrogen")
    parser.add_argument("--mode", choices=["practice", "exam"], default="exam")
    parser.add_argument("--limit", type=int, default=3)
    args = parser.parse_args()

    if not (os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")):
        print("Lỗi: Chưa thiết lập biến môi trường GEMINI_API_KEY.")
        sys.exit(1)

    samples = load_sample_files(SAMPLE_DIR)[: args.limit]
    if not samples:
        print(f"Chưa tìm thấy file .txt hoặc .json nào trong: {SAMPLE_DIR}")
        sys.exit(1)

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    client = genai.Client()

    print(f"Đang chấm {len(samples)} bài | model={args.model} | mode={args.mode}\n")
    for idx, s in enumerate(samples, 1):
        print(f"[{idx}/{len(samples)}] {s['name']} (mốc: {s['expected_band']})...")
        result, overall, usage, model_used = grade_essay(
            client, s["prompt"], s["essay"], model=args.model, mode=args.mode
        )
        cf = result.criteria_feedback
        print(
            f"   => AI ({model_used}): Overall {overall} | "
            f"TR={cf.task_response.band} CC={cf.coherence_cohesion.band} "
            f"LR={cf.lexical_resource.band} GRA={cf.grammatical_range_accuracy.band} "
            f"| tokens={usage.get('total_tokens')}"
        )
        out_file = OUTPUT_DIR / f"result_{idx}_{Path(s['name']).stem}.json"
        out_file.write_text(
            json.dumps(
                {
                    "sample": s["name"],
                    "expected_band": s["expected_band"],
                    "model_used": model_used,
                    "ai_overall": overall,
                    "usage": usage,
                    "result": result.model_dump(),
                },
                ensure_ascii=False,
                indent=2,
            ),
            encoding="utf-8",
        )
    print(f"\nĐã lưu kết quả chi tiết vào: {OUTPUT_DIR}")


if __name__ == "__main__":
    main()
