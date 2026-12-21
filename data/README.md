# Định dạng dữ liệu ngữ pháp

Thư mục `data/` là nguồn dữ liệu gốc của website **Shinkanzen N2 Bunpou** (26 bài · 141 mẫu ngữ pháp · 423 ví dụ).

## Cấu trúc thư mục

```text
data/
├── README.md          # Tài liệu định dạng này
├── roadmap.md         # Bảng lộ trình 26 bài (3 phần)
└── units/
    ├── bai-01.md
    ├── ...
    └── bai-26.md      # Mỗi bài một file markdown
```

## Định dạng file bài (`data/units/bai-XX.md`)

Mỗi file bắt đầu bằng frontmatter, tiếp theo là một tiêu đề `##`, rồi đến từng mẫu ngữ pháp với tiêu đề `###`. File dùng UTF-8 (không BOM), không có khoảng trắng thừa cuối dòng.

### Frontmatter

```markdown
---
unit: "01"
nameVi: "Khi / Ngay sau khi"
nameJa: "～とき・～直後に"
part: "I"
---
```

- `unit`: số bài hai chữ số (`"01"` … `"26"`).
- `nameVi`: tên bài tiếng Việt.
- `nameJa`: tên bài tiếng Nhật (giữ nguyên dấu ngoặc full-width như `（進行中）`).
- `part`: phần của sách — `"I"` (bài 1–10), `"II"` (bài 11–21), `"III"` (bài 22–26).

### Tiêu đề bài

```markdown
## Danh Sách Ngữ Pháp Chi Tiết — Bài 01 (Unit 01): Khi / Ngay sau khi (`～とき・～直後に`)
```

Cú pháp: `## Danh Sách Ngữ Pháp Chi Tiết — Bài XX (Unit XX): <nameVi> (`<nameJa>`)`

### Tiêu đề mẫu ngữ pháp

```markdown
### 1. `～際（に）` — 硬い言い方
### 3. `～たとたん（に）`
```

- Số thứ tự mẫu, dấu chấm, mẫu ngữ pháp trong dấu backtick.
- Nếu mẫu có nhãn (`硬い言い方`, `話し言葉`, `書き言葉`…), nối bằng ` — ` sau mẫu; nhiều nhãn nối với nhau bằng `・`. Không có nhãn thì bỏ phần sau mẫu.

### Các trường của một mẫu

```markdown
* **Số thứ tự:** 1
* **Mẫu ngữ pháp:** ～際（に）
* **Nhãn:** 硬い言い方
* **Ý nghĩa tiếng Nhật:** ～とき
* **Nghĩa tiếng Việt:** Khi ~ / Nhân dịp ~
* **Cách nối:** 名 + の / 動辞書形・た形 + 際（に）
* **Lưu ý sử dụng:** Cách nói trang trọng của 「～とき」. ...
* **Ví dụ:**
  * ① この整理券は、商品受け取りの際、必要です。
    → Phiếu số thứ tự này cần thiết khi nhận hàng.
  * ② ...
    → ...
  * ③ ...
    → ...
```

- `Số thứ tự`: số thứ tự mẫu trong bài (bắt đầu từ 1, liên tục).
- `Mẫu ngữ pháp`: mẫu ngữ pháp (không có backtick).
- `Nhãn`: nhãn văn phong; dùng `—` nếu không có nhãn.
- `Ý nghĩa tiếng Nhật`: giải thích ngắn bằng tiếng Nhật.
- `Nghĩa tiếng Việt`: nghĩa tiếng Việt.
- `Cách nối`: công thức nối (接続).
- `Lưu ý sử dụng`: lưu ý cách dùng.
- `Ví dụ:`: danh sách ví dụ; mỗi ví dụ gồm dòng `  * <số vòng ①②③> <câu Nhật>` và dòng `    → <bản dịch tiếng Việt>`. Nội dung câu giữ nguyên, không thêm dấu ngoặc kép hay định dạng khác.

## Định dạng `data/roadmap.md`

Gồm tiêu đề tổng quan, 3 phần (`## Phần I — …`, `## Phần II — …`, `## Phần III — …`), mỗi phần có một bảng:

```markdown
| Bài học | Tên bài trong sách | Phạm vi mẫu | Số mẫu |
| :--- | :--- | :--- | :--- |
| **Bài 01** | ～とき・～直後に (Khi / Ngay sau khi) | `1` – `5` | 5 |
```

- Tên bài trong bảng theo dạng `<nameJa> (<nameVi>)`.
- Phạm vi mẫu là số thứ tự mẫu đầu (`1`) đến mẫu cuối trong bài, trong dấu backtick.
- Số mẫu là tổng số mẫu của bài.

## Xuất và kiểm tra dữ liệu

Sau khi sửa dữ liệu, chạy:

```bash
cd mockup && npm run export:data && npm run validate:data
```

- `export:data` sinh `mockup/static/data/unitXX.json`, `mockup/static/data/search-index.json` và `mockup/src/lib/data/catalog.generated.ts`.
- `validate:data` kiểm tra frontmatter, roadmap, số thứ tự, số mẫu và các trường bắt buộc.
