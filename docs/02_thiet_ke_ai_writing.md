# 02. Thiết kế lớp AI chấm Writing (v1)

> Tài liệu này quy định model, cấu trúc prompt, định dạng JSON trả về và quy trình hiệu chỉnh cho tính năng chấm IELTS Writing.

---

## 1. Chọn model Gemini

| Tác vụ | Model đề xuất | Lý do |
|---|---|---|
| Chấm Writing (Thi thử / Luyện tập) | `gemini-4-hydrogen` (mặc định), `gemini-3.5-flash-lite` (nhanh/dự phòng), hoặc `gemini-4-carbon` (cần suy luận sâu) | Tốc độ cân bằng, hỗ trợ Structured Output (JSON Schema) ổn định qua Interactions API |
| Gợi ý dàn ý, từ vựng, tóm tắt tài liệu | `gemini-3.5-flash-lite` hoặc `gemini-4-hydrogen` | Nhanh, tối ưu chi phí token |

- Dùng SDK Python chính thức mới nhất: `google-genai` (>= 3.5.0) với `client.interactions.create(...)`.
- **Không** truyền `temperature`, `top_p`, `top_k` (các model Gemini 4 tự tối ưu và bỏ qua các tham số sampling này).
- Cấu hình `response_format={"type": "text", "mime_type": "application/json", "schema": ...}` để kết quả luôn đúng cấu trúc JSON, không làm vỡ giao diện.
- **Tự động thử lại & fallback model:** Khi gặp lỗi `503` (quá tải tạm thời) hoặc `404` (model ngừng hỗ trợ với tài khoản mới), backend tự động thử lại theo thời gian chờ tăng dần và chuyển sang model dự phòng (`gemini-4-hydrogen` → `gemini-3.5-flash-lite` → `gemini-4-carbon`).

---

## 2. Cấu trúc Prompt (tách thành file có phiên bản)

Prompt gồm 3 phần ghép lại:

1. **System Instruction cố định (`v1`)**:
   - Vai trò: Giám khảo IELTS Academic Writing giàu kinh nghiệm.
   - Đính kèm **nguyên văn** thang điểm công khai `ielts.org` (bản cập nhật tháng 5/2023) cho Task 1 / Task 2.
   - Quy tắc bắt buộc:
     - Điểm từng tiêu chí (`TR`/`TA`, `CC`, `LR`, `GRA`) là **số nguyên từ 0 đến 9**.
     - Điểm tổng bài (Overall) do **code backend tự tính** bằng trung bình cộng 4 tiêu chí, làm tròn đến 0.5 gần nhất (`round(avg * 2) / 2`), không để AI tự cộng.
     - Truyền số từ đếm sẵn: nếu Task 2 < 250 từ (hoặc Task 1 < 150 từ), nhắc AI đánh giá ảnh hưởng lên Task Response / Task Achievement.
     - Ngôn ngữ phản hồi: **Nhận xét, lý do, giải thích lỗi bằng tiếng Việt**; **phần sửa lỗi, viết lại câu và ví dụ từ vựng bằng tiếng Anh**.
     - **Không viết lại cả bài**: chỉ chọn 4–7 câu yếu/có lỗi để gợi ý viết lại cho mạch lạc, vừa sức với band mục tiêu.
2. **Chế độ chấm (`mode`)**:
   - `practice` (Luyện tập): chấm bám descriptor nhưng giọng văn khích lệ, chữa kỹ để học.
   - `exam` (Thi thử): chấm khắt khe như giám khảo thật — áp dụng nguyên tắc "bài phải đáp ứng đầy đủ mọi đặc điểm tích cực của mức band đó"; nếu phân vân giữa hai mức band (ví dụ 6 và 7), **bắt buộc chọn band thấp hơn**.
3. **Ngữ cảnh người học + Bài làm**:
   - Band hiện tại & band mục tiêu (từ Hồ sơ năng lực).
   - Đề bài, số từ thực tế, nội dung bài viết.

---

## 3. Định dạng JSON trả về (Contract với Frontend)

Kết quả AI trả về khớp trực tiếp với các tab trên màn hình **S09 Kết quả Writing**:

