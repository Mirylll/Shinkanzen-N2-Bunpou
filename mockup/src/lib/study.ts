import { AVAILABLE_UNITS, ROADMAP } from '$lib/data/catalog.generated';

export const STUDY_VERSION = 1 as const;
export const STUDY_STORAGE_KEY = 'sk-study-v1';
export const STUDY_EXPORT_APP = 'shinkanzen-n2';
export const STUDY_EXPORT_KIND = 'study-progress';
export const DAY_MS = 24 * 60 * 60 * 1000;
export const REVIEW_INTERVALS_DAYS = [1, 3, 7, 14] as const;
export const QUIZ_HISTORY_LIMIT_PER_UNIT = 20;

export type PatternStatus = 'learning' | 'mastered';
export type DisplayStatus = 'new' | PatternStatus;

export type ReviewSchedule = {
  /** 0 = ôn sau 1 ngày, 1 = sau 3 ngày, 2 = sau 7 ngày, 3 = sau 14 ngày. */
  stage: number;
  dueAt: number;
  lastReviewedAt?: number;
};

export type PatternProgress = {
  status?: PatternStatus;
  bookmarked?: boolean;
  updatedAt: number;
  review?: ReviewSchedule;
};

export type LastStudyTarget = {
  unitNo: string;
  patternNo: string;
  at: number;
};

export type QuizMode = 'full' | 'review';

export type QuizRecord = {
  id: string;
  unitNo: string;
  completedAt: number;
  correct: number;
  total: number;
  wrongPatternNos: string[];
  mode: QuizMode;
};

export type StudyData = {
  version: typeof STUDY_VERSION;
  patterns: Record<string, PatternProgress>;
  lastTarget: LastStudyTarget | null;
  quizHistory: QuizRecord[];
};

export type StudyImportResult =
  | { ok: true; data: StudyData }
  | { ok: false; error: string };

export type UnitProgress = {
  unitNo: string;
  total: number;
  mastered: number;
  learning: number;
  bookmarked: number;
  percent: number;
  complete: boolean;
};

export type StudySummary = {
  totalUnits: number;
  totalPatterns: number;
  mastered: number;
  learning: number;
  bookmarked: number;
  completedUnits: number;
  dueCount: number;
  quizAttempts: number;
  percent: number;
};

export type DuePattern = {
  unitNo: string;
  patternNo: string;
  dueAt: number;
  stage: number;
};

export type BookmarkedPattern = {
  unitNo: string;
  patternNo: string;
  updatedAt: number;
};

const unitPatternCounts = new Map<string, number>();
const validPatternKeys = new Set<string>();

for (const item of ROADMAP) {
  if (!AVAILABLE_UNITS.includes(item.no)) continue;
  unitPatternCounts.set(item.no, item.count);
  for (let patternNo = 1; patternNo <= item.count; patternNo += 1) {
    validPatternKeys.add(patternKey(item.no, String(patternNo)));
  }
}

export function patternKey(unitNo: string, patternNo: string): string {
  return `${unitNo}:${patternNo}`;
}

export function isAvailableStudyUnit(unitNo: string): boolean {
  return unitPatternCounts.has(unitNo);
}

export function patternCountForUnit(unitNo: string): number {
  return unitPatternCounts.get(unitNo) ?? 0;
}

export function isValidPatternForUnit(unitNo: string, patternNo: string): boolean {
  return validPatternKeys.has(patternKey(unitNo, patternNo));
}

export function isValidPatternKey(key: string): boolean {
  return validPatternKeys.has(key);
}

function parsePatternKey(key: string): { unitNo: string; patternNo: string } | null {
  if (!validPatternKeys.has(key)) return null;
  const separator = key.indexOf(':');
  if (separator === -1) return null;
  return { unitNo: key.slice(0, separator), patternNo: key.slice(separator + 1) };
}

