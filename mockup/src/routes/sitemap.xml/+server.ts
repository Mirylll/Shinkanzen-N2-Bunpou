import { AVAILABLE_UNITS } from '$lib/data/catalog.generated';
import { canonicalUrl } from '$lib/seo';

export const prerender = true;
export const trailingSlash = 'never';

const PATHS: { path: string; changefreq: string; priority: string }[] = [
  { path: '/', changefreq: 'weekly', priority: '1.0' },
  ...AVAILABLE_UNITS.filter((no) => no !== '01').map((no) => ({
    path: `/bai/${no}/`,
    changefreq: 'monthly',
    priority: '0.8',
  })),
  ...AVAILABLE_UNITS.map((no) => ({
    path: `/bai/${no}/luyen-tap/`,
    changefreq: 'monthly',
    priority: '0.6',
  })),
  { path: '/tien-do/', changefreq: 'monthly', priority: '0.4' },
];

export const GET = () => {
  const urls = PATHS.map(
    (entry) =>
      `  <url>\n    <loc>${canonicalUrl(entry.path)}</loc>\n    <changefreq>${entry.changefreq}</changefreq>\n    <priority>${entry.priority}</priority>\n  </url>`
  ).join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
