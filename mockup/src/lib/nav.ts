import { base } from '$app/paths';

/** Đường dẫn tới một bài: Bài 01 nằm ở trang chủ, các bài khác ở /bai/XX/. */
export function unitHref(no: string): string {
  return no === '01' ? `${base}/` : `${base}/bai/${no}/`;
}
