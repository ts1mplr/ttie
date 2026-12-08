# 04. Kiến trúc hệ thống & Lựa chọn công nghệ (Bước 5)

> Mục tiêu: Code **sạch, tách lớp chuẩn** để cả bạn và AI dễ đọc/sửa sau này; **chi phí vận hành ~0đ** (tận dụng free tier + BYOK); chạy mượt trên cả **điện thoại và máy tính**.

---

## 1. Kiến trúc tổng thể

```mermaid
flowchart LR
    U["Trình duyệt / Điện thoại (PWA Responsive)"] -->|"HTTPS + Cookie/JWT"| WEB["Web App & API Server"]
    WEB -->|"Lưu dữ liệu & tra cứu"| DB[("PostgreSQL (Supabase / Neon)")]
    WEB <-->|"Cấp Presigned URL"| OBJ[("Object Storage (R2 / Supabase Storage)")]
    U -.->|"Upload/Tải trực tiếp audio, ảnh, PDF"| OBJ
    WEB -->|"Giải mã key của user -> gọi AI"| GEM["Gemini API (Interactions API)"]
```

**Nguyên tắc tách lớp (Layered Architecture):**
1. **UI / Presentation:** Trang & component hiển thị, không gọi trực tiếp DB hay Gemini API.
2. **API / Route Handlers:** Nhận request, kiểm tra đăng nhập & validate input bằng Schema.
3. **Domain Services:** Logic nghiệp vụ (`WritingService`, `SpeakingService`, `DocumentService`, `CalibrationService`).
4. **AI Gateway & Prompt Registry:** Quản lý việc giải mã API key cá nhân (BYOK), retry `503` / fallback model, đếm token, và đọc các file prompt tách riêng theo phiên bản (`prompts/writing_v1.md`).
5. **Repositories / ORM:** Đọc/ghi PostgreSQL và tạo Presigned URL với Object Storage.

---

## 2. Lựa chọn Stack công nghệ

### Phương án A (Đã chốt): Full-stack TypeScript với Next.js

