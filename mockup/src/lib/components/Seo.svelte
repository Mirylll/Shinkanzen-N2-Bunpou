<script lang="ts">
  import {
    canonicalUrl,
    OG_IMAGE_ALT,
    OG_IMAGE_HEIGHT,
    OG_IMAGE_WIDTH,
    ogImageUrl,
    SITE_DISPLAY_NAME,
  } from '$lib/seo';

  let {
    title,
    description,
    path = '/',
    type = 'website',
    imageAlt = OG_IMAGE_ALT,
    noindex = false,
    jsonLd = null,
  }: {
    title: string;
    description: string;
    path?: string;
    type?: 'website' | 'article';
    imageAlt?: string;
    noindex?: boolean;
    jsonLd?: unknown;
  } = $props();

  const canonical = $derived(canonicalUrl(path));
  const image = $derived(ogImageUrl());
  const jsonLdText = $derived(
    jsonLd ? JSON.stringify(jsonLd).replace(/</g, '\\u003c') : ''
  );
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />
  <link rel="canonical" href={canonical} />
  <meta
    name="robots"
    content={noindex
      ? 'noindex, nofollow'
      : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'}
  />

  <meta property="og:site_name" content={SITE_DISPLAY_NAME} />
  <meta property="og:locale" content="vi_VN" />
  <meta property="og:type" content={type} />
  <meta property="og:title" content={title} />
  <meta property="og:description" content={description} />
  <meta property="og:url" content={canonical} />
  <meta property="og:image" content={image} />
  <meta property="og:image:secure_url" content={image} />
  <meta property="og:image:type" content="image/png" />
  <meta property="og:image:width" content={String(OG_IMAGE_WIDTH)} />
  <meta property="og:image:height" content={String(OG_IMAGE_HEIGHT)} />
  <meta property="og:image:alt" content={imageAlt} />

  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content={title} />
  <meta name="twitter:description" content={description} />
  <meta name="twitter:image" content={image} />
  <meta name="twitter:image:alt" content={imageAlt} />

  {#if jsonLdText}
    {@html `<script type="application/ld+json">${jsonLdText}</script>`}
  {/if}
</svelte:head>
