#!/usr/bin/env node
/**
 * Xuất dữ liệu từ các file `data/units/bai-XX.md` sang file tĩnh cho SvelteKit:
 *   - mockup/static/data/unitXX.json     (web fetch khi mở bài)
 *   - mockup/static/data/search-index.json (web fetch lazy khi mở tìm kiếm)
 *   - mockup/src/lib/data/catalog.generated.ts (metadata nhỏ: lộ trình, phần, bài đã có, version)
 *
 * Cách dùng:
 *   node scripts/export-unit.mjs          # xuất tất cả các bài có dữ liệu
 *   node scripts/export-unit.mjs 05       # chỉ ghi lại unit05.json (catalog/search vẫn tính đủ bài)
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import kuromoji from 'kuromoji';

const here = dirname(fileURLToPath(import.meta.url));
const appRoot = resolve(here, '..');
const repoRoot = resolve(appRoot, '..');
const unitsDir = resolve(repoRoot, 'data', 'units');
const roadmapPath = resolve(repoRoot, 'data', 'roadmap.md');
const staticDataDir = resolve(appRoot, 'static', 'data');
const libDataDir = resolve(appRoot, 'src', 'lib', 'data');
const jlptMapPath = resolve(here, 'jlpt-kanji-levels.json');
const onlyArg = process.argv[2] ? String(process.argv[2]).padStart(2, '0') : null;

// ---------------------------------------------------------------------------
// Furigana build-time (ví dụ only) dùng kuromoji + bảng cấp kanji JLPT vendored
// ---------------------------------------------------------------------------
const require = createRequire(import.meta.url);
const KANJI_CHAR_RE = /\p{Script=Han}/u;
const HIRAGANA_RE = /^[\u3041-\u309f\u30fc]+$/;

const JLPT_LEVELS = new Map();
{
  const rawLevels = JSON.parse(readFileSync(jlptMapPath, 'utf8'));
  for (const [level, chars] of Object.entries(rawLevels)) {
    const lv = Number(level);
    for (const ch of Array.from(chars)) JLPT_LEVELS.set(ch, lv);
  }
}

function katakanaToHiragana(s) {
  let out = '';
  for (const ch of s) {
    const code = ch.codePointAt(0);
    out += code >= 0x30a1 && code <= 0x30f6 ? String.fromCodePoint(code - 0x60) : ch;
  }
  return out;
}

function splitSurfaceChunks(surface) {
  const chunks = [];
  let cur = '';
  let curKanji = null;
  for (const ch of Array.from(surface)) {
    const isKanji = KANJI_CHAR_RE.test(ch);
    if (cur && isKanji === curKanji) {
      cur += ch;
    } else {
      if (cur) chunks.push({ text: cur, kanji: curKanji });
      cur = ch;
      curKanji = isKanji;
    }
  }
  if (cur) chunks.push({ text: cur, kanji: curKanji });
  return chunks;
}

/**
 * Căn chỉnh cách đọc (hiragana) của cả token vào từng cụm kanji / kana.
 * Kanji tiêu thụ >= 1 kana; kana/punctuation phải khớp nguyên văn.
 */
function alignTokenReading(surface, reading) {
  const chunks = splitSurfaceChunks(surface);
  const chunkChars = chunks.map((c) => Array.from(c.text));
  const rChars = Array.from(reading);
  const memo = new Map();

  function solve(ci, ri) {
    const key = `${ci}:${ri}`;
    if (memo.has(key)) return memo.get(key);
    if (ci === chunks.length) {
      const res = ri === rChars.length ? [] : null;
      memo.set(key, res);
      return res;
    }
    const chunk = chunks[ci];
    const chars = chunkChars[ci];
    if (!chunk.kanji) {
      if (ri + chars.length > rChars.length) {
        memo.set(key, null);
        return null;
      }
      for (let k = 0; k < chars.length; k++) {
        if (rChars[ri + k] !== chars[k]) {
          memo.set(key, null);
          return null;
        }
      }
      const rest = solve(ci + 1, ri + chars.length);
      const res = rest ? [{ ...chunk, reading: null }, ...rest] : null;
      memo.set(key, res);
      return res;
    }
    for (let len = 1; ri + len <= rChars.length; len++) {
      const rest = solve(ci + 1, ri + len);
      if (rest) {
        const res = [
          { ...chunk, reading: rChars.slice(ri, ri + len).join('') },
          ...rest,
        ];
        memo.set(key, res);
        return res;
      }
    }
    memo.set(key, null);
    return null;
  }

  return solve(0, 0);
}