export function createEmptyStudyData(): StudyData {
  return {
    version: STUDY_VERSION,
    patterns: {},
    lastTarget: null,
    quizHistory: [],
  };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asTimestamp(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  if (value < 0 || value > 8_640_000_000_000_000) return null;
  return Math.floor(value);
}

function asIntegerInRange(value: unknown, min: number, max: number): number | null {
  if (typeof value !== 'number' || !Number.isInteger(value)) return null;
  return value >= min && value <= max ? value : null;
}

function sanitizePatternEntry(value: unknown): PatternProgress | null {
  const raw = asRecord(value);
  if (!raw) return null;

  const status: PatternStatus | undefined =
    raw.status === 'learning' || raw.status === 'mastered' ? raw.status : undefined;
  const bookmarked = raw.bookmarked === true;

  let review: ReviewSchedule | undefined;
  if (status === 'mastered') {
    const rawReview = asRecord(raw.review);
    if (rawReview) {
      const stage = asIntegerInRange(rawReview.stage, 0, REVIEW_INTERVALS_DAYS.length - 1);
      const dueAt = asTimestamp(rawReview.dueAt);
      if (stage !== null && dueAt !== null && dueAt > 0) {
        review = { stage, dueAt };
        const lastReviewedAt = asTimestamp(rawReview.lastReviewedAt);
        if (lastReviewedAt !== null && lastReviewedAt > 0) {
          review.lastReviewedAt = lastReviewedAt;
        }
      }
    }
  }

  if (!status && !bookmarked) return null;

  const entry: PatternProgress = {
    updatedAt: asTimestamp(raw.updatedAt) ?? 0,
  };
  if (status) entry.status = status;
  if (bookmarked) entry.bookmarked = true;
  if (review) entry.review = review;
  return entry;
}

function sanitizeLastTarget(value: unknown): LastStudyTarget | null {
  const raw = asRecord(value);
  if (!raw) return null;
  if (typeof raw.unitNo !== 'string' || typeof raw.patternNo !== 'string') return null;
  if (!isValidPatternForUnit(raw.unitNo, raw.patternNo)) return null;
  const at = asTimestamp(raw.at);
  if (at === null) return null;
  return { unitNo: raw.unitNo, patternNo: raw.patternNo, at };
}

function normalizePatternNos(raw: unknown, unitNo: string): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const no = item.trim();
    if (isValidPatternForUnit(unitNo, no)) seen.add(no);
  }
  return [...seen].sort((a, b) => Number(a) - Number(b));
}

function sanitizeQuizRecord(value: unknown): QuizRecord | null {
  const raw = asRecord(value);
  if (!raw) return null;

  const id = typeof raw.id === 'string' ? raw.id.trim() : '';
  if (!id || id.length > 120) return null;

  const unitNo = typeof raw.unitNo === 'string' ? raw.unitNo : '';
  if (!isAvailableStudyUnit(unitNo)) return null;

  const completedAt = asTimestamp(raw.completedAt);
  if (completedAt === null || completedAt <= 0) return null;

  const mode: QuizMode | null =
    raw.mode === 'full' ? 'full' : raw.mode === 'review' ? 'review' : null;
  if (!mode) return null;

  const total = asIntegerInRange(raw.total, 1, 50);
  if (total === null) return null;
  // Đề đầy đủ luôn có 20 câu; bản ghi full khác 20 câu không được tính là điểm tốt nhất.
  if (mode === 'full' && total !== 20) return null;
  const correct = asIntegerInRange(raw.correct, 0, total);
  if (correct === null) return null;

  return {
    id,
    unitNo,
    completedAt,
    correct,
    total,
    wrongPatternNos: correct === total ? [] : normalizePatternNos(raw.wrongPatternNos, unitNo),
    mode,
  };
}

function sanitizeQuizHistory(value: unknown): QuizRecord[] {
  if (!Array.isArray(value)) return [];

  const byId = new Map<string, QuizRecord>();
  for (const item of value) {
    const record = sanitizeQuizRecord(item);
    if (record) byId.set(record.id, record);
  }

  const records = [...byId.values()].sort(
    (a, b) => a.completedAt - b.completedAt || a.id.localeCompare(b.id)
  );
  const recordsByUnit = new Map<string, QuizRecord[]>();
  for (const record of records) {
    const list = recordsByUnit.get(record.unitNo) ?? [];
    list.push(record);
    recordsByUnit.set(record.unitNo, list);
  }

  const pruned: QuizRecord[] = [];
  for (const list of recordsByUnit.values()) {
    pruned.push(...list.slice(-QUIZ_HISTORY_LIMIT_PER_UNIT));
  }
  return pruned.sort((a, b) => a.completedAt - b.completedAt || a.id.localeCompare(b.id));
}

