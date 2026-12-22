import { error } from '@sveltejs/kit';
import type { EntryGenerator, PageLoad } from './$types';
import { AVAILABLE_UNITS } from '$lib/data/catalog.generated';

export const entries: EntryGenerator = () => {
  return AVAILABLE_UNITS.map((unit) => ({ unit }));
};

export const load: PageLoad = ({ params }) => {
  if (!AVAILABLE_UNITS.includes(params.unit)) {
    error(404, 'Không tìm thấy bài học');
  }
  return { unitNo: params.unit };
};