function kanjiRunNeedsReading(text) {
  let prevLevel = 3; // 々 đứng đầu => coi như chưa rõ cấp (N3+)
  let needs = false;
  for (const ch of Array.from(text)) {
    let level;
    if (ch === '々') {
      level = prevLevel;
    } else {
      level = JLPT_LEVELS.get(ch) ?? 3; // kanji ngoài bảng => coi như N3+
      prevLevel = level;
    }
    if (level <= 3) needs = true;
  }
  return needs;
}

function pushSegment(segments, seg) {
  const last = segments[segments.length - 1];
  if (!seg.reading && last && !last.reading) {
    last.text += seg.text;
  } else {
    segments.push(seg);
  }
}

function buildFuriganaizer(tokenizer) {
  const fallbacks = [];

  function furiganaize(sentence) {
    const tokens = tokenizer.tokenize(sentence);
    if (!tokens || tokens.map((t) => t.surface_form).join('') !== sentence) {
      fallbacks.push({ sentence, token: null, reason: 'tokenizer mismatch' });
      return [{ text: sentence }];
    }

    const pieces = [];
    const pushPlainChunks = (surface) => {
      for (const c of splitSurfaceChunks(surface)) {
        pieces.push({ text: c.text, kanji: c.kanji, reading: null });
      }
    };

    for (const token of tokens) {
      const surface = token.surface_form;
      if (!surface) continue;
      const hasKanji = Array.from(surface).some((ch) => KANJI_CHAR_RE.test(ch));
      if (!hasKanji) {
        pieces.push({ text: surface, kanji: false, reading: null });
        continue;
      }
      const rawReading = token.reading;
      if (!rawReading || rawReading === '*') {
        fallbacks.push({ sentence, token: surface, reason: 'no reading' });
        pushPlainChunks(surface);
        continue;
      }
      const reading = katakanaToHiragana(rawReading);
      const aligned = alignTokenReading(surface, reading);
      if (
        !aligned ||
        aligned.some((c) => c.kanji && (!c.reading || !HIRAGANA_RE.test(c.reading)))
      ) {
        fallbacks.push({ sentence, token: surface, reason: 'alignment failed' });
        pushPlainChunks(surface);
        continue;
      }
      for (const c of aligned) {
        pieces.push({ text: c.text, kanji: c.kanji, reading: c.reading ?? null });
      }
    }

    // Gộp các mảnh liền kề: cụm kanji liên tục (kể cả qua token) thành 1 run.
    const merged = [];
    for (const piece of pieces) {
      const last = merged[merged.length - 1];
      if (piece.kanji) {
        if (last && last.kanji) {
          last.text += piece.text;
          last.reading =
            last.reading && piece.reading ? last.reading + piece.reading : null;
        } else {
          merged.push({ text: piece.text, kanji: true, reading: piece.reading });
        }
      } else if (last && !last.kanji) {
        last.text += piece.text;
      } else {
        merged.push({ text: piece.text, kanji: false, reading: null });
      }
    }

    const segments = [];
    for (const m of merged) {
      if (m.kanji && kanjiRunNeedsReading(m.text) && m.reading && HIRAGANA_RE.test(m.reading)) {
        pushSegment(segments, { text: m.text, reading: m.reading });
      } else {
        pushSegment(segments, { text: m.text });
      }
    }
    if (segments.map((s) => s.text).join('') !== sentence) {
      fallbacks.push({ sentence, token: null, reason: 'reconstruction mismatch' });
      return [{ text: sentence }];
    }
    return segments;
  }

  return { furiganaize, fallbacks };
}

function buildTokenizer() {
  return new Promise((resolveTokenizer, rejectTokenizer) => {
    const dicPath = resolve(dirname(require.resolve('kuromoji/package.json')), 'dict');
    kuromoji.builder({ dicPath }).build((err, tokenizer) => {
      if (err) rejectTokenizer(err);
      else resolveTokenizer(tokenizer);
    });
  });
}

