# TTIE — Web học IELTS Academic (Writing & Speaking AI)

TTIE là ứng dụng web luyện **IELTS Academic Writing & Speaking** cho cá nhân và nhóm kín (đăng ký qua mã mời), sử dụng **Google Gemini API theo mô hình BYOK** (Bring Your Own Key — mỗi người dùng tự nhập API key riêng để dùng hạn mức và token của mình).

- **Repository:** https://github.com/ts1mplr/ttie.git

---

## Tính năng chính

### 1. Tài khoản, BYOK & Chống lỗi 429
- **Đăng nhập / Đăng ký bằng mã mời (`InviteCode`)**: phân quyền `admin` / `member`, xác thực bằng session cookie JWT HS256 (Web Crypto).
- **Onboarding 4 bước & Hồ sơ mục tiêu**: khai báo band hiện tại, band mục tiêu từng tiêu chí, ngày thi dự kiến.
- **Bảo mật API Key chính**: Gemini API key chính được mã hóa AES-256-GCM trước khi lưu vào PostgreSQL.
- **Danh sách nhiều API Key dự phòng (`localStorage`)**: trong **Cài đặt (`/settings`)**, người dùng có thể nhập tối đa 10 Gemini API key (mỗi dòng 1 key, lưu ở trình duyệt). Khi gọi chấm điểm bị lỗi `429 (RESOURCE_EXHAUSTED)`, backend tự xoay sang key tiếp theo trong danh sách và tự fallback qua chuỗi model (`gemini-4-hydrogen` → `gemini-3.5-flash-lite` → `gemini-3.1-flash-lite` → `gemini-4-carbon`) qua Gemini Interactions API `v1beta`.

### 2. IELTS Writing (Task 1 Academic & Task 2)
- **Ngân hàng đề & thêm đề riêng**: tạo đề cá nhân hoặc dùng đề chia sẻ; hỗ trợ 2 chế độ **Luyện tập (`practice`)** (có nút AI gợi ý dàn ý + từ vựng) và **Thi thử (`exam`)**.
- **Chấm bài theo IELTS Band Descriptors (May 2023)**: trả về điểm 4 tiêu chí (`TA`/`TR`, `CC`, `LR`, `GRA`), nhận xét chi tiết bằng tiếng Việt, bắt lỗi trực tiếp trên đoạn trích (`inline_errors`), viết lại 4–7 câu yếu (`sentence_rewrites`), gợi ý từ vựng và lưu lịch sử nhiều lần làm.
- **Trình soạn thảo giống thi máy**:
  - **Auto-save kép**: tự lưu nháp vào `localStorage` mỗi **3 giây** theo từng đề (tự khôi phục khi F5, tự xóa nháp khi nộp bài thành công) và đồng bộ nháp lên PostgreSQL mỗi **15 giây**.
  - **Tắt gợi ý chính tả**: tắt `spellCheck`, `autoCorrect`, `autoComplete`, `autoCapitalize`.
  - **Đồng hồ đếm ngược**: mặc định **20 phút** cho Task 1 và **40 phút** cho Task 2, có nút **Bật/Tắt đếm ngược**, **Tạm dừng/Tiếp tục** và **Đặt lại**.

### 3. IELTS Speaking (Part 1, 2, 3 & Thi thử 3 Part)
- **Ghi âm trực tiếp (`MediaRecorder`)**: hỗ trợ thu âm và nghe lại ngay trên desktop/mobile cho từng câu lẻ hoặc luồng thi thử đầy đủ 3 Part.
- **Chấm điểm trực tiếp từ file audio (`Prompt v2`)**:
  - Ghi lại transcript nguyên văn lời nói (giữ nguyên `"uh/um"`, từ lặp, tự sửa, lỗi ngữ pháp).
  - **Tách bạch nguồn đánh giá & chấm độc lập 4 tiêu chí**: `Lexical Resource` và `Grammatical Range & Accuracy` chấm chủ yếu dựa trên nội dung transcript; `Fluency & Coherence` và `Pronunciation` chấm trực tiếp từ file audio (tốc độ, ngập ngừng, ngắt nghỉ, nuốt âm cuối, trọng âm, ngữ điệu). Không chấm cào bằng 4 tiêu chí.
  - Bắt buộc trích dẫn trực tiếp cụm từ/lỗi cụ thể trong **Điểm mạnh** và **Cần khắc phục** của từng tiêu chí, kèm danh sách lỗi phát âm (`pronunciation_issues`) và câu trả lời gợi ý văn phong nói tự nhiên.
- **Đọc câu hỏi bằng giọng nói (TTS)**: tích hợp `Web Speech API` để đọc to câu hỏi (và gợi ý cue card Part 2), ưu tiên giọng `en-GB` / `en-US`.
- **Chế độ chuẩn bị Part 2**: đồng hồ đếm ngược **1 phút** chuẩn bị đặt cạnh ô **Ghi chú nhanh (Take notes)**; khi hết 1 phút sẽ phát âm báo và tự chuyển trạng thái sang ghi âm **2 phút**.

