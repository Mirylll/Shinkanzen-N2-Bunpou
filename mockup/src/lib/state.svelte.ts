export type Theme = 'light' | 'dark';

export type Target = {
  unitNo: string;
  patternNo: string;
  seq: number;
};

/** Trạng thái UI dùng chung giữa layout và các trang bài học. */
export const ui = $state({
  theme: 'light' as Theme,
  scale: 1,
  searchOpen: false,
  drawerOpen: false,
  pendingTarget: null as Target | null,
  targetSeq: 0,
});

export function initReadingPrefs() {
  if (typeof document === 'undefined') return;
  ui.theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  try {
    const savedScale = Number(localStorage.getItem('sk-scale'));
    if (Number.isFinite(savedScale) && savedScale >= 0.9 && savedScale <= 1.25) {
      ui.scale = Math.round(savedScale * 100) / 100;
    }
  } catch {
    /* bỏ qua khi trình duyệt chặn localStorage */
  }
  document.documentElement.style.setProperty('--reading-scale', String(ui.scale));
}

export function toggleTheme() {
  const next: Theme = ui.theme === 'dark' ? 'light' : 'dark';
  ui.theme = next;
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem('sk-theme', next);
  } catch {
    /* bỏ qua */
  }
}

export function stepScale(delta: number) {
  const next = Math.round(Math.min(1.25, Math.max(0.9, ui.scale + delta)) * 100) / 100;
  ui.scale = next;
  document.documentElement.style.setProperty('--reading-scale', String(next));
  try {
    localStorage.setItem('sk-scale', String(next));
  } catch {
    /* bỏ qua */
  }
}

export function openSearch() {
  ui.drawerOpen = false;
  ui.searchOpen = true;
}

export function queueTarget(unitNo: string, patternNo: string) {
  ui.targetSeq += 1;
  ui.pendingTarget = { unitNo, patternNo, seq: ui.targetSeq };
}