function stripTicks(s) {
  return String(s).replace(/`/g, '').trim();
}

function stripQuotes(s) {
  const v = String(s).trim();
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
    return v.slice(1, -1);
  }
  return v;
}

function parseFrontmatter(raw) {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return { meta: {}, body: raw };
  const meta = {};
  for (const line of m[1].split(/\r?\n/)) {
    const mm = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (mm) meta[mm[1]] = stripQuotes(mm[2]);
  }
  return { meta, body: raw.slice(m[0].length) };
}

function cleanTag(value) {
  const v = String(value ?? '').trim();
  if (!v || /^[—–-]$/.test(v)) return '';
  return v;
}

function parseMarkdown(md) {
  const lines = md.split(/\r?\n/);
  const units = [];
  const roadmap = [];
  const parts = [];

  let unit = null;
  let pattern = null;
  let inExamples = false;
  let currentExample = null;

  const flushExample = () => {
    if (currentExample && pattern) {
      pattern.examples.push(currentExample);
    }
    currentExample = null;
  };
  const flushPattern = () => {
    flushExample();
    if (pattern && unit) unit.patterns.push(pattern);
    pattern = null;
    inExamples = false;
  };

  for (const raw of lines) {
    const line = raw.replace(/\s+$/, '');
    if (!line.trim()) continue;

    if (/^##\s+/.test(line) && !/^###/.test(line)) {
      flushPattern();
      const pm = line.match(/^##\s+Phần\s+([IVX]+)\s*[—–-]\s+(.+?)\s*\(([^()]*)\)\s*$/);
      if (pm) {
        const titleJa = pm[2].trim();
        const titleVi = pm[3].trim();
        parts.push({
          id: pm[1].trim(),
          titleJa,
          titleVi,
          label: `${titleJa} (${titleVi})`,
        });
        unit = null;
        continue;
      }
      const um = line.match(
        /^##\s+Danh Sách Ngữ Pháp Chi Tiết\s*[—–-]\s*Bài\s+(\d+)\b(?:\s*\(Unit\s+\d+\))?\s*:\s*(.+)$/
      );
      if (um) {
        const no = um[1].padStart(2, '0');
        const rest = um[2].trim();
        const nm = rest.match(/^(.+?)\s*\(`([^`]+)`\)\s*$/);
        unit = {
          no,
          nameVi: nm ? nm[1].trim() : stripTicks(rest),
          nameJa: nm ? nm[2].trim() : '',
          part: '',
          patterns: [],
        };
        units.push(unit);
      } else {
        unit = null;
      }
      continue;
    }

    const rm = line.match(
      /^\|\s*\*\*Bài\s+(\d+)\*\*\s*\|\s*(.+?)\s*\|\s*`(\d+)`\s*[—–-]\s*`(\d+)`\s*\|\s*(\d+)\s*\|$/
    );
    if (rm) {
      const rawName = stripTicks(rm[2]);
      const nm = rawName.match(/^(.+?)\s*\(([^()]*)\)\s*$/);
      const nameJa = nm ? nm[1].trim() : rawName;
      const nameVi = nm ? nm[2].trim() : rawName;
      const currentPart = parts.length > 0 ? parts[parts.length - 1].id : '';
      roadmap.push({
        no: rm[1].padStart(2, '0'),
        name: nm ? `${nameVi} (${nameJa})` : rawName,
        nameVi,
        nameJa: nm ? nameJa : '',
        part: currentPart,
        start: rm[3],
        end: rm[4],
        count: Number(rm[5]),
      });
      continue;
    }

    const wm = line.match(/^###\s+(\d+)\.\s+`([^`]+)`(?:\s*[—–-]\s*(.+))?\s*$/);
    if (wm) {
      flushPattern();
      if (!unit) continue;
      pattern = {
        no: wm[1],
        pattern: wm[2].trim(),
        tag: cleanTag(wm[3]),
        meaningJa: '',
        meaningVi: '',
        connection: '',
        note: '',
        examples: [],
      };
      inExamples = false;
      currentExample = null;
      continue;
    }

    if (!pattern) continue;

    const field = line.match(/^\*\s+\*\*(.+?):\*\*\s*(.*)$/);
    if (field) {
      const label = field[1].trim();
      const value = field[2].trim();
      if (label === 'Số thứ tự') pattern.no = value || pattern.no;
      else if (label === 'Mẫu ngữ pháp') pattern.pattern = value || pattern.pattern;
      else if (label === 'Nhãn') pattern.tag = cleanTag(value);
      else if (label === 'Ý nghĩa tiếng Nhật') pattern.meaningJa = value;
      else if (label === 'Nghĩa tiếng Việt') pattern.meaningVi = value;
      else if (label === 'Cách nối') pattern.connection = value;
      else if (label === 'Lưu ý sử dụng') pattern.note = value;
      else if (label === 'Ví dụ') {
        inExamples = true;
        flushExample();
      }
      continue;
    }

    if (inExamples) {
      const jm = line.match(/^\s{2,}\*\s+(?:[\u2460-\u2473]\s*)?(.+)$/);
      if (jm) {
        flushExample();
        currentExample = { ja: jm[1].trim(), vi: '' };
        continue;
      }
      const vm = line.match(/^\s*→\s*(.+)$/);
      if (vm && currentExample) {
        currentExample.vi = vm[1].trim();
        continue;
      }
    }
  }
  flushPattern();

  return { units: units.filter((u) => u.patterns.length > 0), roadmap, parts };
}

