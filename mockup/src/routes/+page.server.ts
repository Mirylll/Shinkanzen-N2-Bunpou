import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { readStaticUnit } from '$lib/server/unit-data';

export const load: PageServerLoad = () => {
  const unit = readStaticUnit('01');
  if (!unit) error(500, 'Không tìm thấy dữ liệu Bài 01');
  return { unit };
};
