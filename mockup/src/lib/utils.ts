export type InlineSegment = { text: string; strong: boolean };

/** Bỏ dấu tiếng Việt + đ→d để tìm kiếm không dấu. */
export function normalizeText(input: string): string {
  return String(input)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

export function stripMarkdown(input: string): string {
  return String(input).replace(/\*\*(.+?)\*\*/g, '$1').replace(/`/g, '').trim();
}

/** Tách **highlight** thành các đoạn để render bằng thẻ <strong>. */
export function parseInline(input: string): InlineSegment[] {
  const parts = String(input).split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
  return parts.map((part) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return { text: part.slice(2, -2), strong: true };
    }
    return { text: part, strong: false };
  });
}

const CIRCLED = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩'];

/** Số thứ tự dạng vòng tròn cho ví dụ (①②③…). */
export function circledNumber(index: number): string {
  return CIRCLED[index] ?? String(index + 1);
}
