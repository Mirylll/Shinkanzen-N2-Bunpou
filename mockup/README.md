# Shinkanzen N2 Bunpou — giao diện SvelteKit

Website học ngữ pháp **Shinkanzen Master Bunpou N2** (新完全マスター文法 N2, giao diện tiếng Việt), xây bằng SvelteKit static và deploy lên GitHub Pages.

**3 phần · 26 bài · 141 mẫu ngữ pháp · 423 ví dụ**, mỗi bài một route riêng:

| Bài | Nội dung | Số mẫu | Route |
| :--- | :--- | ---: | :--- |
| **Phần I (bài 1–10)** | | **50** | |
| 01 | ～とき・～直後に (Khi / Ngay sau khi) | 5 | `/` |
| 02 | ～している（進行中）(Đang diễn ra / Biến đổi) | 6 | `/bai/02/` |
| 03 | ～後で (Sau khi) | 5 | `/bai/03/` |
| 04 | 範囲の始まりと終わり・その間 (Phạm vi đầu - cuối & Khoảng giữa) | 6 | `/bai/04/` |
| 05 | ～だけ (Giới hạn / Chỉ riêng) | 4 | `/bai/05/` |
| 06 | ～だけではなく・それに加えて (Không chỉ ~ mà còn ~) | 5 | `/bai/06/` |
| 07 | ～について・～を相手にして (Về ~ / Hướng tới đối tượng ~) | 5 | `/bai/07/` |
| 08 | ～を基準にして (Lấy ~ làm cơ sở / tiêu chuẩn) | 5 | `/bai/08/` |
| 09 | ～に関連して・～に対応して (Liên quan & Tương ứng với sự biến đổi) | 5 | `/bai/09/` |
| 10 | ～や～など (Liệt kê ví dụ) | 4 | `/bai/10/` |
| **Phần II (bài 11–21)** | | **61** | |
| 11 | ～に関係なく・無視して (Bất kể / Phớt lờ) | 5 | `/bai/11/` |
| 12 | 強く否定する・強く否定しない (Phủ định mạnh & Phủ định một phần) | 5 | `/bai/12/` |
| 13 | ～（話題）は (Đưa ra chủ đề / Định nghĩa / Nhấn mạnh) | 5 | `/bai/13/` |
| 14 | ～けれど (Nghịch tiếp / Mặc dù ~ nhưng ~) | 6 | `/bai/14/` |
| 15 | もしそうなら・たとえそうでも (Giả định & Nhượng bộ) | 6 | `/bai/15/` |
| 16 | ～だから（理由）－１ (Nguyên nhân / Lý do - Phần 1) | 5 | `/bai/16/` |
| 17 | ～だから（理由）－２ (Nguyên nhân / Lý do - Phần 2) | 5 | `/bai/17/` |
| 18 | ～できない・困難だ・～できる (Khó khăn / Không thể / Có thể) | 6 | `/bai/18/` |
| 19 | ～を見て評価すると・～の立場で評価すると (Đánh giá theo tiêu chuẩn / lập trường) | 6 | `/bai/19/` |
| 20 | 結果はどうなったか (Kết quả diễn biến ra sao) | 6 | `/bai/20/` |
| 21 | 強く言う・軽く言う (Nhấn mạnh mức độ cao / thấp) | 6 | `/bai/21/` |
| **Phần III (bài 22–26)** | | **30** | |
| 22 | ～だろうと思う (Suy đoán / Phán đoán chủ quan) | 6 | `/bai/22/` |
| 23 | 感想を言う・主張する (Nêu cảm tưởng / Khẳng định chủ trương) | 7 | `/bai/23/` |
| 24 | 提案する・意志を表す (Đề xuất / Bày tỏ ý chí) | 6 | `/bai/24/` |
| 25 | 強くそう感じる・思いが強いられる (Cảm xúc mãnh liệt / Bắt buộc phải làm) | 5 | `/bai/25/` |
| 26 | 願う・感動する (Mong ước / Cảm động) | 6 | `/bai/26/` |