export function sanitizeStudyData(value: unknown): StudyData {
  const raw = asRecord(value);
  const patterns: Record<string, PatternProgress> = {};

  const rawPatterns = raw ? asRecord(raw.patterns) : null;
  if (rawPatterns) {
    for (const [key, entryValue] of Object.entries(rawPatterns)) {
      if (!isValidPatternKey(key)) continue;
      const entry = sanitizePatternEntry(entryValue);
      if (entry) patterns[key] = entry;
    }
  }

  return {
    version: STUDY_VERSION,
    patterns,
    lastTarget: raw ? sanitizeLastTarget(raw.lastTarget) : null,
    quizHistory: raw ? sanitizeQuizHistory(raw.quizHistory) : [],
  };
}

export function parseStoredStudy(raw: string | null): { data: StudyData; corrupted: boolean } {
  if (raw === null) return { data: createEmptyStudyData(), corrupted: false };
  try {
    const parsed: unknown = JSON.parse(raw);
    const root = asRecord(parsed);
    if (
      !root ||
      root.version !== STUDY_VERSION ||
      !asRecord(root.patterns) ||
      !Array.isArray(root.quizHistory)
    ) {
      return { data: createEmptyStudyData(), corrupted: true };
    }
    return { data: sanitizeStudyData(root), corrupted: false };
  } catch {
    return { data: createEmptyStudyData(), corrupted: true };
  }
}

export function createStudyExport(data: StudyData, now: number): string {
  const clean = sanitizeStudyData(data);
  return JSON.stringify(
    {
      app: STUDY_EXPORT_APP,
      kind: STUDY_EXPORT_KIND,
      version: STUDY_VERSION,
      exportedAt: new Date(now).toISOString(),
      data: clean,
    },
    null,
    2
  );
}

export function parseStudyImport(rawText: string): StudyImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'Tệp không phải JSON hợp lệ.' };
  }

  const root = asRecord(parsed);
  if (!root) {
    return { ok: false, error: 'Tệp JSON phải chứa một đối tượng dữ liệu.' };
  }

  let candidate: Record<string, unknown> = root;
  const looksLikeEnvelope =
    'app' in root || 'kind' in root || 'exportedAt' in root || 'data' in root;

  if (looksLikeEnvelope) {
    if (root.app !== STUDY_EXPORT_APP || root.kind !== STUDY_EXPORT_KIND) {
      return { ok: false, error: 'Tệp không phải bản xuất tiến độ của Shinkanzen N2.' };
    }
    if (root.version !== STUDY_VERSION) {
      return { ok: false, error: 'Phiên bản tệp tiến độ không được hỗ trợ.' };
    }
    const nested = asRecord(root.data);
    if (!nested) {
      return { ok: false, error: 'Tệp thiếu phần dữ liệu tiến độ.' };
    }
    candidate = nested;
  }

  if (candidate.version !== STUDY_VERSION) {
    return { ok: false, error: 'Phiên bản dữ liệu tiến độ không được hỗ trợ.' };
  }
  if (!asRecord(candidate.patterns) || !Array.isArray(candidate.quizHistory)) {
    return { ok: false, error: 'Cấu trúc dữ liệu tiến độ không hợp lệ.' };
  }

  return { ok: true, data: sanitizeStudyData(candidate) };
}

export function getPatternEntry(
  data: StudyData,
  unitNo: string,
  patternNo: string
): PatternProgress | undefined {
  return data.patterns[patternKey(unitNo, patternNo)];
}

export function getPatternStatus(
  data: StudyData,
  unitNo: string,
  patternNo: string
): DisplayStatus {
  const entry = getPatternEntry(data, unitNo, patternNo);
  if (entry?.status === 'learning' || entry?.status === 'mastered') return entry.status;
  return 'new';
}

export function isPatternBookmarked(
  data: StudyData,
  unitNo: string,
  patternNo: string
): boolean {
  return getPatternEntry(data, unitNo, patternNo)?.bookmarked === true;
}

export function isReviewDue(entry: PatternProgress | undefined, now: number): boolean {
  return entry?.status === 'mastered' && !!entry.review && entry.review.dueAt <= now;
}

