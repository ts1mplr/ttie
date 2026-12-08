# 05. Thiết kế API (Bước 6 — Phương án A: Next.js Route Handlers)

> Toàn bộ API nằm dưới `/api/*` trong Next.js App Router, validate input bằng **Zod**, xác thực qua session cookie (trừ endpoint đăng ký bằng mã mời).
> Mọi endpoint gọi Gemini đều đọc & giải mã BYOK key của chính `current_user` trong RAM.

---

## 1. Quy ước chung

### Định dạng lỗi chuẩn
```json
{
  "error": {
    "code": "MISSING_API_KEY",
    "message_vi": "Bạn chưa cấu hình Gemini API key. Vui lòng vào Cài đặt để thêm key."
  }
}
```

| Mã lỗi (`code`) | HTTP Status | Khi nào xảy ra |
|---|---|---|
| `VALIDATION_ERROR` | `400` | Dữ liệu gửi lên sai định dạng / thiếu trường bắt buộc (Zod) |
| `UNAUTHORIZED` | `401` | Chưa đăng nhập hoặc phiên đăng nhập hết hạn |
| `INVALID_API_KEY` | `401` | Gemini API key cá nhân bị sai hoặc đã bị thu hồi |
| `FORBIDDEN` | `403` | Truy cập dữ liệu của người khác, không phải Admin, hoặc mã mời không hợp lệ |
| `MISSING_API_KEY` | `403` | Người dùng chưa lưu Gemini API key mà gọi tính năng AI |
| `NOT_FOUND` | `404` | Không tìm thấy tài nguyên theo `id` |
| `AI_RATE_LIMITED` | `429` | Key cá nhân chạm giới hạn lượt gọi/phút (Free Tier) hoặc hết quota |
| `AI_UNAVAILABLE` | `503` | Gemini quá tải sau khi đã tự thử lại + fallback model |

### Phân trang chuẩn
- Query: `?page=1&limit=20`
- Response danh sách: `{ "items": [...], "total": 42, "page": 1, "limit": 20 }`

---

## 2. Nhóm Auth, Lời mời & Hồ sơ năng lực

| Method & Path | Quyền | Request Body | Response chính |
|---|---|---|---|
| `POST /api/auth/register-with-invite` | Công khai (có `invite_code`) | `{ invite_code, email, name, password }` | `201` `{ user }` (chặn nếu code hết hạn/hết lượt) |
| `GET /api/invites` | Admin | — | `{ items: [{ id, code, max_uses, used_count, expires_at, is_active }] }` |
| `POST /api/invites` | Admin | `{ max_uses, expires_at? }` | `201` `{ id, code, invite_url }` |
| `PATCH /api/invites/[id]` | Admin | `{ is_active }` | `{ id, is_active }` |
| `GET /api/profile` | Đã đăng nhập | — | `{ exam_date, current_overall, current_writing, current_speaking, current_criteria_json, target_overall, target_criteria_json, onboarding_completed }` |
| `PUT /api/profile` | Đã đăng nhập | Toàn bộ trường hồ sơ (bắt buộc lúc Onboarding **S02** hoặc sửa trong **S23**) | `{ ...profile, onboarding_completed: true }` |

---

## 3. Nhóm BYOK API Key & Thống kê Token

| Method & Path | Quyền | Request Body | Response chính |
|---|---|---|---|
| `GET /api/settings/api-key` | Đã đăng nhập | — | `{ has_key, key_preview, preferred_model, is_valid, last_verified_at }` (**không bao giờ** trả key thô) |
| `PUT /api/settings/api-key` | Đã đăng nhập | `{ api_key, preferred_model? }` | Gọi test nhẹ Gemini → mã hóa `AES-256-GCM` → lưu DB → `{ has_key: true, key_preview, is_valid: true, preferred_model }` |
| `DELETE /api/settings/api-key` | Đã đăng nhập | — | `200` `{ has_key: false }` |
| `POST /api/settings/api-key/verify` | Đã đăng nhập | `{ api_key? }` (bỏ trống thì test key đang lưu) | `{ is_valid, model_tested, message_vi }` |
| `GET /api/settings/usage` | Đã đăng nhập | Query: `?days=30` | `{ total_requests, total_input_tokens, total_output_tokens, by_feature: [...], recent_logs: [...] }` |

---

## 4. Nhóm Writing

| Method & Path | Quyền | Request Body / Query | Response chính |
|---|---|---|---|
| `GET /api/writing/prompts` | Đã đăng nhập | `?taskType=&topic=&questionType=&status=done|todo&page=1` | Danh sách đề của user hoặc `visibility = 'shared'` |
| `POST /api/writing/prompts` | Đã đăng nhập | `{ task_type, question_type?, topic, prompt_text, image_storage_key?, model_answer?, visibility? }` | `201` `{ prompt }` |
| `GET / PATCH / DELETE /api/writing/prompts/[id]` | Chủ sở hữu đề / Admin | Trường cần sửa | `{ prompt }` (chú ý: chỉ trả `model_answer` khi user đã có ít nhất 1 bài nộp cho đề đó) |
| `POST /api/writing/prompts/upload-url` | Đã đăng nhập | `{ filename, mime_type, size_bytes }` | `{ upload_url, storage_key }` (cho ảnh biểu đồ Task 1) |
| `POST /api/writing/prompts/[id]/hint` | Đã đăng nhập + BYOK | `{}` (chỉ dùng ở chế độ `practice`) | `{ outline_vi: [...], suggested_vocab: [...] }` |
| `GET /api/writing/submissions` | Đã đăng nhập | `?promptId=&mode=&page=1` | Lịch sử bài làm + điểm tổng từng lần viết (**S10**) |
| `POST /api/writing/submissions` | Đã đăng nhập | `{ prompt_id, mode, essay_text, time_spent_sec }` | `201` `{ id, status: "draft", attempt_number, word_count }` |
| `GET / PATCH /api/writing/submissions/[id]` | Chủ sở hữu | PATCH: `{ essay_text?, time_spent_sec? }` (tự lưu nháp) | `{ submission, grade? }` |
| `POST /api/writing/submissions/[id]/grade` | Chủ sở hữu + BYOK | `{ essay_text, time_spent_sec }` | Chốt nộp bài → gọi Gemini → tính `overall_band` ở backend → lưu `writing_grades` + gom `error_logs` → `{ submission, grade }` |

