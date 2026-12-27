import { base } from '$app/paths';
import { SITE_FULL_NAME, SITE_NAME, SITE_SUBTITLE } from '$lib/data/meta';

/** URL gốc nơi website được xuất bản (GitHub Pages project site). */
export const SITE_URL = 'https://mirylll.github.io/Shinkanzen-N2-Bunpou';
export const SITE_DISPLAY_NAME = 'Shinkanzen N2 Bunpou';
export const WEBSITE_ID = `${SITE_URL}/#website`;

export const OG_IMAGE_PATH = '/og/og-cover.png';
export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;
export const OG_IMAGE_ALT =
  'Shinkanzen N2 Bunpou — Ngữ pháp JLPT N2: 26 bài, 141 mẫu ngữ pháp, 423 ví dụ';

export function canonicalUrl(path = '/'): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${SITE_URL}${clean}`;
}

export function ogImageUrl(): string {
  return canonicalUrl(OG_IMAGE_PATH);
}

/** Đường dẫn tài nguyên tĩnh có tiền tố base (dùng cho manifest, icon, service worker). */
export function assetHref(path: string): string {
  const clean = path.startsWith('/') ? path.slice(1) : path;
  return `${base}/${clean}`;
}

export function websiteNode() {
  return {
    '@type': 'WebSite',
    '@id': WEBSITE_ID,
    url: `${SITE_URL}/`,
    name: SITE_DISPLAY_NAME,
    alternateName: `${SITE_NAME} · ${SITE_SUBTITLE}`,
    description:
      'Website tra cứu và học ngữ pháp JLPT N2 theo bộ Shinkanzen Master Bunpou N2: 26 bài, 141 mẫu ngữ pháp, 423 ví dụ, luyện tập và theo dõi tiến độ.',
    inLanguage: 'vi-VN',
    publisher: {
      '@type': 'Organization',
      name: SITE_DISPLAY_NAME,
      alternateName: SITE_FULL_NAME,
      url: `${SITE_URL}/`,
    },
  };
}

export function webPageNode(input: {
  path: string;
  title: string;
  description: string;
  type?: 'WebPage' | 'CollectionPage' | 'Quiz';
  breadcrumbId?: string;
}) {
  const url = canonicalUrl(input.path);
  return {
    '@type': input.type ?? 'WebPage',
    '@id': `${url}#webpage`,
    url,
    name: input.title,
    description: input.description,
    inLanguage: 'vi-VN',
    isPartOf: { '@id': WEBSITE_ID },
    ...(input.breadcrumbId ? { breadcrumb: { '@id': input.breadcrumbId } } : {}),
  };
}

export function breadcrumbNode(
  path: string,
  items: { name: string; path: string }[]
) {
  const url = canonicalUrl(path);
  return {
    '@type': 'BreadcrumbList',
    '@id': `${url}#breadcrumb`,
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: canonicalUrl(item.path),
    })),
  };
}

export function learningResourceNode(input: {
  path: string;
  name: string;
  description: string;
  position?: number;
  section?: string;
  breadcrumbId?: string;
}) {
  const url = canonicalUrl(input.path);
  return {
    '@type': 'LearningResource',
    '@id': `${url}#learning-resource`,
    url,
    name: input.name,
    description: input.description,
    inLanguage: 'vi-VN',
    learningResourceType: 'Bài học ngữ pháp',
    educationalLevel: 'JLPT N2',
    educationalAlignment: {
      '@type': 'AlignmentObject',
      alignmentType: 'educationalSubject',
      targetName: 'Ngữ pháp tiếng Nhật JLPT N2',
    },
    teaches: 'Ngữ pháp tiếng Nhật JLPT N2',
    isPartOf: input.section
      ? [
          { '@id': WEBSITE_ID },
          { '@type': 'CreativeWorkSeries', name: input.section },
        ]
      : { '@id': WEBSITE_ID },
    ...(input.position ? { position: input.position } : {}),
    ...(input.breadcrumbId ? { breadcrumb: { '@id': input.breadcrumbId } } : {}),
  };
}

export function quizNode(input: { path: string; name: string; description: string; unitNo: string }) {
  const url = canonicalUrl(input.path);
  return {
    '@type': 'Quiz',
    '@id': `${url}#quiz`,
    url,
    name: input.name,
    description: input.description,
    inLanguage: 'vi-VN',
    educationalLevel: 'JLPT N2',
    learningResourceType: 'Bài luyện tập trắc nghiệm',
    isPartOf: { '@id': WEBSITE_ID },
    about: {
      '@type': 'Thing',
      name: `Ngữ pháp JLPT N2 — Bài ${input.unitNo}`,
    },
  };
}

export function jsonLdGraph(nodes: unknown[]) {
  return { '@context': 'https://schema.org', '@graph': nodes };
}
