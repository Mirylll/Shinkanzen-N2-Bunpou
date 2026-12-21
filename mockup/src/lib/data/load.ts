import { base } from '$app/paths';
import type { Unit } from '$lib/types';
import { DATA_VERSION } from './catalog.generated';

/** Tải dữ liệu một bài từ file tĩnh `static/data/unitXX.json` (có version chống cache cũ). */
export async function loadUnit(fetchFn: typeof fetch, no: string): Promise<Unit | null> {
  const res = await fetchFn(`${base}/data/unit${no}.json?v=${DATA_VERSION}`, {
    cache: 'no-cache',
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { unit?: Unit };
  return data.unit ?? null;
}
