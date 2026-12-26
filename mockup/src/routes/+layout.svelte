<script lang="ts">
  import '../app.css';
  import { onMount } from 'svelte';
  import { afterNavigate, goto } from '$app/navigation';
  import { base } from '$app/paths';
  import { page } from '$app/state';
  import { ArrowUp, X } from '@lucide/svelte';
  import AppHeader from '$lib/components/AppHeader.svelte';
  import SidebarNav from '$lib/components/SidebarNav.svelte';
  import type SearchDialogComponent from '$lib/components/SearchDialog.svelte';
  import { PARTS, ROADMAP } from '$lib/data/catalog.generated';
  import { unitHref } from '$lib/nav';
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
  const activePatternsCount = $derived(page.data?.unit?.patterns.length ?? 0);

  let scrollProgress = $state(0);
  let showTop = $state(false);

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

  function closeDrawer() {
    ui.drawerOpen = false;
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
      ui.drawerOpen = false;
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

  onMount(() => {
    initReadingPrefs();
    initStudy();
    handleScroll();
  });

  afterNavigate(() => {
    ui.drawerOpen = false;
    requestAnimationFrame(handleScroll);
  });

  $effect(() => {
    if (typeof document === 'undefined') return;
    const body = document.body;
    const previous = body.style.overflow;
    if (ui.drawerOpen) body.style.overflow = 'hidden';
    return () => {
      body.style.overflow = previous;
    };
  });
</script>

<svelte:window onscroll={handleScroll} onkeydown={handleWindowKeydown} />

<div class="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[2px]" aria-hidden="true">
  <div
    class="h-full bg-accent transition-[width] duration-150 ease-out"
    style={`width: ${scrollProgress}%`}
  ></div>
</div>

<div class="min-h-screen">
  <AppHeader
    theme={ui.theme}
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

    <main class="min-w-0 flex-1 px-3 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-9">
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
    onclick={closeDrawer}
  ></button>
  <div class="drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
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
      <button type="button" class="icon-btn px-0" aria-label="Đóng lộ trình" onclick={closeDrawer}>
        <X size={18} />
      </button>
    </div>
    <div class="h-[calc(100%-4rem)]">
      <SidebarNav
        roadmap={ROADMAP}
        parts={PARTS}
        activeUnit={activeUnit}
        onNavigate={closeDrawer}
      />
    </div>
  </div>
{/if}

{#if showTop}
  <button
    type="button"
    class="to-top"
    onclick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
    aria-label="Lên đầu trang"
    title="Lên đầu trang"
  >
    <ArrowUp size={18} strokeWidth={2.2} />
  </button>
{/if}