## Stack

- **SvelteKit 2 + Svelte 5 (runes) + TypeScript**
- **Tailwind CSS 4** (`@tailwindcss/vite`) + design token CSS tự định nghĩa
- **Bits UI** cho dialog tìm kiếm (focus trap, scroll lock)
- **MiniSearch** — tìm kiếm tiếng Việt không dấu, mẫu ngữ pháp, nghĩa, cách nối, lưu ý, ví dụ trên toàn bộ 141 mẫu
- **@lucide/svelte** — icon
- **Fontsource**: Be Vietnam Pro (UI), Lora (tiêu đề), Noto Serif JP (kanji), Noto Sans JP (kana / ví dụ) — font JP đã subset theo đúng ký tự có trong dữ liệu
- **@sveltejs/adapter-static** — prerender toàn bộ route thành HTML tĩnh (kèm nội dung bài, SEO, sitemap)

## Chạy local

```bash
cd mockup
npm install
npm run dev
```

Mở `http://localhost:5173`.

Build và xem thử bản static:

```bash
npm run build
npm run preview
```

Build đúng base path của GitHub Pages:

```powershell
$env:BASE_PATH='/Shinkanzen-N2-Bunpou'; npm run build
```

(bash: `BASE_PATH=/Shinkanzen-N2-Bunpou npm run build`). Không đặt `BASE_PATH` thì site chạy ở gốc `/`, phù hợp khi preview local.

## Dữ liệu: mỗi bài một file markdown

Nguồn gốc nằm ở `../data/units/bai-01.md` … `bai-26.md` (định dạng: `../data/README.md`, lộ trình: `../data/roadmap.md`). Lúc build, `+page.server.ts` đọc `static/data/unitXX.json` để **prerender nội dung bài vào HTML** (tốt cho SEO và lần tải đầu); phía trình duyệt vẫn tải `unitXX.json` khi cần (điều hướng client, lịch ôn, bookmark), với skeleton/error fallback nếu lỗi mạng.

Script `scripts/export-unit.mjs` quét `data/units/*.md` và sinh:

- `static/data/unitXX.json` — nội dung một bài, web gọi khi mở `/bai/XX/`
- `static/data/search-index.json` — chỉ mục MiniSearch 141 mẫu, chỉ tải khi mở dialog tìm kiếm
- `src/lib/data/catalog.generated.ts` — metadata nhỏ: lộ trình 26 bài, bài đã có, tổng số mẫu, `DATA_VERSION` chống cache

`scripts/validate-data.mjs` kiểm tra dữ liệu xuất: đủ số mẫu theo lộ trình, số thứ tự liên tục, mỗi mẫu có mẫu ngữ pháp / nghĩa / cách nối / lưu ý / ví dụ và các trường bắt buộc.

Chạy lại sau khi sửa markdown:

```bash
npm run export:data          # xuất tất cả bài đang có
node scripts/export-unit.mjs 05   # chỉ xuất Bài 05
npm run validate:data        # kiểm tra dữ liệu + search index
```

### Subset font tiếng Nhật

Font gốc `@fontsource/noto-*-jp` chứa cả bộ glyph tiếng Nhật. Website dùng bản subset nằm trong `src/lib/assets/fonts/` (chỉ gồm các ký tự có trong dữ liệu và giao diện), khai báo bằng `@font-face` trong `src/app.css`.

Khi thêm mẫu ngữ pháp/giao diện có **ký tự tiếng Nhật mới**, chạy lại:

```bash
pip install fonttools brotli   # chỉ cần một lần
npm run subset:fonts
```

Font subset được commit vào repo nên CI/GitHub Actions không cần Python.

## Cấu trúc chính

