import { base } from '$app/paths';

/** Đường dẫn tới một bài: Bài 01 nằm ở trang chủ, các bài khác ở /bai/XX/. */
export function unitHref(no: string): string {
  return no === '01' ? `${base}/` : `${base}/bai/${no}/`;
}

/** Đường dẫn tới trang luyện tập JLPT của một bài. */
export function practiceHref(no: string): string {
  return `${base}/bai/${no}/luyen-tap/`;
}

/** Đường dẫn tới một thẻ mẫu ngữ pháp trong bài. */
export function patternHref(no: string, patternNo: string): string {
  return `${unitHref(no)}#pattern-${patternNo}`;
}

/** Trang theo dõi tiến độ học tập. */
export function progressHref(): string {
  return `${base}/tien-do/`;
}

/** Mở bài luyện tập ở chế độ ôn lại các mẫu làm sai. */
export function reviewPracticeHref(no: string, patternNos: readonly string[]): string {
  const unique = [...new Set(patternNos.filter(Boolean))];
  if (!unique.length) return practiceHref(no);
  return `${practiceHref(no)}?mau=${unique.map((patternNo) => encodeURIComponent(patternNo)).join(',')}`;
}

/** Vị trí học tiếp: lần gần nhất nếu có, nếu chưa có thì bắt đầu từ Bài 01. */
export function continueStudyHref(
  target?: { unitNo: string; patternNo: string } | null
): string {
  return target ? patternHref(target.unitNo, target.patternNo) : unitHref('01');
}