### 4. Chuẩn hóa tính điểm Overall
- AI chỉ chấm 4 điểm thành phần (số nguyên `0–9`) cho cả Writing và Speaking.
- Điểm **Overall** được tính trực tiếp ở backend qua `calculateOverallBand` (`Math.round(((c1 + c2 + c3 + c4) / 4) * 2) / 2`), làm tròn đến `0.5` gần nhất (ví dụ `6.25 -> 6.5`, `6.75 -> 7.0`).

### 5. Tài liệu, Sổ tay, Calibration & Dashboard
- **Thư viện tài liệu (`/documents`)**: upload `PDF`, `DOCX`, `TXT`, ảnh để AI tóm tắt tiếng Việt, rút từ vựng và tách đề Writing/Speaking vào ngân hàng đề.
- **Sổ tay từ vựng & thống kê lỗi (`/notebook`)**: lưu từ vựng từ bài chấm/tài liệu và tổng hợp nhóm lỗi hay mắc.
- **Hiệu chỉnh thang chấm (`/calibration`)**: dành cho Admin chạy thử prompt Writing trên bộ bài mẫu chuẩn để kiểm tra độ lệch band.
- **Dashboard (`/dashboard`)**: biểu đồ tiến độ band, khoảng cách tới mục tiêu từng tiêu chí, top lỗi hay gặp và thống kê token 30 ngày.

---

## Tech Stack

- **Framework & Ngôn ngữ:** Next.js `^15.3.0` (App Router, Turbopack), React `^19.0.0`, TypeScript `^5.8.0`
- **Giao diện:** Tailwind CSS `^3.4.17`, `lucide-react` `^0.503.0`
- **Database & ORM:** PostgreSQL + Prisma `^6.5.0` (16 model trong `prisma/schema.prisma`)
- **AI SDK:** `@google/genai` (Interactions API `v1beta`)
- **Validation & Xử lý dữ liệu:** Zod `^3.24.0`, `bcryptjs`, Web Crypto (HS256 JWT & AES-256-GCM), `mammoth` `^1.13.1` (đọc file `.docx`)
- **Testing:** Vitest `^3.1.0`

---

## Hướng dẫn cài đặt & chạy Local

### 1. Yêu cầu môi trường
- **Node.js:** `>= 20.x` (khuyến nghị `20 LTS` hoặc `22 LTS`) và `npm`
- **PostgreSQL:** database trên Neon / Supabase hoặc PostgreSQL local

### 2. Cài đặt dependencies
```bash
git clone https://github.com/ts1mplr/ttie.git
cd ttie
npm install
```

### 3. Khai báo biến môi trường
Tạo file `.env.local` (hoặc `.env` — khuyến nghị dùng `.env` nếu chạy trực tiếp các lệnh `prisma db push` / `tsx prisma/seed.ts` vì Prisma CLI đọc `.env` mặc định, còn Next.js đọc cả `.env` lẫn `.env.local`) dựa trên `.env.example`:

```env
# Chuỗi kết nối PostgreSQL (Neon / Supabase / Local)
DATABASE_URL="postgresql://user:password@host:5432/ttie?sslmode=require"

# Secret ký session JWT HS256 (khuyến nghị >= 32 bytes hex)
AUTH_SECRET="replace-with-64-hex-char-secret"

# Master key mã hóa AES-256-GCM cho Gemini API Key (BẮT BUỘC đúng 64 ký tự hex = 32 bytes)
ENCRYPTION_MASTER_KEY="replace-with-64-hex-char-master-key"

# Tài khoản Admin mặc định và mã mời tạo bởi prisma/seed.ts (tùy chọn)
ADMIN_EMAIL="admin@ttie.local"
ADMIN_NAME="Admin"
ADMIN_PASSWORD="ChangeMe123!"
```

Bảng chi tiết các biến môi trường đang sử dụng trong code:

| Biến | Bắt buộc | Dùng ở đâu | Ghi chú |
| --- | --- | --- | --- |
| `DATABASE_URL` | Có | `prisma/schema.prisma` | URL kết nối PostgreSQL |
| `AUTH_SECRET` | Có | `src/lib/auth/jwt.ts` | Khóa bí mật ký/xác thực session token HS256 |
| `ENCRYPTION_MASTER_KEY` | Có | `src/lib/crypto/api-key.ts` | Đúng 64 ký tự hex (`32 bytes`) để mã hóa BYOK API key |
| `ADMIN_EMAIL` | Tùy chọn | `prisma/seed.ts` | Email Admin khởi tạo (mặc định `admin@ttie.local`) |
| `ADMIN_NAME` | Tùy chọn | `prisma/seed.ts` | Tên hiển thị Admin (mặc định `Admin`) |
| `ADMIN_PASSWORD` | Tùy chọn | `prisma/seed.ts` | Mật khẩu Admin seed ban đầu (mặc định `ChangeMe123!`) |

