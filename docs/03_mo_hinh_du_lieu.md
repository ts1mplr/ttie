# 03. Mô hình dữ liệu (Bước 4)

> Hệ quản trị: **PostgreSQL**. Tất cả khóa chính dùng `UUID`, thời gian dùng `TIMESTAMPTZ`.
> Thiết kế theo nguyên tắc **tách biệt dữ liệu theo `user_id`**, sẵn sàng cho việc chia sẻ nhóm kín (mỗi người tự nhập Gemini API key riêng - BYOK) và mở rộng Reading/Listening sau này.

---

## 1. Sơ đồ quan hệ tổng quát

```mermaid
erDiagram
    users ||--o| user_profiles : has
    users ||--o| user_api_keys : owns
    users ||--o{ invite_codes : creates
    users ||--o{ writing_prompts : creates
    users ||--o{ writing_submissions : submits
    writing_prompts ||--o{ writing_submissions : receives
    writing_submissions ||--o{ writing_grades : graded_by

    users ||--o{ speaking_prompts : creates
    users ||--o{ speaking_sessions : practices
    speaking_prompts ||--o{ speaking_recordings : prompts
    speaking_sessions ||--o{ speaking_recordings : contains

    users ||--o{ documents : uploads
    users ||--o{ vocab_items : saves
    users ||--o{ error_logs : tracks
    users ||--o{ ai_usage_logs : consumes

    calibration_samples ||--o{ calibration_runs : tested_in
```

---

## 2. Chi tiết các bảng theo nhóm

### Nhóm 1: Người dùng, Lời mời & BYOK

| Bảng | Trường chính | Ghi chú & Index |
|---|---|---|
| **`users`** | `id` (UUID PK), `email` (UNIQUE), `name`, `role` (`admin` \| `member`), `invited_by_code_id` (FK nullable), `created_at`, `last_login_at` | Không cho đăng ký tự do; tạo tài khoản bắt buộc đi qua mã mời (trừ admin đầu tiên). |
| **`invite_codes`** | `id` (UUID PK), `code` (UNIQUE), `created_by` (FK → `users`), `max_uses`, `used_count`, `expires_at`, `is_active`, `created_at` | Admin tạo link/mã mời bạn bè. |
| **`user_api_keys`** | `id` (UUID PK), `user_id` (UNIQUE FK → `users`), `provider` (`gemini`), `encrypted_key` (TEXT), `iv` (TEXT), `auth_tag` (TEXT), `key_preview` (VARCHAR, ví dụ `AQ.A...7f9b`), `preferred_model` (VARCHAR, mặc định `gemini-4-hydrogen`), `is_valid` (BOOLEAN), `last_verified_at`, `updated_at` | Mã hóa **AES-256-GCM** bằng `ENCRYPTION_MASTER_KEY` ở server. Không bao giờ trả `encrypted_key` hay key thô về frontend. |
| **`user_profiles`** | `id` (UUID PK), `user_id` (UNIQUE FK → `users`), `exam_date` (DATE nullable), `current_overall` (NUMERIC(2,1)), `current_writing` (NUMERIC(2,1)), `current_speaking` (NUMERIC(2,1)), `current_criteria_json` (JSONB: `{writing: {ta_tr, cc, lr, gra}, speaking: {fc, lr, gra, p}}`), `target_overall` (NUMERIC(2,1)), `target_criteria_json` (JSONB cùng cấu trúc), `onboarding_completed` (BOOLEAN), `updated_at` | Lưu kết quả wizard đánh giá đầu vào & mục tiêu ở màn **S02**. |

---

### Nhóm 2: Writing

