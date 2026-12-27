import { error } from '@sveltejs/kit';
import type { EntryGenerator, PageServerLoad } from './$types';
import { AVAILABLE_UNITS } from '$lib/data/catalog.generated';
import { readStaticUnit } from '$lib/server/unit-data';

export const entries: EntryGenerator = () => {
  return AVAILABLE_UNITS.filter((no) => no !== '01').map((unit) => ({ unit }));
};

export const load: PageServerLoad = ({ params }) => {
  if (!AVAILABLE_UNITS.includes(params.unit)) {
    error(404, 'Không tìm thấy bài học');
  }
  const unit = readStaticUnit(params.unit);
  if (!unit) error(500, `Không tìm thấy dữ liệu Bài ${params.unit}`);
  return { unitNo: params.unit, unit };
};
