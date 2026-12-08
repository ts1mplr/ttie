# TTIE — Web học IELTS Academic (Writing & Speaking AI)

Web luyện **IELTS Academic Writing & Speaking** cá nhân và chia sẻ theo nhóm kín, sử dụng **Gemini API theo mô hình BYOK** (mỗi thành viên tự nhập API key riêng để dùng hạn mức/token của chính mình).

- **Repository:** https://github.com/ts1mplr/ttie.git
- **Stack đã chốt (Phương án A):** Next.js (App Router + TypeScript) · Tailwind CSS + shadcn/ui · Zod · PostgreSQL + Prisma · Supabase Auth & Storage / Cloudflare R2 · `@google/genai` · Deploy Vercel

## Tài liệu thiết kế (`docs/`)

1. [01_luong_nguoi_dung_va_man_hinh.md](docs/01_luong_nguoi_dung_va_man_hinh.md) — Luồng sử dụng, 22 màn hình (S01–S23), chế độ Luyện tập / Thi thử.
2. [02_thiet_ke_ai_writing.md](docs/02_thiet_ke_ai_writing.md) — Model Gemini, cấu trúc prompt, JSON schema, quy trình hiệu chỉnh và bảo mật BYOK.
3. [03_mo_hinh_du_lieu.md](docs/03_mo_hinh_du_lieu.md) — Thiết kế 15 bảng PostgreSQL & quy tắc cách ly dữ liệu.
4. [04_kien_truc_va_cong_nghe.md](docs/04_kien_truc_va_cong_nghe.md) — Kiến trúc hệ thống, cấu trúc thư mục, ghi âm đa thiết bị, dự toán chi phí.
5. [05_thiet_ke_api.md](docs/05_thiet_ke_api.md) — Danh sách API Route Handlers (`/api/*`) cho Next.js App Router.
6. `docs/rubrics/` — Thang điểm công khai chính thức từ `ielts.org` (Updated May 2023).
7. `docs/ai_prototype/` — Script Python chấm thử Writing Task 2 và kết quả chạy thử nghiệm.
