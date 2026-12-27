<script lang="ts">
  import '../app.css';
  import { onMount, tick } from 'svelte';
  import { afterNavigate, goto } from '$app/navigation';
  import { base } from '$app/paths';
  import { page } from '$app/state';
  import { ArrowUp, X } from '@lucide/svelte';
  import AppHeader from '$lib/components/AppHeader.svelte';
  import SidebarNav from '$lib/components/SidebarNav.svelte';
  import type SearchDialogComponent from '$lib/components/SearchDialog.svelte';
  import { PARTS, ROADMAP } from '$lib/data/catalog.generated';
  import { unitHref } from '$lib/nav';
  import { initSpeech, stopSpeech } from '$lib/speech.svelte';
  import { initStudy } from '$lib/study.svelte';
  import {
    initReadingPrefs,
    openSearch,
    queueTarget,
    toggleTheme,
    ui,
  } from '$lib/state.svelte';

  let { children } = $props();

  const activeUnit = $derived(
    page.params.unit ?? (page.url.pathname === `${base}/` ? '01' : null)
  );

  let scrollProgress = $state(0);
  let showTop = $state(false);
  let drawerEl = $state<HTMLDivElement | null>(null);
  let drawerOpener: HTMLElement | null = null;
  let routeAnnouncement = $state('');
  let wasDrawerOpen = false;

  // SearchDialog (kèm MiniSearch + bits-ui Dialog) được tải lazy khi cần,
  // để không nằm trong bundle khởi động của mọi trang.
  let SearchDialogComp = $state<typeof SearchDialogComponent | null>(null);
  let searchDialogLoading = false;

  function loadSearchDialog() {
    if (SearchDialogComp || searchDialogLoading) return;
    searchDialogLoading = true;
    void import('$lib/components/SearchDialog.svelte')
      .then((mod) => {
        SearchDialogComp = mod.default;
      })
      .finally(() => {
        searchDialogLoading = false;
      });
  }

  $effect(() => {
    if (ui.searchOpen) loadSearchDialog();
  });

  function handleScroll() {
    const doc = document.documentElement;
    const max = doc.scrollHeight - window.innerHeight;
    scrollProgress = max > 0 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : 0;
    showTop = window.scrollY > 700;
  }

  function getDrawerFocusable(): HTMLElement[] {
    if (!drawerEl) return [];
    return Array.from(
      drawerEl.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    ).filter((el) => el.getClientRects().length > 0);
  }

  function closeDrawer(restoreFocus = true) {
    if (!ui.drawerOpen) return;
    ui.drawerOpen = false;
    if (restoreFocus) {
      const opener = drawerOpener ?? document.querySelector<HTMLElement>('.drawer-trigger');
      void tick().then(() => opener?.focus());
    }
  }

  function handleDrawerKeydown(event: KeyboardEvent) {
    if (!drawerEl) return;
    const focusable = getDrawerFocusable();
    if (!focusable.length) {
      event.preventDefault();
      drawerEl.focus();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;
    if (!drawerEl.contains(active)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
      return;
    }
    if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  async function handleSearchSelect(unitNo: string, patternNo: string) {
    ui.searchOpen = false;
    ui.drawerOpen = false;
    queueTarget(unitNo, patternNo);
    if (unitNo !== activeUnit) {
      await goto(unitHref(unitNo), { noScroll: true });
    }
  }

  function handleWindowKeydown(event: KeyboardEvent) {
    const key = event.key.toLowerCase();
    if ((event.ctrlKey || event.metaKey) && key === 'k') {
      event.preventDefault();
      openSearch();
      return;
    }
    if (event.key === 'Escape' && ui.drawerOpen) {
      closeDrawer(true);
      return;
    }
    if (event.key === 'Tab' && ui.drawerOpen) {
      handleDrawerKeydown(event);
      return;
    }
    if (event.key === '/' && !ui.searchOpen && !ui.drawerOpen) {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      const typing =
        tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable;
      if (!typing) {
        event.preventDefault();
        openSearch();
      }
    }
  }

  function scrollToTop() {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  }

  onMount(() => {
    initReadingPrefs();
    initStudy();
    initSpeech();
    handleScroll();

    if ('serviceWorker' in navigator && import.meta.env.PROD) {
      const register = () => {
        navigator.serviceWorker
          .register(`${base}/sw.js`, { scope: `${base}/` })
          .catch(() => {
            /* bỏ qua nếu trình duyệt chặn service worker */
          });
      };
      if (document.readyState === 'complete') register();
      else window.addEventListener('load', register, { once: true });
    }
  });

  afterNavigate(() => {
    ui.drawerOpen = false;
    wasDrawerOpen = false;
    stopSpeech();
    requestAnimationFrame(handleScroll);
    void tick().then(() => {
      routeAnnouncement = document.title;
    });
  });

  $effect(() => {
    if (typeof document === 'undefined') return;
    const body = document.body;
    const previous = body.style.overflow;
    if (ui.drawerOpen) {
      body.style.overflow = 'hidden';
      if (!wasDrawerOpen) {
        wasDrawerOpen = true;
        const active = document.activeElement;
        drawerOpener =
          active instanceof HTMLElement && active !== document.body
            ? active
            : document.querySelector<HTMLElement>('.drawer-trigger');
        void tick().then(() => {
          if (!ui.drawerOpen || !drawerEl) return;
          const first = getDrawerFocusable()[0];
          (first ?? drawerEl).focus();
        });
      }
    } else {
      wasDrawerOpen = false;
    }
    return () => {
      body.style.overflow = previous;
    };
  });
</script>

<svelte:head>
  <link rel="manifest" href={`${base}/manifest.webmanifest`} />
  <link rel="apple-touch-icon" sizes="180x180" href={`${base}/icons/apple-touch-icon.png`} />
  <link rel="icon" type="image/png" sizes="32x32" href={`${base}/icons/favicon-32.png`} />
  <meta name="theme-color" content="#f4f6f9" media="(prefers-color-scheme: light)" />
  <meta name="theme-color" content="#0b1120" media="(prefers-color-scheme: dark)" />
  <meta name="apple-mobile-web-app-title" content="Shinkanzen N2" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
</svelte:head>

<svelte:window onscroll={handleScroll} onkeydown={handleWindowKeydown} />

<a class="skip-link" href="#main-content">Bỏ qua đến nội dung chính</a>
<div class="sr-only" role="status" aria-live="polite" aria-atomic="true">{routeAnnouncement}</div>

<div class="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[2px]" aria-hidden="true">
  <div
    class="h-full bg-accent transition-[width] duration-150 ease-out"
    style={`width: ${scrollProgress}%`}
  ></div>
</div>

<div class="min-h-screen">
  <AppHeader
    theme={ui.theme}
    menuOpen={ui.drawerOpen}
    onOpenSearch={openSearch}
    onPrefetchSearch={loadSearchDialog}
    onOpenMenu={() => (ui.drawerOpen = true)}
    onToggleTheme={toggleTheme}
  />

  <div class="mx-auto flex w-full max-w-[1440px]">
    <aside
      class="sticky top-16 hidden h-[calc(100vh-4rem)] w-[292px] shrink-0 border-r border-line/70 bg-paper-2/35 lg:block"
      aria-label="Lộ trình bài học"
    >
      <SidebarNav
        roadmap={ROADMAP}
        parts={PARTS}
        activeUnit={activeUnit}
        onNavigate={undefined}
      />
    </aside>

    <main
      id="main-content"
      tabindex="-1"
      class="min-w-0 flex-1 px-3 py-6 focus:outline-none sm:px-6 sm:py-8 lg:px-10 lg:py-9"
    >
      <div id="top" class="mx-auto w-full max-w-[900px]">
        {@render children()}
      </div>
    </main>
  </div>
</div>

{#if SearchDialogComp}
  <SearchDialogComp bind:open={ui.searchOpen} onSelect={handleSearchSelect} />
{/if}

{#if ui.drawerOpen}
  <button
    type="button"
    class="drawer-backdrop"
    aria-label="Đóng lộ trình bài học"
    tabindex="-1"
    onclick={() => closeDrawer(true)}
  ></button>
  <div
    id="mobile-drawer"
    class="drawer"
    role="dialog"
    aria-modal="true"
    aria-labelledby="drawer-title"
    tabindex="-1"
    bind:this={drawerEl}
  >
    <div class="flex h-16 items-center justify-between border-b border-line/70 px-4">
      <div class="flex items-center gap-2.5">
        <span class="seal seal-sm" aria-hidden="true">文</span>
        <div>
          <p
            id="drawer-title"
            class="font-display text-[0.98rem] font-semibold leading-tight text-ink"
          >
            Lộ trình học
          </p>
          <p class="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-3">
            Shinkanzen N2 · 26 bài
          </p>
        </div>
      </div>
      <button
        type="button"
        class="icon-btn px-0"
        aria-label="Đóng lộ trình"
        onclick={() => closeDrawer(true)}
      >
        <X size={18} />
      </button>
    </div>
    <div class="h-[calc(100%-4rem)]">
      <SidebarNav
        roadmap={ROADMAP}
        parts={PARTS}
        activeUnit={activeUnit}
        onNavigate={() => closeDrawer(false)}
      />
    </div>
  </div>
{/if}

{#if showTop}
  <button
    type="button"
    class="to-top"
    onclick={scrollToTop}
    aria-label="Lên đầu trang"
    title="Lên đầu trang"
  >
    <ArrowUp size={18} strokeWidth={2.2} />
  </button>
{/if}