- **Repository GitHub:** https://github.com/ts1mplr/ttie.git
- **Thư mục repo local:** `d:\TranTuan\HUST_IT2\Ielts\Web\ttie\`
| Thành phần | Công nghệ đề xuất | Lý do chọn |
|---|---|---|
| **Frontend + Backend** | **Next.js (App Router) + TypeScript** | Chung 1 ngôn ngữ & 1 repo, có sẵn Server Actions / Route Handlers bảo mật API key, tối ưu SEO & tốc độ tải trên điện thoại |
| **Giao diện (UI)** | **Tailwind CSS + shadcn/ui** | Đẹp, hiện đại, chuẩn responsive cho cả mobile & desktop, dễ tùy biến |
| **Validation & Schema** | **Zod** | Dùng chung 1 schema cho cả Form frontend, API và Structured Output của Gemini |
| **Database + ORM** | **PostgreSQL + Prisma ORM** | Kiểu dữ liệu chặt chẽ, dễ xem/sửa schema, migration tự động |
| **Đăng nhập (Auth)** | **Supabase Auth** (hoặc Auth.js) | Hỗ trợ Email + Google login, tắt đăng ký công khai, kiểm tra mã mời ở backend |
| **Lưu file (PDF/Audio/Ảnh)** | **Supabase Storage** hoặc **Cloudflare R2** | Upload/tải file qua Presigned URL để không nghẽn server web |
| **AI SDK** | **`@google/genai`** (>= 3.5.0) | SDK chính thức của Google hỗ trợ Interactions API + Structured Output |
| **Deploy** | **Vercel (Hobby)** + **Supabase/Neon (Free)** | Đưa lên mạng tự động mỗi khi push GitHub, có HTTPS sẵn (bắt buộc để điện thoại cho phép ghi âm mic) |

### Phương án B (Thay thế nếu bạn thích viết backend bằng Python): Next.js FE + FastAPI BE
| | Phương án A (Next.js Full-stack) | Phương án B (Next.js + FastAPI Python) |
|---|---|---|
| **Số lượng repo / chỗ deploy** | **1 repo, 1 chỗ deploy** (Vercel) | 2 phần riêng (Vercel cho FE + Render/Railway cho BE) |
| **Xử lý PDF/DOCX & AI** | Dùng thư viện JS (`pdf-parse`, `mammoth`) hoặc gọi thẳng Gemini đọc PDF | Rất mạnh về xử lý PDF/DOCX (`pypdf`, `python-docx`), tái sử dụng thẳng prototype Python hiện tại |
| **Cold start trên Free Tier** | Nhanh (serverless) | Render free hay ngủ sau 15 phút không dùng (~30–50s đánh thức) |
| **Độ dễ bảo trì** | 1 ngôn ngữ TypeScript từ đầu tới cuối | Cần nắm cả TypeScript và Python |

> Ghi chú: Với Phương án A, bản thân **Gemini API đọc trực tiếp file PDF/ảnh/audio** rất tốt, nên điểm yếu xử lý tài liệu ở Node.js gần như được giải quyết; chỉ cần thêm `mammoth` cho file `.docx`.

---

## 3. Cấu trúc thư mục chuẩn (ví dụ cho Phương án A)

```text
ielts-web/
├── prisma/
│   ├── schema.prisma              # Định nghĩa toàn bộ bảng (từ 03_mo_hinh_du_lieu.md)
│   └── migrations/
├── prompts/                       # Tách riêng prompt & rubric để chỉnh không cần đụng code logic
│   ├── rubrics/
│   │   ├── writing_task1_2023.md
│   │   ├── writing_task2_2023.md
│   │   └── speaking_2023.md
│   ├── writing_grade_v1.md
│   └── speaking_grade_v1.md
├── src/
│   ├── app/                       # Các màn hình (S01 - S23) & API routes (/api/*)
│   │   ├── (auth)/login/
│   │   ├── (app)/dashboard/
│   │   ├── (app)/writing/
│   │   ├── (app)/speaking/
│   │   ├── (app)/documents/
│   │   └── api/
│   ├── components/                # UI dùng chung (AudioRecorder, BandChart, ErrorHighlighter...)
│   ├── lib/
│   │   ├── auth/                  # Kiểm tra session, role, invite code
│   │   ├── crypto/                # Mã hóa/giải mã AES-256-GCM cho BYOK
│   │   ├── storage/               # Tạo Presigned URL (R2 / Supabase)
│   │   └── ai/
│   │       ├── gemini-client.ts   # Wrapper @google/genai, retry 503, fallback model
│   │       └── schemas.ts         # Zod schema JSON cho Writing/Speaking/Document
│   └── services/                  # Business logic thuần túy
│       ├── writing.service.ts
│       ├── speaking.service.ts
│       ├── document.service.ts
│       └── calibration.service.ts
└── tests/                         # Unit test tính điểm, làm tròn band, mã hóa key
```

---

## 4. Các quyết định kỹ thuật quan trọng

### 4.1. Bảo mật BYOK & Truy cập kín
- **Truy cập kín:** Không có trang đăng ký công khai. Chỉ vào được khi có `invite_code` hợp lệ do Admin tạo (hoặc tài khoản Admin mặc định qua email whitelist trong `.env`).
- **Bảo vệ Gemini API key:**
  - Người dùng nhập key tại **S02** / **S23** → backend gọi thử 1 request nhẹ (`gemini-3.5-flash-lite`) để xác thực → mã hóa bằng **AES-256-GCM** (với `ENCRYPTION_MASTER_KEY` lưu ở biến môi trường server) → lưu vào `user_api_keys`.
  - Khi gọi AI: giải mã key **trong RAM** cho đúng request đó rồi bỏ, tuyệt đối không lưu plain-text, không ghi log, không gửi key về frontend.
- **Độ ổn định khi gọi Gemini:**
  - Bọc hàm gọi AI bằng cơ chế **retry 503 + fallback model** (`preferred_model` → `gemini-3.5-flash-lite` → `gemini-4-carbon`) như đã kiểm chứng ở Bước 3.
  - Timeout serverless trên Vercel Hobby là 10–60s: với chấm Writing (~5–10s) chạy trực tiếp ổn; với tác vụ lâu hơn (thi thử Speaking 3 Part hoặc tách sách PDF lớn), tách thành các bước nhỏ hoặc dùng **background job / queue nhẹ** (ví dụ Supabase Edge / QStash / Inngest free tier) để không bị ngắt kết nối.

### 4.2. Ghi âm Speaking chạy mượt trên cả Điện thoại & Máy tính
- Trình duyệt dùng **Web `MediaRecorder` API**:
  - **Chrome / Edge / Android:** ưu tiên ghi `audio/webm;codecs=opus` (nhẹ, rõ).
  - **iPhone / iPad (iOS Safari):** Safari không hỗ trợ `webm` ở một số phiên bản → tự động phát hiện qua `MediaRecorder.isTypeSupported(...)` và fallback sang **`audio/mp4`**.
- **Luồng upload:** Trình duyệt xin Presigned URL từ backend → upload thẳng file audio lên Object Storage (tránh giới hạn dung lượng 4.5MB body của Vercel) → báo backend chấm điểm bằng Gemini multimodal audio.
- **Bắt buộc HTTPS:** Deploy lên Vercel có sẵn HTTPS nên micro trên điện thoại sẽ xin quyền ghi âm bình thường.

---

## 5. Dự toán chi phí vận hành

| Thành phần | Dịch vụ đề xuất | Chi phí dự kiến |
|---|---|---|
| Hosting Web + API | Vercel (Hobby Free) | **0đ / tháng** |
| Database + Auth | Supabase (Free Tier: 500MB DB, 1GB Storage) hoặc Neon | **0đ / tháng** |
| Lưu file lớn (Audio/PDF) | Cloudflare R2 (Free 10GB/tháng) hoặc Supabase Storage | **0đ / tháng** |
| Token AI chấm bài | **BYOK** — mỗi người tự dùng Gemini API key (Free Tier hoặc tự trả nếu nâng cấp) | **0đ cho chủ web** khi chia sẻ |

> Khi nhóm dùng khoảng vài người (1–10 người), toàn bộ hạ tầng trên chạy thoải mái trong gói miễn phí. Nếu sau này dữ liệu hoặc lượng truy cập tăng vượt mức miễn phí, nâng cấp hạ tầng mà không cần sửa kiến trúc code.