function buildSearchDocs(units) {
  const docs = [];
  for (const unit of units) {
    for (const p of unit.patterns) {
      docs.push({
        id: `${unit.no}-${p.no}`,
        unitNo: unit.no,
        no: p.no,
        pattern: p.pattern,
        tag: p.tag,
        meaningJa: p.meaningJa,
        meaningVi: p.meaningVi,
        connection: p.connection,
        searchVi: [p.meaningVi, p.tag, p.note, ...p.examples.map((e) => e.vi)].join(' '),
        searchJa: [
          p.pattern,
          p.meaningJa,
          p.connection,
          p.note,
          ...p.examples.map((e) => e.ja),
        ].join(' '),
      });
    }
  }
  return docs;
}

// 1. Đọc tất cả file bài trong data/units
const unitFiles = readdirSync(unitsDir)
  .filter((f) => /^bai-\d+\.md$/i.test(f))
  .sort();

if (unitFiles.length === 0) {
  console.error(`Không tìm thấy file bài nào trong ${unitsDir}`);
  process.exit(1);
}

const units = [];
const seen = new Set();
for (const file of unitFiles) {
  const filePath = resolve(unitsDir, file);
  const { meta, body } = parseFrontmatter(readFileSync(filePath, 'utf8'));
  const parsed = parseMarkdown(body);
  if (parsed.units.length !== 1) {
    console.error(
      `${file}: cần đúng 1 tiêu đề "## Danh Sách Ngữ Pháp Chi Tiết — Bài XX...", tìm thấy ${parsed.units.length}`
    );
    process.exit(1);
  }
  const unit = parsed.units[0];
  if (meta.unit) {
    const frontNo = String(meta.unit).padStart(2, '0');
    if (frontNo !== unit.no) {
      console.error(`${file}: frontmatter unit="${meta.unit}" không khớp tiêu đề Bài ${unit.no}`);
      process.exit(1);
    }
  }
  if (meta.nameVi) unit.nameVi = meta.nameVi;
  if (meta.nameJa) unit.nameJa = meta.nameJa;
  if (meta.part) unit.part = String(meta.part).trim();
  if (unit.patterns.length === 0) {
    console.error(`${file}: không parse được mẫu ngữ pháp nào`);
    process.exit(1);
  }
  if (seen.has(unit.no)) {
    console.error(`Trùng Bài ${unit.no} (${file})`);
    process.exit(1);
  }
  seen.add(unit.no);
  units.push(unit);
  console.log(`Đọc ${file}: Bài ${unit.no} — ${unit.nameVi} (${unit.patterns.length} mẫu)`);
}

// 2. Roadmap + gộp metadata mới nhất từ frontmatter các bài đã soạn
const roadmapParsed = parseMarkdown(readFileSync(roadmapPath, 'utf8'));
if (roadmapParsed.roadmap.length === 0) {
  console.error(`Không parse được bảng lộ trình trong ${roadmapPath}`);
  process.exit(1);
}
const parts = roadmapParsed.parts;
const unitByNo = new Map(units.map((u) => [u.no, u]));
const roadmap = roadmapParsed.roadmap.map((item) => {
  const unit = unitByNo.get(item.no);
  if (!unit) return item;
  if (unit.part && item.part && unit.part !== item.part) {
    console.error(
      `Bài ${unit.no}: frontmatter part="${unit.part}" không khớp roadmap part="${item.part}"`
    );
    process.exit(1);
  }
  return {
    ...item,
    name: unit.nameJa ? `${unit.nameVi} (${unit.nameJa})` : unit.nameVi,
    nameVi: unit.nameVi,
    nameJa: unit.nameJa,
    part: unit.part || item.part,
  };
});