Lệnh tạo nhanh `AUTH_SECRET` và `ENCRYPTION_MASTER_KEY` ngẫu nhiên bằng Node:
```bash
node -e "console.log('AUTH_SECRET=' + require('crypto').randomBytes(32).toString('hex')); console.log('ENCRYPTION_MASTER_KEY=' + require('crypto').randomBytes(32).toString('hex'))"
```

### 4. Khởi tạo Database & Seed dữ liệu mẫu
```bash
npm run db:generate
npm run db:push
npm run db:seed
```
> Sau khi chạy `db:seed`, hệ thống tạo tài khoản Admin (theo `ADMIN_EMAIL` / `ADMIN_PASSWORD`), mã mời mặc định `TTIE-WELCOME` và bộ đề Writing/Speaking mẫu.

### 5. Chạy server phát triển & chạy test
```bash
# Chạy Next.js dev server (mặc định http://localhost:3000)
npm run dev

# Kiểm tra TypeScript
npx tsc --noEmit

# Chạy bộ unit test (Vitest)
npm test
```

*(Ghi chú cho Windows PowerShell 5.1: ngăn cách lệnh bằng `;` thay vì `&&`, ví dụ: `cd "d:\TranTuan\HUST_IT2\Ielts\Web\ttie"; npm run dev`.)*

---

## Hướng dẫn Deploy lên Vercel

1. **Đẩy code lên GitHub** (`https://github.com/ts1mplr/ttie.git`):
   ```bash
   git push origin main
   ```
2. **Import Project trên Vercel**:
   - Chọn repository `ts1mplr/ttie`, Framework Preset: **Next.js**.
   - **Build Command:** giữ mặc định `npm run build` (đã được cấu hình trong `package.json` là `prisma generate && next build`).
   - **Install Command:** mặc định `npm install`.
3. **Cấu hình Environment Variables trên Vercel** (Project Settings → Environment Variables):
   - `DATABASE_URL`: connection string tới PostgreSQL production (khuyến nghị Neon/Supabase có SSL).
   - `AUTH_SECRET`: chuỗi hex bí mật cho production (khác môi trường local).
   - `ENCRYPTION_MASTER_KEY`: chuỗi **đúng 64 ký tự hex** cho production (không đổi key này sau khi người dùng đã lưu API key vào DB, nếu đổi sẽ không giải mã được key cũ).
   - *(Tùy chọn)* `ADMIN_EMAIL`, `ADMIN_NAME`, `ADMIN_PASSWORD` nếu muốn chạy seed từ local trỏ vào DB production.
4. **Push schema & seed vào DB production** (chạy 1 lần trước khi sử dụng):
   ```bash
   npm run db:push
   npm run db:seed
   ```
5. **Lưu ý về lưu trữ file (Audio & Tài liệu):**
   - Bản hiện tại đang lưu file ghi âm Speaking (`uploads/speaking/`) và file tài liệu (`uploads/documents/`) trên ổ đĩa local bằng `fs`.
   - Khi chạy trên môi trường serverless như Vercel, hệ thống tệp local không lưu bền vững qua nhiều request/deployment. Để lưu giữ lâu dài file audio và tài liệu trên production, cần nối `src/lib/storage/audio-storage.ts` và `src/lib/storage/document-storage.ts` sang object storage ngoài (ví dụ **Supabase Storage** hoặc **Cloudflare R2**).

---

## Tài liệu thiết kế (`docs/`)

1. [01_luong_nguoi_dung_va_man_hinh.md](docs/01_luong_nguoi_dung_va_man_hinh.md) — Luồng sử dụng, 22 màn hình (S01–S23), chế độ Luyện tập / Thi thử.
2. [02_thiet_ke_ai_writing.md](docs/02_thiet_ke_ai_writing.md) — Model Gemini, cấu trúc prompt, JSON schema, quy trình hiệu chỉnh và bảo mật BYOK.
3. [03_mo_hinh_du_lieu.md](docs/03_mo_hinh_du_lieu.md) — Thiết kế 15 bảng PostgreSQL & quy tắc cách ly dữ liệu.
4. [04_kien_truc_va_cong_nghe.md](docs/04_kien_truc_va_cong_nghe.md) — Kiến trúc hệ thống, cấu trúc thư mục, ghi âm đa thiết bị, dự toán chi phí.
5. [05_thiet_ke_api.md](docs/05_thiet_ke_api.md) — Danh sách API Route Handlers (`/api/*`) cho Next.js App Router.
6. `docs/rubrics/` — Thang điểm công khai chính thức từ `ielts.org` (Updated May 2023).
7. `docs/ai_prototype/` — Script Python chấm thử Writing Task 2 và kết quả chạy thử nghiệm.
