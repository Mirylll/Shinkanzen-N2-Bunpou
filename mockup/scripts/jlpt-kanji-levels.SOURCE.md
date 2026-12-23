# JLPT kanji level map — source attribution

`jlpt-kanji-levels.json` is a compact, vendored extract of the `jlpt_new` field from:

- **Repository:** https://github.com/davidluzgouveia/kanji-data (`kanji.json`, MIT License, Copyright (c) 2019 David Gouveia)
- **Underlying data:** KANJIDIC (Electronic Dictionary Research and Development Group) with updated JLPT levels

Format: `{ "5": "kanji...", "4": "...", "3": "...", "2": "...", "1": "..." }`, where each value is a string of kanji assigned to that JLPT level. Kanji not present in this file are treated as N3+ (annotated) at build time.

The map is committed so `npm run export:data` runs fully offline and performs no network requests. Unmapped/unknown kanji are intentionally treated as N3+ (safer to annotate).