---

## 5. Nhóm Speaking

| Method & Path | Quyền | Request Body / Query | Response chính |
|---|---|---|---|
| `GET /api/speaking/prompts` | Đã đăng nhập | `?part=1|2|3&topic=&quarter=&page=1` | Danh sách câu hỏi / cue card |
| `POST /api/speaking/prompts` | Đã đăng nhập | `{ part, topic, quarter?, question_text, cue_card_points?, visibility? }` | `201` `{ prompt }` |
| `GET /api/speaking/sessions` | Đã đăng nhập | `?mode=&page=1` | Lịch sử các buổi luyện / thi thử Speaking (**S15**) |
| `POST /api/speaking/sessions` | Đã đăng nhập | `{ mode, prompt_ids: [...] }` | `201` `{ session }` |
| `POST /api/speaking/sessions/[id]/upload-url` | Chủ sở hữu | `{ prompt_id, mime_type, size_bytes }` (`audio/webm` hoặc `audio/mp4`) | `{ upload_url, storage_key }` |
| `POST /api/speaking/sessions/[id]/recordings` | Chủ sở hữu | `{ prompt_id, sequence_order, audio_storage_key, mime_type, duration_sec }` | `201` `{ recording }` |
| `POST /api/speaking/sessions/[id]/grade` | Chủ sở hữu + BYOK | `{}` | Gửi audio từ Storage tới Gemini multimodal → trả `{ session, recordings_with_transcripts }` (**S14**) |

---

## 6. Nhóm Tài liệu, Từ vựng & Sổ lỗi sai

| Method & Path | Quyền | Request Body / Query | Response chính |
|---|---|---|---|
| `POST /api/documents/upload-url` | Đã đăng nhập | `{ filename, file_type, size_bytes }` | `{ upload_url, storage_key }` |
| `GET /api/documents` | Đã đăng nhập | `?tag=&status=&page=1` | Danh sách tài liệu của user hoặc `shared` (**S16**) |
| `POST /api/documents` | Đã đăng nhập | `{ title, file_type, file_storage_key, file_size_bytes, tags, is_exam_book, visibility }` | `201` `{ document }` |
| `GET / DELETE /api/documents/[id]` | Chủ sở hữu (GET cho cả `shared`) | — | `{ document, download_url }` (Presigned URL đọc file gốc) |
| `POST /api/documents/[id]/process` | Chủ sở hữu + BYOK | `{}` | AI đọc file → sinh `summary_vi`, `extracted_vocab_json`, và `extracted_prompts_draft_json` (nếu `is_exam_book=true`) |
| `POST /api/documents/[id]/approve-prompts` | Chủ sở hữu | `{ approved_prompts: [...] }` | Lưu các đề đã duyệt vào `writing_prompts` / `speaking_prompts` (**S19**) |
| `GET / POST /api/vocab` | Đã đăng nhập | GET: `?search=&sourceType=&page=1`<br>POST: `{ word_or_phrase, meaning_vi, example_en?, source_type, source_id? }` | Danh sách / Tạo mục từ vựng (**S20**) |
| `PATCH / DELETE /api/vocab/[id]` | Chủ sở hữu | `{ meaning_vi?, example_en?, mastery_level? }` | Cập nhật / Xóa từ vựng |
| `GET /api/errors` | Đã đăng nhập | `?skill=writing|speaking&groupBy=category|pattern` | Danh sách lỗi và số lần lặp lại (**S21**) |

---

## 7. Nhóm Bộ hiệu chỉnh & Dashboard

| Method & Path | Quyền | Request Body / Query | Response chính |
|---|---|---|---|
| `GET / POST /api/calibration/samples` | Admin | POST: `{ task_type, prompt_text, essay_text, expected_overall, expected_criteria_json?, source_label }` | Quản lý bộ bài mẫu chuẩn (**S22**) |
| `DELETE /api/calibration/samples/[id]` | Admin | — | `200` `{ deleted: true }` |
| `GET / POST /api/calibration/runs` | Admin + BYOK | POST: `{ prompt_version, model_used, mode, sample_ids? }` | Chạy chấm toàn bộ mẫu chuẩn → tính `mae_overall` & độ lệch từng tiêu chí |
| `GET /api/dashboard/summary` | Đã đăng nhập | — | `{ profile, latest_bands, history_series, criteria_gaps, recent_submissions, top_repeated_errors }` (**S03**) |
