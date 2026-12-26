import type { GrammarPattern, Unit } from '$lib/types';

export type QuizKind = 'cloze' | 'meaning' | 'meaningJa' | 'connection';

export type QuizQuestion = {
  id: string;
  kind: QuizKind;
  /** Câu hỏi đã render sẵn; câu điền khuyết dùng token ____ cho chỗ trống. */
  prompt: string;
  promptJa?: string;
  promptVi?: string;
  options: GrammarPattern[];
  correctNo: string;
};

type Candidate = Omit<QuizQuestion, 'id' | 'options'>;

const BLANK = '____';

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seedFrom(unitNo: string, attempt: number, scope = ''): number {
  const text = scope ? `quiz-${unitNo}-${attempt}-${scope}` : `quiz-${unitNo}-${attempt}`;
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const result = items.slice();
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * Chuyển một biến thể mẫu ngữ pháp thành regex.
 * `～` ở giữa = phần biến đổi ngắn (không vượt qua dấu câu), `（に）` = tuỳ chọn.
 * `～` ở đầu bị bỏ vì đó là phần chia của động từ đứng trước, không thuộc chỗ trống.
 */
function patternSource(alternative: string): string {
  let source = '';
  for (let i = 0; i < alternative.length; i += 1) {
    const char = alternative[i];
    if (char === '～' || char === '~') {
      source += source ? '[^、。！？]{0,40}?' : '';
      continue;
    }
    if (char === '（' || char === '(') {
      const close = char === '（' ? '）' : ')';
      const end = alternative.indexOf(close, i + 1);
      if (end === -1) {
        source += escapeRegExp(char);
        continue;
      }
      source += `(?:${escapeRegExp(alternative.slice(i + 1, end))})?`;
      i = end;
      continue;
    }
    source += escapeRegExp(char);
  }
  return source;
}

/** Sinh các biến thể chia động từ/tính từ thường gặp để bắt được câu ví dụ thật. */
function altVariants(alternative: string): string[] {
  const base = alternative.replace(/^[～~]+|[～~]+$/g, '').trim();
  if (!base) return [];
  const variants = new Set<string>([base]);

  const endings: Array<[string, string[]]> = [
    ['している', ['しています', 'していた', 'していました']],
    ['ている', ['ています', 'ていた', 'ていました']],
    ['である', ['であります', 'であった', 'でありました']],
    ['ある', ['あります', 'あった', 'ありました']],
    ['なる', ['なります', 'なった', 'なって', 'ならない', 'なりません']],
    ['する', ['します', 'した', 'して', 'しない', 'しません']],
    ['だから', ['ですから', 'だったから', 'でしたから']],
    ['で', ['です', 'だった', 'でした']],
    ['だ', ['で', 'です', 'だった', 'でした']],
    ['ない', ['なく', 'ません', 'なかった', 'ませんでした']],
    ['る', ['ます', 'ました', 'ません', 'ない', 'なかった', 'た', 'て']],
  ];

  for (const [suffix, replacements] of endings) {
    if (base.endsWith(suffix)) {
      const stem = base.slice(0, -suffix.length);
      for (const replacement of replacements) {
        variants.add(stem + replacement);
      }
      break;
    }
  }

  if (base.startsWith('て') && base.length > 2) {
    variants.add('で' + base.slice(1));
  }

  return [...variants];
}

export type PatternSpan = { start: number; end: number; text: string };

/** Tìm cụm ngữ pháp thực tế xuất hiện trong câu ví dụ (hỗ trợ chia động từ). */
export function findPatternSpan(pattern: string, sentence: string): PatternSpan | null {
  const alternatives = pattern
    .split(/[・／/]/)
    .map((part) => part.trim())
    .filter(Boolean);

  let best: PatternSpan | null = null;

  for (const alternative of alternatives) {
    for (const variant of altVariants(alternative)) {
      let regex: RegExp;
      try {
        regex = new RegExp(patternSource(variant));
      } catch {
        continue;
      }
      const match = regex.exec(sentence);
      if (!match || !match[0]) continue;
      const start = match.index;
      const end = start + match[0].length;
      const length = end - start;
      if (length < 2 || length > 80) continue;
      if (!best || length > best.end - best.start) {
        best = { start, end, text: match[0] };
      }
    }
  }

  return best;
}

function candidateKey(candidate: Candidate): string {
  return `${candidate.kind}|${candidate.prompt}|${candidate.correctNo}`;
}

export type QuizBuildOptions = {
  /** Chỉ dùng câu hỏi từ các mẫu này (chế độ luyện lại mẫu làm sai). */
  focusPatternNos?: readonly string[];
};

/**
 * Sinh đề luyện tập cho một bài.
 * Ưu tiên câu điền khuyết từ ví dụ; bổ sung câu chọn mẫu theo nghĩa để luôn đủ `count` câu.
 * Khi có `focusPatternNos`, nguồn câu hỏi được giới hạn trong các mẫu đó nhưng đáp án nhiễu
 * vẫn lấy từ toàn bộ mẫu của bài.
 */
export function buildQuiz(
  unit: Unit,
  count = 20,
  attempt = 0,
  options: QuizBuildOptions = {}
): QuizQuestion[] {
  if (unit.patterns.length < 4) return [];

  const focusSet = options.focusPatternNos?.length
    ? new Set(options.focusPatternNos)
    : null;
  const sourcePatterns = focusSet
    ? unit.patterns.filter((pattern) => focusSet.has(pattern.no))
    : unit.patterns;
  if (!sourcePatterns.length) return [];

  const focusScope = focusSet
    ? `focus-${sourcePatterns
        .map((pattern) => pattern.no)
        .sort((a, b) => Number(a) - Number(b))
        .join('-')}`
    : '';
  const random = mulberry32(seedFrom(unit.no, attempt, focusScope));
  const patternsByNo = new Map(unit.patterns.map((pattern) => [pattern.no, pattern]));

  const cloze: Candidate[] = [];
  const meaning: Candidate[] = [];
  const fallback: Candidate[] = [];

  for (const pattern of sourcePatterns) {
    for (const example of pattern.examples) {
      const span = findPatternSpan(pattern.pattern, example.ja);
      if (span) {
        cloze.push({
          kind: 'cloze',
          prompt: `${example.ja.slice(0, span.start)}${BLANK}${example.ja.slice(span.end)}`,
          promptJa: example.ja,
          promptVi: example.vi,
          correctNo: pattern.no,
        });
      }
      meaning.push({
        kind: 'meaning',
        prompt: `Chọn mẫu ngữ pháp phù hợp để diễn đạt: “${example.vi}”`,
        promptJa: example.ja,
        promptVi: example.vi,
        correctNo: pattern.no,
      });
    }

    fallback.push({
      kind: 'meaningJa',
      prompt: `Mẫu ngữ pháp nào có nghĩa tiếng Nhật: 「${pattern.meaningJa}」?`,
      promptJa: pattern.meaningJa,
      correctNo: pattern.no,
    });
    fallback.push({
      kind: 'connection',
      prompt: `Mẫu ngữ pháp nào có cách nối: ${pattern.connection}?`,
      correctNo: pattern.no,
    });
  }

  const picked: Candidate[] = [];
  const seen = new Set<string>();
  const pools = [
    shuffle(cloze, random),
    shuffle(meaning, random),
    shuffle(fallback, random),
  ];

  function takeFromPool(poolIndex: number): boolean {
    const pool = pools[poolIndex];
    while (cursors[poolIndex] < pool.length) {
      const candidate = pool[cursors[poolIndex]];
      cursors[poolIndex] += 1;
      const key = candidateKey(candidate);
      if (seen.has(key)) continue;
      seen.add(key);
      picked.push(candidate);
      return true;
    }
    return false;
  }

  // Xen kẽ điền khuyết và chọn theo nghĩa; chỉ dùng câu dự phòng khi đã cạn hai nhóm chính.
  const cursors = pools.map(() => 0);
  while (picked.length < count) {
    let added = false;
    for (let poolIndex = 0; poolIndex < 2 && picked.length < count; poolIndex += 1) {
      if (takeFromPool(poolIndex)) added = true;
    }
    if (!added) break;
  }
  while (picked.length < count && takeFromPool(2)) {
    // tiếp tục lấy câu dự phòng cho đến khi đủ
  }

  const selected = shuffle(picked, random).slice(0, count);

  const questions = selected.map((candidate, index) => {
    const correct = patternsByNo.get(candidate.correctNo);
    if (!correct) return null;

    const distractors = shuffle(
      unit.patterns.filter((pattern) => pattern.no !== candidate.correctNo),
      random
    ).slice(0, 3);
    const options = shuffle([correct, ...distractors], random);

    return {
      ...candidate,
      id: `${unit.no}-${attempt}-${index}`,
      options,
    } satisfies QuizQuestion;
  });

  return questions.filter((question): question is QuizQuestion => question !== null);
}

export function quizKindLabel(kind: QuizKind): string {
  switch (kind) {
    case 'cloze':
      return 'Điền vào chỗ trống';
    case 'meaning':
      return 'Chọn mẫu theo nghĩa';
    case 'meaningJa':
      return 'Chọn mẫu theo nghĩa tiếng Nhật';
    case 'connection':
      return 'Chọn mẫu theo cách nối';
  }
}

/** Nội dung giải thích ngắn gọn cho một lựa chọn. */
export function optionExplanation(pattern: GrammarPattern): string {
  const meaning = pattern.meaningJa
    ? `${pattern.meaningVi} (${pattern.meaningJa})`
    : pattern.meaningVi;
  const connection = pattern.connection ? `Cách nối: ${pattern.connection}` : '';
  return [meaning, connection].filter(Boolean).join(' · ');
}