export function withPatternStatus(
  data: StudyData,
  unitNo: string,
  patternNo: string,
  nextStatus: DisplayStatus,
  now: number
): StudyData {
  const key = patternKey(unitNo, patternNo);
  if (!isValidPatternKey(key)) return data;

  const current = data.patterns[key];
  const currentStatus: DisplayStatus = current?.status ?? 'new';
  if (currentStatus === nextStatus) return data;

  const patterns = { ...data.patterns };
  if (nextStatus === 'new') {
    if (current?.bookmarked) {
      patterns[key] = { bookmarked: true, updatedAt: now };
    } else {
      delete patterns[key];
    }
  } else if (nextStatus === 'learning') {
    const entry: PatternProgress = { status: 'learning', updatedAt: now };
    if (current?.bookmarked) entry.bookmarked = true;
    patterns[key] = entry;
  } else {
    const entry: PatternProgress = {
      status: 'mastered',
      updatedAt: now,
      review: {
        stage: 0,
        dueAt: now + REVIEW_INTERVALS_DAYS[0] * DAY_MS,
      },
    };
    if (current?.bookmarked) entry.bookmarked = true;
    patterns[key] = entry;
  }

  return { ...data, patterns };
}

export function withPatternBookmark(
  data: StudyData,
  unitNo: string,
  patternNo: string,
  bookmarked: boolean,
  now: number
): StudyData {
  const key = patternKey(unitNo, patternNo);
  if (!isValidPatternKey(key)) return data;

  const current = data.patterns[key];
  if ((current?.bookmarked === true) === bookmarked) return data;

  const patterns = { ...data.patterns };
  if (bookmarked) {
    const entry: PatternProgress = { ...(current ?? {}), bookmarked: true, updatedAt: now };
    patterns[key] = entry;
  } else if (current?.status) {
    const entry: PatternProgress = { status: current.status, updatedAt: now };
    if (current.review) entry.review = { ...current.review };
    patterns[key] = entry;
  } else {
    delete patterns[key];
  }

  return { ...data, patterns };
}

export function withReviewResult(
  data: StudyData,
  unitNo: string,
  patternNo: string,
  result: 'remember' | 'relearn',
  now: number
): StudyData {
  const key = patternKey(unitNo, patternNo);
  if (!isValidPatternKey(key)) return data;

  const current = data.patterns[key];
  if (!current || current.status !== 'mastered') return data;

  const patterns = { ...data.patterns };

  if (result === 'relearn') {
    const entry: PatternProgress = { status: 'learning', updatedAt: now };
    if (current.bookmarked) entry.bookmarked = true;
    patterns[key] = entry;
    return { ...data, patterns };
  }

  if (!current.review) return data;

  const nextStage = current.review.stage + 1;
  if (nextStage >= REVIEW_INTERVALS_DAYS.length) {
    const entry: PatternProgress = { status: 'mastered', updatedAt: now };
    if (current.bookmarked) entry.bookmarked = true;
    patterns[key] = entry;
  } else {
    const entry: PatternProgress = {
      status: 'mastered',
      updatedAt: now,
      review: {
        stage: nextStage,
        dueAt: now + REVIEW_INTERVALS_DAYS[nextStage] * DAY_MS,
        lastReviewedAt: now,
      },
    };
    if (current.bookmarked) entry.bookmarked = true;
    patterns[key] = entry;
  }

  return { ...data, patterns };
}

export function withLastTarget(
  data: StudyData,
  unitNo: string,
  patternNo: string,
  now: number
): StudyData {
  if (!isValidPatternForUnit(unitNo, patternNo)) return data;
  if (data.lastTarget?.unitNo === unitNo && data.lastTarget?.patternNo === patternNo) {
    return data;
  }
  return {
    ...data,
    lastTarget: { unitNo, patternNo, at: now },
  };
}

export function createQuizRecord(
  unitNo: string,
  attempt: number,
  correct: number,
  total: number,
  wrongPatternNos: string[],
  mode: QuizMode,
  now: number
): QuizRecord | null {
  return sanitizeQuizRecord({
    id: `${unitNo}-${now}-${mode}-${attempt}`,
    unitNo,
    completedAt: now,
    correct,
    total,
    wrongPatternNos,
    mode,
  });
}

export function withQuizRecord(data: StudyData, record: QuizRecord | null): StudyData {
  if (!record) return data;
  const clean = sanitizeQuizRecord(record);
  if (!clean) return data;
  if (data.quizHistory.some((item) => item.id === clean.id)) return data;
  return {
    ...data,
    quizHistory: sanitizeQuizHistory([...data.quizHistory, clean]),
  };
}

