# 01. Luồng người dùng & Danh sách màn hình

> Phạm vi: Writing + Speaking + Tài liệu + Dashboard.
> Truy cập kín theo lời mời (chủ web + bạn bè được mời), **mỗi người tự nhập Gemini API key riêng (BYOK)** để dùng token của chính mình.
> Điện thoại: thanh điều hướng ở dưới. Máy tính: sidebar bên trái.

---

## 1. Sơ đồ điều hướng tổng

```mermaid
flowchart TD
    LOGIN["S01 Đăng nhập"] --> FIRST{"Lần đầu?"}
    FIRST -->|"Có"| ONB["S02 Hồ sơ năng lực"]
    FIRST -->|"Không"| DASH["S03 Dashboard"]
    ONB --> DASH

    DASH --> WL["S04 Danh sách đề Writing"]
    DASH --> SL["S11 Danh sách đề Speaking"]
    DASH --> DL["S16 Thư viện tài liệu"]
    DASH --> VOC["S20 Sổ từ vựng"]
    DASH --> ERR["S21 Sổ lỗi sai"]
    DASH --> SET["S23 Cài đặt"]

    SET --> ONB
    SET --> CAL["S22 Bộ hiệu chỉnh"]
```

**Thanh điều hướng trên điện thoại:** Trang chủ · Writing · Speaking · Tài liệu · Thêm (gồm Từ vựng, Lỗi sai, Cài đặt).

---

## 2. Các luồng chính

### Luồng A: Lần đầu sử dụng
```mermaid
flowchart LR
    A["Đăng nhập (bằng tài khoản được mời)"] --> B["Bước 1: Band hiện tại (Overall, Writing, Speaking)"]
    B --> C["Bước 2: Điểm từng tiêu chí (không biết thì bỏ qua)"]
    C --> D["Bước 3: Band mục tiêu (Overall + từng tiêu chí) + ngày thi"]
    D --> K["Bước 4: Nhập Gemini API Key cá nhân (tùy chọn, kiểm tra kết nối)"]
    K --> E["Dashboard"]
```

> Nếu người dùng bỏ qua Bước 4 hoặc chưa nhập API key, vẫn vào xem đề/tài liệu được; khi bấm các tính năng AI (chấm bài, tóm tắt tài liệu...), web hiện nhắc chuyển sang **S23 Cài đặt** để gắn API key.

### Luồng B: Luyện Writing (luồng quan trọng nhất)
```mermaid
flowchart TD
    A["S04 Danh sách đề"] -->|"chọn đề có sẵn"| C
    A -->|"thêm đề mới"| B["S05 Thêm đề (nhập chữ / ảnh biểu đồ)"]
    B --> C["Chọn chế độ: Luyện tập / Thi thử"]
    C --> D["S07 Màn viết"]
    D -->|"Luyện tập: xem gợi ý dàn ý, từ vựng"| D
    D -->|"Nộp bài / hết giờ (Thi thử)"| E["S08 Đang chấm"]
    E --> F["S09 Kết quả"]
    F -->|"Viết lại đề này"| D
    F -->|"Lưu từ/lỗi"| G["Sổ từ vựng / Sổ lỗi sai"]
    F --> H["S10 Lịch sử & so sánh"]
```

### Luồng C: Luyện Speaking
```mermaid
flowchart TD
    A["S11 Danh sách đề Speaking"] --> B{"Chế độ"}
    B -->|"Luyện tập"| C["S12 Luyện 1 câu: Ghi âm → Nghe lại → Nộp"]
    B -->|"Thi thử"| D["S13 Thi thử: Part 1 → Part 2 (1' chuẩn bị, 2' nói) → Part 3"]
    C --> E["S08 Đang chấm"]
    D --> E
    E --> F["S14 Kết quả Speaking"]
    F -->|"Nói lại"| C
    F --> G["Sổ từ vựng / Sổ lỗi sai"]
```

