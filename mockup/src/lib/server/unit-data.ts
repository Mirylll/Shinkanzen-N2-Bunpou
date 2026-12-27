import type { Unit } from '$lib/types';

type UnitFile = { unit?: Unit };

const unitFiles = import.meta.glob<UnitFile>('/static/data/unit*.json', {
  eager: true,
  import: 'default',
});

const UNITS = new Map<string, Unit>();
for (const [file, data] of Object.entries(unitFiles)) {
  const unit = data?.unit;
  if (unit?.no) UNITS.set(unit.no, unit);
}

/**
 * Đọc dữ liệu bài học đã export (`static/data/unitXX.json`) lúc build để
 * prerender nội dung bài vào HTML. Chỉ dùng trong server load / build.
 */
export function readStaticUnit(unitNo: string): Unit | null {
  return UNITS.get(unitNo) ?? null;
}