| Bảng | Trường chính | Ghi chú & Index |
|---|---|---|
| **`writing_prompts`** | `id` (UUID PK), `task_type` (`task1_academic` \| `task2`), `question_type` (VARCHAR, vd: `opinion`, `discussion`, `line_graph`), `topic` (VARCHAR), `prompt_text` (TEXT), `image_storage_key` (TEXT nullable, cho Task 1), `source` (VARCHAR, vd: `ZIM 2020`, `Tự nhập`), `source_document_id` (FK → `documents` nullable), `model_answer` (TEXT nullable), `visibility` (`private` \| `shared`), `created_by` (FK → `users`), `created_at` | Index: `(task_type, topic)`, `(visibility, created_by)`. Bài mẫu chỉ hiển thị sau khi người dùng đã nộp bài. |
| **`writing_submissions`** | `id` (UUID PK), `user_id` (FK → `users`), `prompt_id` (FK → `writing_prompts`), `mode` (`practice` \| `exam`), `status` (`draft` \| `grading` \| `graded` \| `failed`), `essay_text` (TEXT), `word_count` (INT), `time_spent_sec` (INT), `attempt_number` (INT), `error_message` (TEXT nullable), `submitted_at`, `updated_at` | Index: `(user_id, prompt_id, attempt_number)` để hỗ trợ viết lại nhiều lần và so sánh tiến bộ (**S10**). |
| **`writing_grades`** | `id` (UUID PK), `submission_id` (FK → `writing_submissions`), `prompt_version` (VARCHAR, vd: `v1.1`), `model_used` (VARCHAR), `tr_or_ta_band` (SMALLINT), `cc_band` (SMALLINT), `lr_band` (SMALLINT), `gra_band` (SMALLINT), `overall_band` (NUMERIC(2,1)), `feedback_json` (JSONB), `input_tokens` (INT), `output_tokens` (INT), `created_at` | Lưu toàn bộ JSON kết quả chấm (`summary_vi`, `criteria_feedback`, `inline_errors`, `sentence_rewrites`, `vocabulary_suggestions`, `next_priorities_vi`). Một submission có thể chấm lại bằng phiên bản prompt mới. |

---

### Nhóm 3: Speaking

| Bảng | Trường chính | Ghi chú & Index |
|---|---|---|
| **`speaking_prompts`** | `id` (UUID PK), `part` (`1` \| `2` \| `3`), `topic` (VARCHAR), `quarter` (VARCHAR nullable, vd: `2026-Q4`), `question_text` (TEXT), `cue_card_points` (JSONB nullable, cho Part 2), `visibility` (`private` \| `shared`), `created_by` (FK → `users`), `created_at` | Index: `(part, topic, quarter)`. |
| **`speaking_sessions`** | `id` (UUID PK), `user_id` (FK → `users`), `mode` (`practice` \| `exam`), `status` (`recording` \| `grading` \| `graded` \| `failed`), `prompt_version` (VARCHAR), `model_used` (VARCHAR), `fc_band` (SMALLINT nullable), `lr_band` (SMALLINT nullable), `gra_band` (SMALLINT nullable), `p_band` (SMALLINT nullable), `overall_band` (NUMERIC(2,1) nullable), `feedback_json` (JSONB nullable), `created_at`, `graded_at` | `practice`: 1 session thường có 1 recording. `exam`: 1 session gom nhiều recording qua Part 1 → 2 → 3 rồi chấm chung. |
| **`speaking_recordings`** | `id` (UUID PK), `session_id` (FK → `speaking_sessions`), `prompt_id` (FK → `speaking_prompts`), `sequence_order` (SMALLINT), `audio_storage_key` (TEXT), `mime_type` (VARCHAR), `duration_sec` (INT), `transcript_text` (TEXT nullable), `question_feedback_json` (JSONB nullable), `created_at` | Lưu file audio trên Object Storage (R2/Supabase Storage), DB chỉ giữ `audio_storage_key`. |

---

### Nhóm 4: Tài liệu, Từ vựng & Sổ lỗi sai

