#!/usr/bin/env python3
"""Sinh các file font tiếng Nhật đã subset (woff2) cho website.

Font gốc của @fontsource/noto-*-jp là cả bộ glyph tiếng Nhật (~1,1–1,6 MB mỗi
file). Website chỉ dùng một tập chữ Hán/kana cố định, nên script này cắt font
xuống đúng các ký tự có trong dữ liệu + giao diện.

Cách dùng (chỉ cần khi dữ liệu/giao diện thay đổi ký tự mới):
    cd mockup
    python scripts/subset-fonts.py

Yêu cầu: fontTools + brotli (pip install fonttools brotli).
Font kết quả được commit vào src/lib/assets/fonts/ — CI không chạy script này.
"""
from __future__ import annotations

import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent  # mockup/
REPO = ROOT.parent
SRC = ROOT / "src"
DATA_DIR = REPO / "data"
FONT_PKG = ROOT / "node_modules" / "@fontsource"
OUT = SRC / "lib" / "assets" / "fonts"

FONTS = [
    ("noto-sans-jp", "noto-sans-jp-japanese-400-normal.woff2", "noto-sans-jp-400.woff2"),
    ("noto-sans-jp", "noto-sans-jp-japanese-700-normal.woff2", "noto-sans-jp-700.woff2"),
    ("noto-serif-jp", "noto-serif-jp-japanese-700-normal.woff2", "noto-serif-jp-700.woff2"),
]

# Dải ký tự luôn giữ lại để giao diện/bản dịch mới không bị thiếu glyph.
RANGES = [
    (0x0020, 0x007E),  # ASCII
    (0x00A5, 0x00A5),  # ¥
    (0x2010, 0x2027),  # gạch nối, trích dẫn, dấu ba chấm
    (0x2460, 0x2473),  # ① – ⑳
    (0x3000, 0x30FF),  # dấu câu CJK, hiragana, katakana
    (0xFF01, 0xFF5E),  # ký tự full-width
]

SKIP_SUFFIX = {".woff2", ".woff", ".png", ".jpg", ".svg", ".ico"}


def collect_chars() -> str:
    chars: set[str] = set()

    # Nguồn dữ liệu gốc: data/units/bai-XX.md + data/roadmap.md (và README nếu có).
    for md in sorted(DATA_DIR.rglob("*.md")):
        try:
            chars.update(md.read_text(encoding="utf-8"))
        except UnicodeDecodeError:
            continue

    for path in SRC.rglob("*"):
        if not path.is_file() or path.suffix.lower() in SKIP_SUFFIX:
            continue
        try:
            chars.update(path.read_text(encoding="utf-8"))
        except UnicodeDecodeError:
            continue

    for start, end in RANGES:
        chars.update(chr(cp) for cp in range(start, end + 1))

    return "".join(sorted(chars))


def find_subset_cmd() -> list[str]:
    exe = shutil.which("pyftsubset")
    if exe:
        return [exe]
    return [sys.executable, "-m", "fontTools.subset"]


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    OUT.mkdir(parents=True, exist_ok=True)
    text = collect_chars()
    print(f"Bộ ký tự: {len(text)} ký tự")

    cmd = find_subset_cmd()

    with tempfile.TemporaryDirectory() as tmp:
        text_file = Path(tmp) / "chars.txt"
        text_file.write_text(text, encoding="utf-8")

        for pkg, src_name, out_name in FONTS:
            src = FONT_PKG / pkg / "files" / src_name
            if not src.exists():
                print(f"✗ Thiếu font nguồn: {src}\n  Hãy chạy `npm ci` trong mockup/ trước.", file=sys.stderr)
                return 1
            dst = OUT / out_name
            subprocess.run(
                [
                    *cmd,
                    str(src),
                    f"--text-file={text_file}",
                    "--flavor=woff2",
                    "--no-hinting",
                    "--desubroutinize",
                    "--layout-features=kern,liga,vert",
                    f"--output-file={dst}",
                ],
                check=True,
            )
            print(f"  {out_name}: {src.stat().st_size / 1024:.0f} KB → {dst.stat().st_size / 1024:.0f} KB")

    print(f"Đã ghi font subset vào {OUT}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