### Luồng D: Tài liệu
```mermaid
flowchart LR
    A["S16 Thư viện"] --> B["S17 Upload PDF/DOCX + gắn nhãn"]
    B --> C["AI xử lý (chạy nền)"]
    C --> D["S18 Chi tiết: Tóm tắt + Từ vựng"]
    D -->|"Lưu từ"| E["Sổ từ vựng"]
    B -->|"Nếu là sách đề + bài mẫu"| F["S19 Duyệt đề được tách ra"]
    F -->|"Xác nhận"| G["Ngân hàng đề Writing/Speaking"]
```

### Luồng E: Hiệu chỉnh AI (dùng khi sửa prompt)
```mermaid
flowchart LR
    A["S22 Bộ hiệu chỉnh"] --> B["Thêm bài đã chấm (đề, bài, band thật)"]
    A --> C["Chạy kiểm tra với phiên bản prompt X"]
    C --> D["Bảng: band thật và band AI, độ lệch TB theo tiêu chí"]
```

---

## 3. Danh sách màn hình

| ID | Màn hình | Nội dung chính | Giai đoạn |
|---|---|---|---|
| S01 | Đăng nhập | Email + mật khẩu (hoặc Google), chỉ vào được bằng tài khoản/mã mời (không đăng ký tự do) | 1 |
| S02 | Hồ sơ năng lực | Wizard 4 bước (band hiện tại, tiêu chí, mục tiêu, nhập Gemini API key cá nhân), sửa lại được trong Cài đặt | 1 |
| S03 | Dashboard | Thẻ band hiện tại / mục tiêu / AI chấm gần nhất; biểu đồ theo tiêu chí; bài gần đây; top lỗi | 5 (bản đơn giản ở 1) |
| S04 | Danh sách đề Writing | Lọc: Task 1/2, dạng đề, chủ đề, nguồn, đã làm/chưa làm; nút "Thêm đề", "Đề ngẫu nhiên" | 2 |
| S05 | Thêm/Sửa đề Writing | Loại task, đề bài, ảnh biểu đồ (Task 1), chủ đề, bài mẫu (tùy chọn) | 2 |
| S07 | Màn viết | Đề (thu gọn được), ô soạn thảo, đếm từ, đồng hồ (Thi thử), gợi ý (Luyện tập), tự lưu nháp | 2 |
| S08 | Đang chấm | Trạng thái tiến trình; có thể rời đi, chấm xong sẽ báo | 2 |
| S09 | Kết quả Writing | Xem mục 4 | 2 |
| S10 | Lịch sử Writing | Danh sách bài đã làm; so sánh các lần làm cùng một đề | 2 |
| S11 | Danh sách đề Speaking | Lọc theo Part, chủ đề, quý | 3 |
| S12 | Luyện 1 câu Speaking | Câu hỏi, nút ghi âm, sóng âm, nghe lại, nộp | 3 |
| S13 | Thi thử Speaking | Chạy tuần tự các câu hỏi, đồng hồ Part 2, ghi âm từng câu | 3 |
| S14 | Kết quả Speaking | Transcript, band 4 tiêu chí, từ phát âm chưa chuẩn, gợi ý nói lại theo câu | 3 |
| S15 | Lịch sử Speaking | Danh sách bài + nghe lại audio | 3 |
| S16 | Thư viện tài liệu | Danh sách tài liệu, lọc theo nhãn, trạng thái xử lý | 4 |
| S17 | Upload tài liệu | Kéo thả file, chọn nhãn, tick "Đây là sách đề/bài mẫu" | 4 |
| S18 | Chi tiết tài liệu | Tab Tóm tắt · Từ vựng · File gốc | 4 |
| S19 | Duyệt đề tách ra | Danh sách đề + bài mẫu AI tách ra, sửa/bỏ/xác nhận | 4 |
| S20 | Sổ từ vựng | Từ, nghĩa, ví dụ, nguồn; tìm kiếm | 4 |
| S21 | Sổ lỗi sai | Nhóm lỗi theo loại, số lần lặp lại, ví dụ từ bài làm | 4 |
| S22 | Bộ hiệu chỉnh | Danh sách bài chuẩn, chạy kiểm tra, bảng độ lệch | 2 |
| S23 | Cài đặt | Hồ sơ năng lực, **API Key cá nhân (BYOK)** (nhập/đổi/xóa key, hiển thị dạng ẩn `AIza...xxxx`, nút "Kiểm tra kết nối"), model AI, phiên bản prompt, thống kê token/chi phí cá nhân; mục Admin mời bạn bè (nếu là chủ web) | 1 |