export function getUnitProgress(data: StudyData, unitNo: string): UnitProgress {
  const total = patternCountForUnit(unitNo);
  let mastered = 0;
  let learning = 0;
  let bookmarked = 0;

  for (let patternNo = 1; patternNo <= total; patternNo += 1) {
    const entry = data.patterns[patternKey(unitNo, String(patternNo))];
    if (!entry) continue;
    if (entry.status === 'mastered') mastered += 1;
    else if (entry.status === 'learning') learning += 1;
    if (entry.bookmarked) bookmarked += 1;
  }

  return {
    unitNo,
    total,
    mastered,
    learning,
    bookmarked,
    percent: total > 0 ? Math.round((mastered / total) * 100) : 0,
    complete: total > 0 && mastered === total,
  };
}

export function getDuePatterns(data: StudyData, now: number): DuePattern[] {
  const due: DuePattern[] = [];
  for (const [key, entry] of Object.entries(data.patterns)) {
    if (!isReviewDue(entry, now) || !entry.review) continue;
    const parsed = parsePatternKey(key);
    if (!parsed) continue;
    due.push({
      unitNo: parsed.unitNo,
      patternNo: parsed.patternNo,
      dueAt: entry.review.dueAt,
      stage: entry.review.stage,
    });
  }
  return due.sort(
    (a, b) =>
      a.dueAt - b.dueAt ||
      a.unitNo.localeCompare(b.unitNo) ||
      Number(a.patternNo) - Number(b.patternNo)
  );
}

export function getBookmarkedPatterns(data: StudyData): BookmarkedPattern[] {
  const bookmarked: BookmarkedPattern[] = [];
  for (const [key, entry] of Object.entries(data.patterns)) {
    if (!entry.bookmarked) continue;
    const parsed = parsePatternKey(key);
    if (!parsed) continue;
    bookmarked.push({
      unitNo: parsed.unitNo,
      patternNo: parsed.patternNo,
      updatedAt: entry.updatedAt,
    });
  }
  return bookmarked.sort(
    (a, b) =>
      Number(a.unitNo) - Number(b.unitNo) || Number(a.patternNo) - Number(b.patternNo)
  );
}

export function summarizeStudy(
  data: StudyData,
  now: number,
  units: readonly string[] = AVAILABLE_UNITS
): StudySummary {
  let totalPatterns = 0;
  let mastered = 0;
  let learning = 0;
  let bookmarked = 0;
  let completedUnits = 0;

  for (const unitNo of units) {
    const progress = getUnitProgress(data, unitNo);
    totalPatterns += progress.total;
    mastered += progress.mastered;
    learning += progress.learning;
    bookmarked += progress.bookmarked;
    if (progress.complete) completedUnits += 1;
  }

  return {
    totalUnits: units.length,
    totalPatterns,
    mastered,
    learning,
    bookmarked,
    completedUnits,
    dueCount: getDuePatterns(data, now).length,
    quizAttempts: data.quizHistory.length,
    percent: totalPatterns > 0 ? Math.round((mastered / totalPatterns) * 100) : 0,
  };
}

export function getQuizHistoryForUnit(data: StudyData, unitNo: string): QuizRecord[] {
  return data.quizHistory
    .filter((record) => record.unitNo === unitNo)
    .sort((a, b) => b.completedAt - a.completedAt || b.id.localeCompare(a.id));
}

export function getBestFullQuizForUnit(data: StudyData, unitNo: string): QuizRecord | null {
  let best: QuizRecord | null = null;
  for (const record of data.quizHistory) {
    if (record.unitNo !== unitNo || record.mode !== 'full' || record.total !== 20) continue;
    if (!best) {
      best = record;
      continue;
    }
    const recordRatio = record.correct / record.total;
    const bestRatio = best.correct / best.total;
    if (
      recordRatio > bestRatio ||
      (recordRatio === bestRatio && record.total > best.total) ||
      (recordRatio === bestRatio &&
        record.total === best.total &&
        record.completedAt > best.completedAt)
    ) {
      best = record;
    }
  }
  return best;
}

export function quizPercent(record: Pick<QuizRecord, 'correct' | 'total'>): number {
  return record.total > 0 ? Math.round((record.correct / record.total) * 100) : 0;
}
