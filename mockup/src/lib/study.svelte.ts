import { browser } from '$app/environment';
import {
  STUDY_STORAGE_KEY,
  createEmptyStudyData,
  createQuizRecord,
  createStudyExport,
  parseStoredStudy,
  patternKey,
  sanitizeStudyData,
  withLastTarget,
  withPatternBookmark,
  withPatternStatus,
  withQuizRecord,
  withReviewResult,
  type DisplayStatus,
  type QuizMode,
  type StudyData,
} from './study';

type StudyStore = {
  data: StudyData;
  loaded: boolean;
  storageAvailable: boolean;
  notice: string | null;
};

export const study = $state<StudyStore>({
  data: createEmptyStudyData(),
  loaded: false,
  storageAvailable: true,
  notice: null,
});

let initialized = false;
let storageListenerAttached = false;

function handleStorage(event: StorageEvent) {
  if (event.key !== STUDY_STORAGE_KEY && event.key !== null) return;
  if (event.storageArea && event.storageArea !== window.localStorage) return;

  if (event.key === null) {
    study.data = createEmptyStudyData();
    study.storageAvailable = true;
    study.notice = null;
    return;
  }

  const parsed = parseStoredStudy(event.newValue);
  study.data = parsed.data;
  study.storageAvailable = true;
  study.notice = parsed.corrupted
    ? 'Dữ liệu tiến độ nhận từ tab khác không đọc được, đã bắt đầu lại.'
    : null;
}

export function initStudy() {
  if (!browser || initialized) return;
  initialized = true;

  let raw: string | null = null;
  let canRead = true;
  try {
    raw = window.localStorage.getItem(STUDY_STORAGE_KEY);
  } catch {
    canRead = false;
  }

  if (!canRead) {
    study.data = createEmptyStudyData();
    study.storageAvailable = false;
    study.notice =
      'Trình duyệt đang chặn bộ nhớ cục bộ. Tiến độ sẽ chỉ được giữ trong phiên này.';
  } else {
    const parsed = parseStoredStudy(raw);
    study.data = parsed.data;
    study.storageAvailable = true;
    study.notice = parsed.corrupted
      ? 'Dữ liệu tiến độ cũ không đọc được. Hệ thống đã bắt đầu lại từ đầu.'
      : null;
  }

  study.loaded = true;

  if (!storageListenerAttached) {
    storageListenerAttached = true;
    window.addEventListener('storage', handleStorage);
  }
}

function ensureStudyReady() {
  if (browser && !initialized) initStudy();
}

function commit(next: StudyData) {
  if (!browser || next === study.data) return;
  study.data = next;
  try {
    window.localStorage.setItem(STUDY_STORAGE_KEY, JSON.stringify(next));
    study.storageAvailable = true;
    study.notice = null;
  } catch {
    study.storageAvailable = false;
    study.notice =
      'Không thể lưu vào bộ nhớ cục bộ. Tiến độ hiện tại sẽ mất khi đóng hoặc tải lại trang.';
  }
}

export function setPatternStatus(unitNo: string, patternNo: string, status: DisplayStatus) {
  ensureStudyReady();
  commit(withPatternStatus(study.data, unitNo, patternNo, status, Date.now()));
}

export function togglePatternBookmark(unitNo: string, patternNo: string) {
  ensureStudyReady();
  const current = study.data.patterns[patternKey(unitNo, patternNo)]?.bookmarked === true;
  commit(withPatternBookmark(study.data, unitNo, patternNo, !current, Date.now()));
}

export function setPatternBookmark(unitNo: string, patternNo: string, bookmarked: boolean) {
  ensureStudyReady();
  commit(withPatternBookmark(study.data, unitNo, patternNo, bookmarked, Date.now()));
}

export function reviewPattern(unitNo: string, patternNo: string, result: 'remember' | 'relearn') {
  ensureStudyReady();
  commit(withReviewResult(study.data, unitNo, patternNo, result, Date.now()));
}

export function touchTarget(unitNo: string, patternNo: string) {
  ensureStudyReady();
  commit(withLastTarget(study.data, unitNo, patternNo, Date.now()));
}

export function recordQuizResult(
  unitNo: string,
  attempt: number,
  correct: number,
  total: number,
  wrongPatternNos: string[],
  mode: QuizMode
): string | null {
  ensureStudyReady();
  const now = Date.now();
  const record = createQuizRecord(unitNo, attempt, correct, total, wrongPatternNos, mode, now);
  if (!record) return null;
  const next = withQuizRecord(study.data, record);
  if (next === study.data) return null;
  commit(next);
  return record.id;
}

export function replaceStudyData(raw: StudyData) {
  ensureStudyReady();
  commit(sanitizeStudyData(raw));
}

export function resetStudy() {
  ensureStudyReady();
  commit(createEmptyStudyData());
}

export function createStudyExportJson(): string {
  ensureStudyReady();
  return createStudyExport(study.data, Date.now());
}

export function dismissStudyNotice() {
  study.notice = null;
}