```json
{
  "summary_vi": "Nhận xét tổng quan 2-4 câu bằng tiếng Việt...",
  "criteria_feedback": {
    "task_response": {
      "band": 6,
      "rationale_vi": "Lý do cho band này, đối chiếu với descriptor...",
      "strengths_vi": ["Điểm mạnh 1", "Điểm mạnh 2"],
      "weaknesses_vi": ["Điểm yếu 1", "Điểm yếu 2"]
    },
    "coherence_cohesion": { "...": "..." },
    "lexical_resource": { "...": "..." },
    "grammatical_range_accuracy": { "...": "..." }
  },
  "inline_errors": [
    {
      "original_snippet": "more stronger",
      "correction_en": "stronger",
      "category": "grammar",
      "criterion": "GRA",
      "explanation_vi": "Không dùng 'more' trước tính từ ngắn đã chia so sánh hơn."
    }
  ],
  "sentence_rewrites": [
    {
      "original_en": "Nowadays, technology is develop very fast.",
      "improved_en": "In recent years, technology has been developing at a rapid pace.",
      "reason_vi": "Sửa lỗi chia động từ 'is develop' và nâng cấp cụm từ học thuật, tự nhiên hơn.",
      "criteria_improved": ["GRA", "LR"]
    }
  ],
  "vocabulary_suggestions": [
    {
      "word_or_phrase": "at a rapid pace",
      "meaning_vi": "với tốc độ nhanh chóng",
      "example_en": "Urbanisation is progressing at a rapid pace in developing nations."
    }
  ],
  "next_priorities_vi": [
    "Ưu tiên 1 cho bài viết sau...",
    "Ưu tiên 2..."
  ]
}
```

### Ánh xạ lên giao diện (S09)
- **Header điểm:** 4 band tiêu chí từ `criteria_feedback` + `overall_band` (do backend tính) + so sánh với band mục tiêu.
- **Tab Nhận xét:** `summary_vi` + `criteria_feedback` + `next_priorities_vi`.
- **Tab Bài có đánh dấu:** highlight `inline_errors` trực tiếp trên bài gốc theo loại (`grammar`, `vocabulary`, `spelling`, `cohesion`, `punctuation`, `task`).
- **Tab Sửa theo câu:** `sentence_rewrites` (4–7 câu đáng sửa nhất, không viết lại cả bài).
- **Nút Lưu từ vựng:** `vocabulary_suggestions`.
- **Sổ lỗi sai:** tự gom theo `inline_errors[].category` và `criterion`.

---

## 4. Quy trình chạy thử & hiệu chỉnh (Calibration)

1. Đặt các bài mẫu đã biết band vào `d:\TranTuan\HUST_IT2\Ielts\Web\Writing\Sample\` theo thư mục band (`4_5`, `5_6`, `6_7`, `7_7_5`).
2. Chạy prototype `d:\TranTuan\HUST_IT2\Ielts\Web\Design\ai_prototype\grade_writing.py` ở chế độ `exam`.
3. So sánh **Band thật** và **Band AI**:
   - Mục tiêu: độ lệch trung bình (MAE) $\le 0.5$ band.
   - Nếu AI chấm quá rộng tay hoặc quá gắt ở một tiêu chí cụ thể → chỉnh `system_instruction` → tăng phiên bản (`v1.1`) → chạy lại bộ mẫu để kiểm chứng.

---

## 5. Quản lý API Key theo từng người dùng (BYOK)

Để khi chia sẻ web cho bạn bè thì mỗi người tự dùng hạn mức/token của chính mình (không trừ vào tài khoản của chủ web):

- **Tra cứu key theo từng request:** Khi người dùng A gọi tính năng AI (chấm Writing, chấm Speaking, tóm tắt tài liệu...), backend giải mã API key của chính người dùng A để khởi tạo Gemini client cho request đó. Nếu người dùng chưa cấu hình key, trả về mã lỗi rõ ràng để frontend điều hướng sang **S23 Cài đặt**.
- **Lưu trữ an toàn (mã hóa ở DB):** Key do người dùng gửi lên được mã hóa đối xứng ở backend (ví dụ `AES-256-GCM`) bằng `ENCRYPTION_MASTER_KEY` lưu trong biến môi trường server trước khi ghi vào database.
- **Không bao giờ lộ key gốc ra ngoài:**
  - Frontend **không** gọi trực tiếp Gemini API và **không** lưu key trong `localStorage`.
  - API trả thông tin cài đặt về frontend chỉ trả dạng che bớt (`AIza...xxxx`) cùng trạng thái (`đã lưu`, `hợp lệ / lỗi`).
  - Không ghi API key vào log hệ thống hay thông báo lỗi.
- **Kiểm tra key khi lưu:** Có nút **"Kiểm tra kết nối"** gọi 1 request nhẹ thử bằng key vừa nhập; chỉ lưu khi key hợp lệ.
- **Xử lý lỗi quota / key hết hạn:** Bắt các lỗi xác thực (`401`/`403`) hoặc vượt hạn mức (`429`) từ Gemini API và trả thông báo tiếng Việt thân thiện, gợi ý người dùng kiểm tra lại key hoặc quota trên Google AI Studio.