// 2b. Sinh furigana cho ví dụ (chỉ pattern.examples[].ja)
const tokenizer = await buildTokenizer();
const { furiganaize, fallbacks } = buildFuriganaizer(tokenizer);
let totalExamples = 0;
let annotatedExamples = 0;
let rubySegments = 0;
for (const unit of units) {
  for (const pattern of unit.patterns) {
    for (const example of pattern.examples) {
      const fy = furiganaize(example.ja);
      example.furigana = fy;
      totalExamples++;
      const rubyCount = fy.filter((seg) => seg.reading).length;
      if (rubyCount > 0) annotatedExamples++;
      rubySegments += rubyCount;
    }
  }
}

// 3. Dữ liệu xuất
const availableUnits = units.map((u) => u.no);
const targets = onlyArg ? units.filter((u) => u.no === onlyArg) : units;
if (targets.length === 0) {
  console.error(`Không tìm thấy Bài ${onlyArg} trong data/units/`);
  process.exit(1);
}

const searchDocs = buildSearchDocs(units);
const unitsJsonMap = new Map(
  units.map((u) => [
    u.no,
    JSON.stringify({
      unit: {
        no: u.no,
        nameVi: u.nameVi,
        nameJa: u.nameJa,
        part: u.part,
        patterns: u.patterns,
      },
    }) + '\n',
  ])
);
const searchJson = JSON.stringify({ docs: searchDocs }) + '\n';
const version = createHash('sha256')
  .update([...unitsJsonMap.values()].join(''), 'utf8')
  .update(searchJson, 'utf8')
  .digest('hex')
  .slice(0, 10);

mkdirSync(staticDataDir, { recursive: true });
mkdirSync(libDataDir, { recursive: true });

for (const unit of targets) {
  const outFile = resolve(staticDataDir, `unit${unit.no}.json`);
  writeFileSync(outFile, unitsJsonMap.get(unit.no), 'utf8');
  const examples = unit.patterns.reduce((n, p) => n + p.examples.length, 0);
  console.log(
    `Đã xuất Bài ${unit.no}: ${unit.patterns.length} mẫu, ${examples} ví dụ → ${outFile}`
  );
}

const searchFile = resolve(staticDataDir, 'search-index.json');
writeFileSync(searchFile, searchJson, 'utf8');
console.log(`Chỉ mục tìm kiếm: ${searchDocs.length} mẫu → ${searchFile}`);

// 4. Catalog nhỏ cho UI + build-time route entries
const totalPatterns = units.reduce((sum, u) => sum + u.patterns.length, 0);
const catalog = [
  '// Tệp sinh tự động bởi scripts/export-unit.mjs — không sửa tay.',
  "import type { Part, RoadmapItem } from '$lib/types';",
  '',
  `export const DATA_VERSION = '${version}';`,
  '',
  `export const ROADMAP: RoadmapItem[] = ${JSON.stringify(roadmap, null, 2)};`,
  '',
  `export const PARTS: Part[] = ${JSON.stringify(parts, null, 2)};`,
  '',
  `export const AVAILABLE_UNITS: readonly string[] = [${availableUnits
    .map((no) => `'${no}'`)
    .join(', ')}];`,
  '',
  `export const AVAILABLE_PATTERNS: number = ${totalPatterns};`,
  '',
].join('\n');
const catalogFile = resolve(libDataDir, 'catalog.generated.ts');
writeFileSync(catalogFile, catalog, 'utf8');
console.log(`Catalog: ${catalogFile} (${availableUnits.join(', ')} · v${version})`);
console.log(`Roadmap: ${roadmap.length} bài`);
console.log(
  `Furigana: ${annotatedExamples}/${totalExamples} ví dụ có ruby, ${rubySegments} đoạn ruby, ${fallbacks.length} fallback`
);
if (fallbacks.length) {
  for (const fb of fallbacks.slice(0, 20)) {
    console.log(
      `  ! fallback (${fb.reason})${fb.token ? ` token="${fb.token}"` : ''}: ${fb.sentence}`
    );
  }
  if (fallbacks.length > 20) console.log(`  ... và ${fallbacks.length - 20} fallback khác`);
}
