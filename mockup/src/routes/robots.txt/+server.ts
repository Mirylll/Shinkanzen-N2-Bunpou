import { canonicalUrl } from '$lib/seo';

export const prerender = true;
export const trailingSlash = 'never';

export const GET = () => {
  const body = `User-agent: *\nAllow: /\n\nSitemap: ${canonicalUrl('/sitemap.xml')}\n`;
  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