```text
mockup/
├─ scripts/
│  ├─ export-unit.mjs             # markdown → static/data + catalog
│  ├─ validate-data.mjs           # kiểm tra dữ liệu xuất
│  └─ subset-fonts.py             # sinh font JP subset theo ký tự dữ liệu
├─ static/
│  ├─ data/
│  │  ├─ unit01.json … unit26.json   # dữ liệu từng bài (sinh tự động)
│  │  └─ search-index.json           # chỉ mục tìm kiếm (sinh tự động)
│  ├─ icons/                         # icon PWA 192/512/maskable/apple-touch/favicon
│  ├─ og/og-cover.png                # ảnh chia sẻ Open Graph / Twitter 1200×630
│  ├─ manifest.webmanifest           # manifest PWA
│  └─ sw.js                          # service worker (cache vỏ + dữ liệu + trang)
├─ src/
│  ├─ app.css                     # design tokens, light/dark, component layer
│  ├─ app.html                    # theme/scale khởi tạo trước khi paint
│  ├─ lib/
│  │  ├─ assets/fonts/            # Noto Sans/Serif JP đã subset (woff2)
│  │  ├─ components/
│  │  │  ├─ AppHeader.svelte      # header, search, theme toggle
│  │  │  ├─ SidebarNav.svelte     # lộ trình 26 bài, nhóm 3 phần
│  │  │  ├─ Seo.svelte            # title, description, canonical, OG/Twitter, JSON-LD
│  │  │  ├─ SpeakButton.svelte    # nút đọc tiếng Nhật (Web Speech API)
│  │  │  ├─ UnitPage.svelte       # dữ liệu bài + SEO + skeleton/error fallback
│  │  │  ├─ UnitHero.svelte       # hero theo từng bài
│  │  │  ├─ UnitView.svelte       # thân trang dùng chung cho mọi bài
│  │  │  ├─ GrammarCard.svelte    # thẻ mẫu ngữ pháp + TTS + ví dụ
│  │  │  ├─ StudyControls.svelte  # trạng thái học, bookmark, lịch ôn
│  │  │  ├─ QuizPage.svelte       # luyện tập 20 câu + kết quả + xem lại
│  │  │  ├─ ProgressPage.svelte   # tiến độ, lịch ôn, lịch sử quiz, xuất/nhập
│  │  │  └─ SearchDialog.svelte   # tìm kiếm toàn cục + điều hướng cross-unit
│  │  ├─ data/
│  │  │  ├─ load.ts               # loadUnit() fetch static/data/unitXX.json
│  │  │  ├─ catalog.generated.ts  # metadata nhỏ + DATA_VERSION
│  │  │  └─ meta.ts               # thông tin bộ sách / phần
│  │  ├─ server/unit-data.ts      # đọc unitXX.json lúc build để prerender
│  │  ├─ seo.ts                   # URL chuẩn, schema.org WebSite/WebPage/Quiz/Breadcrumb
│  │  ├─ speech.svelte.ts         # trạng thái đọc tiếng Nhật (chỉ phía trình duyệt)
│  │  ├─ study.ts, study.svelte.ts # tiến độ, bookmark, lịch ôn, lịch sử quiz (localStorage)
│  │  ├─ state.svelte.ts          # theme, cỡ chữ, drawer, search, pending target
│  │  ├─ nav.ts                   # unitHref() tôn trọng base path
│  │  └─ types.ts, utils.ts
│  └─ routes/
│     ├─ +layout.svelte           # shell, sidebar/drawer, skip link, SW, thông báo route
│     ├─ +layout.ts               # prerender + trailingSlash
│     ├─ +page.svelte / +page.server.ts # Bài 01 tại /
│     ├─ bai/[unit]/              # Bài 02–26, prerender từ AVAILABLE_UNITS
│     ├─ bai/[unit]/luyen-tap/    # luyện tập 20 câu cho từng bài
│     ├─ tien-do/                 # tiến độ học
│     ├─ sitemap.xml/+server.ts   # sitemap prerender
│     └─ robots.txt/+server.ts    # robots + trỏ sitemap
└─ vite.config.ts
```

## Tính năng

