export type FuriganaSegment = {
  text: string;
  reading?: string;
};

export type GrammarExample = {
  ja: string;
  vi: string;
  furigana?: FuriganaSegment[];
};

export type GrammarPattern = {
  no: string;
  pattern: string;
  tag: string;
  meaningJa: string;
  meaningVi: string;
  connection: string;
  note: string;
  examples: GrammarExample[];
};

export type Unit = {
  no: string;
  nameVi: string;
  nameJa: string;
  part: string;
  patterns: GrammarPattern[];
};

export type Part = {
  id: string;
  titleJa: string;
  titleVi: string;
  label: string;
};

export type RoadmapItem = {
  no: string;
  name: string;
  nameVi: string;
  nameJa: string;
  part: string;
  start: string;
  end: string;
  count: number;
};

/** Một tài liệu trong `static/data/search-index.json` (chỉ chứa dữ liệu cần cho tìm kiếm). */
export type SearchDoc = {
  id: string;
  unitNo: string;
  no: string;
  pattern: string;
  tag: string;
  meaningJa: string;
  meaningVi: string;
  connection: string;
  searchVi: string;
  searchJa: string;
};