| Bảng | Trường chính | Ghi chú & Index |
|---|---|---|
| **`documents`** | `id` (UUID PK), `user_id` (FK → `users`), `title` (VARCHAR), `file_type` (`pdf` \| `docx` \| `image`), `file_storage_key` (TEXT), `file_size_bytes` (INT), `tags` (JSONB array), `is_exam_book` (BOOLEAN), `visibility` (`private` \| `shared`), `status` (`pending` \| `processing` \| `ready` \| `failed`), `summary_vi` (TEXT nullable), `extracted_vocab_json` (JSONB nullable), `extracted_prompts_draft_json` (JSONB nullable), `created_at` | Cho phép upload PDF/DOCX → AI chạy nền sinh tóm tắt + từ vựng; nếu là sách đề thì đẩy ra `extracted_prompts_draft_json` để duyệt (**S19**). |
| **`vocab_items`** | `id` (UUID PK), `user_id` (FK → `users`), `word_or_phrase` (VARCHAR), `meaning_vi` (TEXT), `example_en` (TEXT nullable), `source_type` (`writing` \| `speaking` \| `document` \| `manual`), `source_id` (UUID nullable), `mastery_level` (SMALLINT, mặc định `0`), `next_review_at` (TIMESTAMPTZ nullable), `created_at` | Sổ từ vựng (**S20**); chừa sẵn `mastery_level` và `next_review_at` để làm flashcard ôn tập sau này. |
| **`error_logs`** | `id` (UUID PK), `user_id` (FK → `users`), `skill` (`writing` \| `speaking`), `submission_or_session_id` (UUID), `criterion` (`TR` \| `TA` \| `CC` \| `LR` \| `GRA` \| `FC` \| `P`), `category` (`grammar` \| `vocabulary` \| `spelling` \| `cohesion` \| `punctuation` \| `task` \| `pronunciation`), `error_pattern` (VARCHAR, vd: `comma_splice`, `article_usage`), `original_snippet` (TEXT), `correction_en` (TEXT), `explanation_vi` (TEXT), `created_at` | Tự động trích từ `inline_errors` khi chấm xong. Index: `(user_id, skill, category, error_pattern)` để đếm số lần lặp lại trên **S21** & **Dashboard**. |

---

### Nhóm 5: Bộ hiệu chỉnh & Nhật ký sử dụng AI

| Bảng | Trường chính | Ghi chú & Index |
|---|---|---|
| **`calibration_samples`** | `id` (UUID PK), `task_type` (`task1_academic` \| `task2`), `prompt_text` (TEXT), `essay_text` (TEXT), `expected_overall` (NUMERIC(2,1)), `expected_criteria_json` (JSONB nullable), `source_label` (VARCHAR), `created_by` (FK → `users`), `created_at` | Bộ bài mẫu chuẩn dùng cho màn **S22 Bộ hiệu chỉnh**. |
| **`calibration_runs`** | `id` (UUID PK), `prompt_version` (VARCHAR), `model_used` (VARCHAR), `mode` (`practice` \| `exam`), `sample_count` (INT), `mae_overall` (NUMERIC(3,2)), `results_json` (JSONB), `run_by` (FK → `users`), `created_at` | Lưu lịch sử kiểm tra độ lệch điểm mỗi khi sửa prompt chấm. |
| **`ai_usage_logs`** | `id` (UUID PK), `user_id` (FK → `users`), `feature` (`writing_grade` \| `speaking_grade` \| `doc_summary` \| `doc_extract` \| `key_verify`), `model_used` (VARCHAR), `input_tokens` (INT), `output_tokens` (INT), `total_tokens` (INT), `latency_ms` (INT), `status` (`success` \| `error`), `error_code` (VARCHAR nullable), `created_at` | Index: `(user_id, created_at DESC)` để mỗi người tự theo dõi lượng token đã dùng ở **S23 Cài đặt**. |

---

## 3. Quy tắc cách ly dữ liệu & Khả năng mở rộng

1. **Cách ly dữ liệu giữa các người dùng:**
   - Toàn bộ bảng cá nhân (`user_profiles`, `user_api_keys`, `writing_submissions`, `speaking_sessions`, `vocab_items`, `error_logs`, `ai_usage_logs`) lọc cứng theo `user_id` từ phiên đăng nhập trên server.
   - Đề bài (`writing_prompts`, `speaking_prompts`) và tài liệu (`documents`) chỉ hiển thị nếu `created_by = current_user.id` **hoặc** `visibility = 'shared'`.
   - File trên Object Storage không để public URL trực tiếp — chỉ truy cập qua **Presigned URL** ngắn hạn do backend cấp sau khi kiểm tra quyền.
2. **Mở rộng Reading / Listening sau này:**
   - Khi làm thêm Reading/Listening, chỉ cần thêm 2–3 bảng mới (`reading_listening_tests`, `test_questions`, `test_attempts`) mà không phải sửa các bảng hiện có; bảng `vocab_items`, `error_logs` và `ai_usage_logs` dùng lại được ngay.