---

## 4. Phác thảo các màn hình chính

### S07: Màn viết (máy tính)
```
┌──────────────────────────────────────────────────────────────────┐
│ ← Quay lại      Task 2 · Thi thử              ⏱ 38:12   [Nộp bài] │
├───────────────────────────┬──────────────────────────────────────┤
│ ĐỀ BÀI                    │                                      │
│ Some people think that... │   (ô soạn thảo bài viết)             │
│ To what extent do you     │                                      │
│ agree or disagree?        │                                      │
│                           │                                      │
│ [Luyện tập: Gợi ý dàn ý ▾]│                                      │
│ [Luyện tập: Từ vựng gợi ý]│                                      │
├───────────────────────────┴──────────────────────────────────────┤
│ 187 / 250 từ (tối thiểu)                    Đã lưu nháp 10:42    │
└──────────────────────────────────────────────────────────────────┘
```
Trên điện thoại: đề bài thu gọn thành một dải ở trên, bấm vào để mở ra.

### S09: Kết quả Writing
```
┌──────────────────────────────────────────────────────────────────┐
│ Task 2 · Thi thử · 08/12/2026                 [Viết lại] [Lưu]   │
├──────────────────────────────────────────────────────────────────┤
│  OVERALL 6.0     TR 6   CC 6   LR 6   GRA 5                       │
│  Mục tiêu:       TR 7   CC 7   LR 7   GRA 7   (GRA cách xa nhất) │
├──────────────────────────────────────────────────────────────────┤
│ [Nhận xét] [Bài có đánh dấu] [Sửa theo câu] [Bài mẫu]            │
├──────────────────────────────────────────────────────────────────┤
│ Tab "Nhận xét" (tiếng Việt):                                      │
│  • Tóm tắt chung                                                  │
│  • Từng tiêu chí: lý do cho điểm, điểm mạnh, điểm yếu            │
│  • 2–3 việc ưu tiên cho bài sau                                   │
│                                                                  │
│ Tab "Bài có đánh dấu":                                            │
│  ...people is ~~more stronger~~ → stronger ... (bấm để xem giải thích) │
│  Màu: Ngữ pháp · Từ vựng · Chính tả · Mạch lạc                    │
│                                                                  │
│ Tab "Sửa theo câu":                                               │
│  ❶ Gốc:   "Nowadays, technology is develop very fast."            │
│     Sửa:  "Technology has been developing at an unprecedented     │
│            pace in recent years."                                 │
│     Vì:   Sai thì động từ; dùng cụm từ học thuật hơn. (GRA, LR)   │
│                                                                  │
│ Tab "Bài mẫu": chỉ hiện nếu đề có bài mẫu (từ sách đã import)     │
└──────────────────────────────────────────────────────────────────┘
```

### S12: Luyện 1 câu Speaking (điện thoại)
```
┌─────────────────────────┐
│ ← Part 1 · Hometown     │
│                         │
│ "Do you like the place  │
│  where you live?"       │
│                         │
│      ∿∿∿∿∿∿∿∿∿          │
│        00:24            │
│                         │
│   [ ● Ghi âm / ■ Dừng ] │
│   [▶ Nghe lại] [Nộp]    │
└─────────────────────────┘
```

---

## 5. Hai chế độ chấm

| | Luyện tập | Thi thử |
|---|---|---|
| Thời gian | Không giới hạn | Writing: 20' / 40'. Speaking: theo Part |
| Hỗ trợ khi làm | Có (dàn ý, từ vựng) | Không |
| Cách chấm | Theo descriptors, giọng văn khích lệ, chữa nhiều | Theo descriptors, **chặt như giám khảo**, nghi ngờ thì chọn band thấp hơn |
| Kết quả | Đầy đủ | Đầy đủ |