- **Đa bài**: `/` là Bài 01, các bài còn lại ở `/bai/02/` … `/bai/26/`; sidebar/drawer hiển thị cả 26 bài, nhóm theo 3 phần của sách.
- **Nội dung prerender + SEO**: HTML tĩnh của mỗi bài đã chứa đủ mẫu ngữ pháp và ví dụ; mỗi trang có title/description/canonical/OG/Twitter riêng, JSON-LD schema.org (`WebSite`, `WebPage`/`LearningResource`/`Quiz`, `BreadcrumbList`), ảnh chia sẻ 1200×630; có `sitemap.xml` và `robots.txt`.
- **PWA & ngoại tuyến**: `manifest.webmanifest`, bộ icon (192/512/maskable/apple-touch/favicon) và service worker cache vỏ ứng dụng, trang đã mở, dữ liệu bài học và asset tĩnh; vẫn tải mạng trước cho trang/dữ liệu để cập nhật nội dung mới.
- **Đọc tiếng Nhật (TTS)**: nút đọc từng mẫu ngữ pháp và từng ví dụ bằng Web Speech API (giọng `ja-JP`), có trạng thái đang đọc/dừng; ẩn nút nếu trình duyệt không hỗ trợ.
- **Tìm kiếm toàn cục**: MiniSearch trên 141 mẫu; chỉ tải `search-index.json` khi mở dialog; chuẩn hóa tiếng Việt không dấu; tìm theo mẫu, nghĩa, cách nối, lưu ý và ví dụ.
- **Thẻ ngữ pháp rõ ràng**: mỗi mẫu một thẻ `GrammarCard` gồm mẫu ngữ pháp, nghĩa, hộp **Cách nối**, hộp **Lưu ý**, ví dụ đánh số ①②③ kèm bản dịch.
- **Học & luyện tập**: đánh dấu Đã nắm/Đang học/Học lại, bookmark, lịch ôn nhẹ 1·3·7·14 ngày, luyện đề 20 câu và lịch sử quiz theo bài, xuất/nhập JSON — lưu cục bộ trong trình duyệt.
- **Đọc dễ**: tăng/giảm cỡ chữ, sáng/tối, lưu lựa chọn trong trình duyệt.
- **Tiếp cận**: skip link, drawer có focus trap/ARIA và trả focus, thông báo chuyển trang cho trình đọc màn hình, thông báo kết quả quiz, tôn trọng `prefers-reduced-motion`.
- **Deep-link**: `#pattern-N` mở đúng mẫu ngữ pháp khi tải trang.
- **Responsive** 320px → desktop, drawer mobile.
- **Phong cách “sổ tay ngữ pháp”**: tông xanh lá Shinkanzen, nền giấy nhẹ, thẻ mẫu đánh số kiểu sổ tay, serif tiếng Nhật cho mẫu và ví dụ.

## Deploy

Workflow ở `../.github/workflows/deploy.yml`:

1. checkout + Node 22
2. `npm ci` trong `mockup/`
3. `npm run export:data` (đồng bộ JSON từ markdown)
4. `npm run validate:data`
5. `npm run build` với `BASE_PATH=/Shinkanzen-N2-Bunpou`
6. upload `mockup/build` và deploy bằng `actions/deploy-pages`

Cần đặt **Settings → Pages → Source = GitHub Actions** trong repo. Sau đó push `main` là site tự cập nhật.

## Kiểm tra nhanh

- `npm run build` prerender đủ `/`, `/bai/02/` … `/bai/26/`, `/bai/XX/luyen-tap/`, `/tien-do/`, `404.html`, `sitemap.xml`, `robots.txt`; HTML bài học chứa sẵn nội dung mẫu và JSON-LD.
- `npm run validate:data` xác nhận 26 bài / 141 mẫu / 423 ví dụ và đủ các trường bắt buộc.
- Build với `BASE_PATH=/Shinkanzen-N2-Bunpou` cho asset và link tương đối đúng dưới base path; canonical/OG/sitemap luôn dùng URL production `https://mirylll.github.io/Shinkanzen-N2-Bunpou/…`.
