<script lang="ts">
  import { Menu, Moon, NotebookPen, Search, Sun } from '@lucide/svelte';
  import { SITE_NAME, SITE_SUBTITLE } from '$lib/data/meta';
  import { unitHref } from '$lib/nav';

  let {
    theme,
    practiceHref,
    onOpenSearch,
    onPrefetchSearch,
    onOpenMenu,
    onToggleTheme,
  }: {
    theme: 'light' | 'dark';
    practiceHref: string;
    onOpenSearch: () => void;
    onPrefetchSearch?: () => void;
    onOpenMenu: () => void;
    onToggleTheme: () => void;
  } = $props();
</script>

<header
  class="sticky top-0 z-40 border-b border-line/70 bg-paper/85 backdrop-blur-xl supports-[backdrop-filter]:bg-paper/75"
>
  <div class="mx-auto flex h-16 max-w-[1440px] items-center gap-2.5 px-3 sm:gap-3 sm:px-5 lg:px-7">
    <button
      type="button"
      class="icon-btn px-0 lg:hidden"
      aria-label="Mở lộ trình bài học"
      onclick={onOpenMenu}
    >
      <Menu size={18} strokeWidth={2} />
    </button>

    <a
      href={unitHref('01')}
      class="flex min-w-0 items-center gap-2.5 md:shrink-0"
      aria-label="{SITE_NAME} — về trang chủ Bài 01"
    >
      <span class="seal seal-sm" aria-hidden="true">文</span>
      <span class="min-w-0">
        <span
          class="block truncate font-display text-[0.9rem] font-semibold leading-tight tracking-[-0.01em] text-ink sm:text-[1.02rem]"
        >
          {SITE_NAME}
        </span>
        <span
          class="block truncate text-[8.5px] font-semibold uppercase tracking-[0.13em] text-ink-3 sm:text-[9.5px] sm:tracking-[0.16em]"
        >
          {SITE_SUBTITLE}
        </span>
      </span>
    </a>

    <div class="mx-auto hidden min-w-0 max-w-[540px] flex-1 items-center gap-2 md:flex">
      <div class="min-w-0 flex-1">
        <button
          type="button"
          class="search-trigger"
          onclick={onOpenSearch}
          onpointerenter={() => onPrefetchSearch?.()}
          onfocus={() => onPrefetchSearch?.()}
          aria-label="Mở bảng tìm kiếm mẫu ngữ pháp"
        >
          <Search size={16} strokeWidth={2} class="shrink-0 text-ink-3" />
          <span class="flex-1 truncate text-left">Tra mẫu, nghĩa, cách nối, không dấu…</span>
          <span class="hidden items-center gap-1 sm:flex">
            <span class="kbd">Ctrl</span>
            <span class="kbd">K</span>
          </span>
        </button>
      </div>
      <a
        href={practiceHref}
        class="inline-flex h-[2.45rem] shrink-0 items-center gap-1.5 rounded-full border border-accent/40 bg-accent-soft/50 px-3 text-[0.78rem] font-semibold text-accent-text transition-colors hover:border-accent hover:bg-accent-soft"
        aria-label="Luyện tập JLPT cho bài đang mở"
        title="Luyện tập JLPT"
      >
        <NotebookPen size={15} strokeWidth={2.2} />
        <span class="hidden lg:inline">Luyện tập</span>
      </a>
    </div>

    <div class="ml-auto flex shrink-0 items-center gap-2 md:ml-0">
      <button
        type="button"
        class="icon-btn px-0 md:hidden"
        onclick={onOpenSearch}
        onpointerenter={() => onPrefetchSearch?.()}
        onfocus={() => onPrefetchSearch?.()}
        aria-label="Tìm kiếm mẫu ngữ pháp"
      >
        <Search size={18} strokeWidth={2} />
      </button>
      <a
        href={practiceHref}
        class="icon-btn px-0 md:hidden"
        aria-label="Luyện tập JLPT cho bài đang mở"
        title="Luyện tập JLPT"
      >
        <NotebookPen size={18} strokeWidth={2} />
      </a>
      <button
        type="button"
        class="icon-btn"
        onclick={onToggleTheme}
        aria-label={theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
        title={theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
      >
        {#if theme === 'dark'}
          <Sun size={16} strokeWidth={2} class="text-amber" />
        {:else}
          <Moon size={16} strokeWidth={2} class="text-blue" />
        {/if}
        <span class="hidden sm:inline">{theme === 'dark' ? 'Sáng' : 'Tối'}</span>
      </button>
    </div>
  </div>
</header>
