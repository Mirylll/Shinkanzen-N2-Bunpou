#!/usr/bin/env node
/**
 * Kiểm tra dữ liệu sau khi export:
 *   node scripts/validate-data.mjs
 *
 * Kiểm tra:
 *   - roadmap.md có đủ 26 bài, mỗi bài có phần (I/II/III), phạm vi và số mẫu
 *   - frontmatter mỗi file khớp tiêu đề, bảng lộ trình (số bài, phần)
 *   - đủ file bài, đủ số mẫu theo lộ trình, số thứ tự liên tục, không trùng
 *   - mỗi mẫu có mẫu ngữ pháp, nghĩa Nhật, nghĩa Việt, cách nối, lưu ý, ít nhất 1 ví dụ đủ ja/vi (nhãn có thể trống)
 *   - không có placeholder / literal \n
 *   - search-index.json có đúng tổng số mẫu
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const appRoot = resolve(here, '..');
const repoRoot = resolve(appRoot, '..');
const unitsDir = resolve(repoRoot, 'data', 'units');
const roadmapPath = resolve(repoRoot, 'data', 'roadmap.md');
const staticDataDir = resolve(appRoot, 'static', 'data');
const jlptMapPath = resolve(here, 'jlpt-kanji-levels.json');

const HIRAGANA_RE = /^[\u3041-\u309f\u30fc]+$/;
const HAN_ONLY_RE = /^\p{Script=Han}+$/u;
const JLPT_LEVELS = new Map();
{
  const rawLevels = JSON.parse(readFileSync(jlptMapPath, 'utf8'));
  for (const [level, chars] of Object.entries(rawLevels)) {
    const lv = Number(level);
    for (const ch of Array.from(chars)) JLPT_LEVELS.set(ch, lv);
  }
}

// Cụm chỉ gồm kanji N5/N4 (không có N3/N2/N1/kanji lạ) thì không được gắn ruby.
function kanjiRunNeedsReading(text) {
  let prevLevel = 3; // 々 ở đầu cụm => coi như N3+
  for (const ch of Array.from(text)) {
    let level;
    if (ch === '々') {
      level = prevLevel;
    } else {
      level = JLPT_LEVELS.get(ch) ?? 3;
      prevLevel = level;
    }
    if (level <= 3) return true;
  }
  return false;
}

const errors = [];
const warnings = [];
const fail = (msg) => errors.push(msg);
const warn = (msg) => warnings.push(msg);

function parseRoadmap() {
  const rows = [];
  const parts = [];
  let currentPart = '';
  for (const line of readFileSync(roadmapPath, 'utf8').split(/\r?\n/)) {
    const pm = line.match(/^##\s+Phần\s+([IVX]+)\s*[—–-]\s+(.+?)\s*\(([^()]*)\)\s*$/);
    if (pm) {
      currentPart = pm[1].trim();
      parts.push({
        id: currentPart,
        titleJa: pm[2].trim(),
        titleVi: pm[3].trim(),
        label: `${pm[2].trim()} (${pm[3].trim()})`,
      });
      continue;
    }
    const m = line.match(
      /^\|\s*\*\*Bài\s+(\d+)\*\*\s*\|\s*(.+?)\s*\|\s*`(\d+)`\s*[—–-]\s*`(\d+)`\s*\|\s*(\d+)\s*\|$/
    );
    if (m) {
      const rawName = m[2].replace(/`/g, '').trim();
      const nm = rawName.match(/^(.+?)\s*\(([^()]*)\)\s*$/);
      rows.push({
        no: m[1].padStart(2, '0'),
        name: rawName,
        nameVi: nm ? nm[2].trim() : rawName,
        nameJa: nm ? nm[1].trim() : '',
        part: currentPart,
        start: Number(m[3]),
        end: Number(m[4]),
        count: Number(m[5]),
      });
    }
  }
  return { rows, parts };
}

function parseFrontmatter(raw) {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return {};
  const meta = {};
  for (const line of m[1].split(/\r?\n/)) {
    const mm = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (mm) meta[mm[1]] = mm[2].replace(/^["']|["']$/g, '').trim();
  }
  return meta;
}

const { rows: roadmap, parts } = parseRoadmap();
if (roadmap.length !== 26) fail(`roadmap.md: cần 26 dòng bài, đang có ${roadmap.length}`);
if (parts.length === 0) fail('roadmap.md: không parse được phần nào (## Phần I/II/III ...)');
for (const row of roadmap) {
  if (!row.part) fail(`roadmap.md: Bài ${row.no} không nằm dưới phần nào`);
  const expected = row.end - row.start + 1;
  if (row.count !== expected) {
    fail(
      `roadmap.md: Bài ${row.no} ghi ${row.count} mẫu nhưng phạm vi ${row.start}–${row.end} có ${expected} mẫu`
    );
  }
}
const roadmapByNo = new Map(roadmap.map((r) => [r.no, r]));

const files = readdirSync(unitsDir)
  .filter((f) => /^bai-\d+\.md$/i.test(f))
  .sort();
if (files.length === 0) fail('data/units/: không có file bài nào');

const seenNo = new Set();
let totalPatterns = 0;
let totalExamples = 0;

for (const file of files) {
  const filePath = resolve(unitsDir, file);
  const raw = readFileSync(filePath, 'utf8');
  const meta = parseFrontmatter(raw);
  const no = String(meta.unit ?? '').padStart(2, '0');
  const row = roadmapByNo.get(no);

  if (!meta.unit) fail(`${file}: thiếu frontmatter unit`);
  if (!row) {
    fail(`${file}: Bài ${no || '?'} không có trong roadmap.md`);
    continue;
  }
  if (seenNo.has(no)) fail(`${file}: trùng Bài ${no}`);
  seenNo.add(no);

  const headingMatch = raw.match(
    /^##\s+Danh Sách Ngữ Pháp Chi Tiết\s*[—–-]\s*Bài\s+(\d+)\b(?:\s*\(Unit\s+\d+\))?\s*:\s*(.+)$/m
  );
  if (!headingMatch) {
    fail(`${file}: thiếu tiêu đề "## Danh Sách Ngữ Pháp Chi Tiết — Bài XX..."`);
  } else {
    const headingNo = headingMatch[1].padStart(2, '0');
    if (headingNo !== no) {
      fail(`${file}: frontmatter unit=${no} không khớp tiêu đề Bài ${headingNo}`);
    }
  }

  if (!meta.part) {
    fail(`${file}: thiếu frontmatter part`);
  } else if (row.part && String(meta.part).trim() !== row.part) {
    fail(`${file}: frontmatter part="${meta.part}" khác roadmap part="${row.part}"`);
  }
  if (!meta.nameVi) fail(`${file}: thiếu frontmatter nameVi`);
  if (!meta.nameJa) fail(`${file}: thiếu frontmatter nameJa`);
  if (/\\n/.test(raw)) fail(`${file}: có literal \\n`);
  if (/\b(TODO|FIXME|placeholder|undefined)\b/i.test(raw)) fail(`${file}: có placeholder/TODO`);

  const headingCount = (raw.match(/^###\s+\d+\./gm) ?? []).length;
  const jsonPath = resolve(staticDataDir, `unit${no}.json`);
  if (!existsSync(jsonPath)) {
    fail(`${file}: chưa có ${jsonPath} — chạy npm run export:data`);
    continue;
  }
  const { unit } = JSON.parse(readFileSync(jsonPath, 'utf8'));
  if (!unit) {
    fail(`${jsonPath}: thiếu object unit`);
    continue;
  }
  if (unit.no !== no) fail(`${jsonPath}: unit.no=${unit.no}, mong đợi ${no}`);
  if (unit.part !== row.part) {
    fail(`${jsonPath}: unit.part="${unit.part}", mong đợi "${row.part}"`);
  }
  if (!Array.isArray(unit.patterns)) {
    fail(`${jsonPath}: thiếu mảng patterns`);
    continue;
  }
  if (headingCount !== unit.patterns.length) {
    fail(`${file}: có ${headingCount} heading mẫu nhưng export được ${unit.patterns.length} mẫu`);
  }

  const expected = row.end - row.start + 1;
  if (unit.patterns.length !== expected) {
    fail(
      `${file}: có ${unit.patterns.length} mẫu, roadmap yêu cầu ${expected} (${row.start}–${row.end})`
    );
  }
  if (unit.patterns.length !== row.count) {
    fail(`${file}: có ${unit.patterns.length} mẫu, roadmap ghi ${row.count}`);
  }

  const numbers = unit.patterns.map((p) => Number(p.no));
  const unique = new Set(numbers);
  if (unique.size !== numbers.length) fail(`${file}: có số thứ tự mẫu trùng`);
  for (let i = 0; i < numbers.length; i++) {
    if (numbers[i] !== row.start + i) {
      fail(
        `${file}: số thứ tự không liên tục tại vị trí ${i + 1} (thấy ${numbers[i]}, mong đợi ${
          row.start + i
        })`
      );
      break;
    }
  }

  let examples = 0;
  for (const p of unit.patterns) {
    const label = `Bài ${no} mẫu ${p.no}`;
    if (!p.pattern) fail(`${label}: thiếu mẫu ngữ pháp`);
    if (!p.meaningJa) fail(`${label}: thiếu ý nghĩa tiếng Nhật`);
    if (!p.meaningVi) fail(`${label}: thiếu nghĩa tiếng Việt`);
    if (!p.connection) fail(`${label}: thiếu cách nối`);
    if (!p.note) fail(`${label}: thiếu lưu ý sử dụng`);
    if (typeof p.tag !== 'string') fail(`${label}: thiếu trường nhãn (có thể để trống)`);
    if (!Array.isArray(p.examples) || p.examples.length === 0) {
      fail(`${label}: không có ví dụ`);
    }
    for (const [ei, e] of (p.examples ?? []).entries()) {
      examples++;
      if (!e.ja) fail(`${label}: ví dụ ${ei + 1} thiếu câu Nhật`);
      if (!e.vi) fail(`${label}: ví dụ ${ei + 1} thiếu bản dịch`);
      if (/\b(TODO|FIXME|placeholder|undefined)\b/i.test(`${e.ja} ${e.vi}`)) {
        fail(`${label}: ví dụ ${ei + 1} có placeholder`);
      }
      if (!Array.isArray(e.furigana) || e.furigana.length === 0) {
        fail(`${label}: ví dụ ${ei + 1} thiếu furigana`);
      } else {
        let joined = '';
        for (const [si, seg] of e.furigana.entries()) {
          const detail = `${label}: ví dụ ${ei + 1} furigana[${si}]`;
          if (!seg || typeof seg !== 'object') {
            fail(`${detail} không hợp lệ`);
            continue;
          }
          if (typeof seg.text !== 'string' || seg.text.length === 0) {
            fail(`${detail} thiếu text`);
          } else {
            joined += seg.text;
          }
          if ('reading' in seg && seg.reading !== undefined) {
            if (typeof seg.reading !== 'string' || seg.reading.length === 0) {
              fail(`${detail} reading rỗng/không phải chuỗi`);
            } else if (!HIRAGANA_RE.test(seg.reading)) {
              fail(`${detail} reading không phải hiragana: "${seg.reading}"`);
            }
            if (typeof seg.text === 'string' && seg.text.length > 0) {
              if (!HAN_ONLY_RE.test(seg.text)) {
                fail(`${detail} gắn reading cho cả kana/không phải kanji: "${seg.text}"`);
              } else if (!kanjiRunNeedsReading(seg.text)) {
                fail(
                  `${detail} gắn reading cho cụm chỉ có kanji N5/N4: "${seg.text}" (${seg.reading})`
                );
              }
            }
          }
        }
        if (joined !== e.ja) {
          fail(`${label}: ví dụ ${ei + 1} furigana text không khớp câu Nhật`);
        }
      }
    }
    if (
      /\b(TODO|FIXME|placeholder|undefined)\b/i.test(
        `${p.pattern} ${p.tag} ${p.meaningJa} ${p.meaningVi} ${p.connection} ${p.note}`
      )
    ) {
      fail(`${label}: có placeholder`);
    }
  }

  totalPatterns += unit.patterns.length;
  totalExamples += examples;
  console.log(`✓ Bài ${no}: ${unit.patterns.length} mẫu, ${examples} ví dụ — ${file}`);
}

for (const row of roadmap) {
  if (!seenNo.has(row.no)) fail(`roadmap.md: thiếu file data/units/bai-${row.no}.md`);
}

const searchPath = resolve(staticDataDir, 'search-index.json');
if (!existsSync(searchPath)) {
  fail('thiếu static/data/search-index.json — chạy npm run export:data');
} else {
  const { docs } = JSON.parse(readFileSync(searchPath, 'utf8'));
  if (!Array.isArray(docs)) fail('search-index.json: thiếu mảng docs');
  else if (docs.length !== totalPatterns) {
    fail(`search-index.json có ${docs.length} mẫu, dữ liệu bài có ${totalPatterns} mẫu`);
  }
}

const expectedPatterns = roadmap.reduce((sum, r) => sum + r.count, 0);
console.log(
  `\nTổng: ${seenNo.size}/26 bài, ${totalPatterns}/${expectedPatterns} mẫu, ${totalExamples} ví dụ.`
);
if (warnings.length) {
  console.log(`\nCảnh báo (${warnings.length}):`);
  for (const w of warnings.slice(0, 30)) console.log(`  ! ${w}`);
  if (warnings.length > 30) console.log(`  ... và ${warnings.length - 30} cảnh báo khác`);
}
if (errors.length) {
  console.error(`\nLỖI (${errors.length}):`);
  for (const e of errors.slice(0, 80)) console.error(`  ✗ ${e}`);
  if (errors.length > 80) console.error(`  ... và ${errors.length - 80} lỗi khác`);
  process.exit(1);
}
console.log('\nDữ liệu hợp lệ.');
