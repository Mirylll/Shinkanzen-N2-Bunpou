<script lang="ts">
  import { ArrowRight, ChartColumn, ChevronRight, CircleCheck, Sparkles } from '@lucide/svelte';
  import type { Part, RoadmapItem } from '$lib/types';
  import { AVAILABLE_UNITS } from '$lib/data/catalog.generated';
  import { getUnitProgress, summarizeStudy } from '$lib/study';
  import { study } from '$lib/study.svelte';
  import { continueStudyHref, progressHref, unitHref } from '$lib/nav';

  let {
    roadmap,
    parts,
    activeUnit,
    onNavigate,
  }: {
    roadmap: RoadmapItem[];
    parts: Part[];
    activeUnit: string | null;
    onNavigate?: () => void;
  } = $props();

  const availableSet = new Set(AVAILABLE_UNITS);
  const grouped = $derived(
    parts.map((part) => ({
      part,
      items: roadmap.filter((item) => item.part === part.id),
    }))
  );
  const summary = $derived(summarizeStudy(study.data, Date.now(), AVAILABLE_UNITS));
  const continueHref = $derived(continueStudyHref(study.data.lastTarget));
</script>

<div class="flex h-full flex-col">
  <div class="px-5 pb-4 pt-6">
    <div class="flex items-center justify-between gap-3">
      <span class="text-[10px] font-bold uppercase tracking-[0.2em] text-ink-3">
        Tiến độ học
      </span>
      <span class="font-display text-[11px] font-semibold text-accent-deep">
        {summary.percent}%
      </span>
    </div>
    <div
      class="mt-3 h-1.5 overflow-hidden rounded-full bg-paper-3"
      role="progressbar"
      aria-label="Tiến độ nắm mẫu ngữ pháp toàn khóa"
      aria-valuemin="0"
      aria-valuemax="100"
      aria-valuenow={summary.percent}
    >
      <div
        class="h-full rounded-full bg-accent transition-[width] duration-500"
        style="width: {summary.percent}%"
      ></div>
    </div>
    <p class="mt-2 text-[11px] leading-relaxed text-ink-3">
      Đã nắm <span class="font-semibold text-ink-2">{summary.mastered}</span>/{summary.totalPatterns} mẫu
      · <span class="font-semibold text-ink-2">{summary.completedUnits}</span>/{summary.totalUnits} bài xong
    </p>

    {#if summary.dueCount > 0}
      <a
        href={`${progressHref()}#on-tap`}
        class="sidebar-due-link"
        onclick={() => onNavigate?.()}
      >
        Cần ôn hôm nay ({summary.dueCount})
      </a>
    {/if}

    <div class="sidebar-quick-links">
      <a href={continueHref} class="sidebar-quick-link is-primary" onclick={() => onNavigate?.()}>
        <ArrowRight size={14} strokeWidth={2.2} aria-hidden="true" />
        Học tiếp
      </a>
      <a href={progressHref()} class="sidebar-quick-link" onclick={() => onNavigate?.()}>
        <ChartColumn size={14} strokeWidth={2.2} aria-hidden="true" />
        Tiến độ
      </a>
    </div>
  </div>

  <nav
    class="scroll-thin min-h-0 flex-1 space-y-1 overflow-y-auto px-3 pb-4"
    aria-label="Lộ trình bài học"
  >
    {#each grouped as group (group.part.id)}
      <div class="px-2 pb-1 pt-4 first:pt-1">
        <p class="part-kicker">Phần {group.part.id}</p>
        <p class="part-label" lang="ja">{group.part.titleJa}</p>
        <p class="part-sub">{group.part.titleVi}</p>
      </div>
      {#each group.items as item (item.no)}
        {@const unitProgress = getUnitProgress(study.data, item.no)}
        {#if item.no === activeUnit}
          <a
            href="#top"
            class="nav-item is-active"
            aria-current="page"
            onclick={() => onNavigate?.()}
          >
            <span class="nav-no">{item.no}</span>
            <span class="min-w-0 flex-1">
              <span class="nav-vi block leading-snug">{item.nameVi}</span>
              <span class="nav-ja block truncate" lang="ja">{item.nameJa}</span>
            </span>
            <span class="nav-item-end">
              {#if unitProgress.complete}
                <span class="nav-done" title="Đã hoàn thành bài">
                  <CircleCheck size={14} strokeWidth={2.2} aria-hidden="true" />
                  <span class="sr-only">Đã hoàn thành bài</span>
                </span>
              {:else if unitProgress.mastered > 0 || unitProgress.learning > 0}
                <span
                  class="nav-unit-progress"
                  aria-label={`${unitProgress.mastered}/${unitProgress.total} mẫu đã nắm`}
                >
                  {unitProgress.mastered}/{unitProgress.total}
                </span>
              {/if}
            </span>
          </a>
        {:else if availableSet.has(item.no)}
          <a
            href={unitHref(item.no)}
            class="nav-item is-available"
            aria-label={`Mở Bài ${item.no} — ${item.nameVi}`}
            onclick={() => onNavigate?.()}
          >
            <span class="nav-no">{item.no}</span>
            <span class="min-w-0 flex-1">
              <span class="nav-vi block leading-snug">{item.nameVi}</span>
              <span class="nav-ja block truncate" lang="ja">{item.nameJa}</span>
            </span>
            <span class="nav-item-end">
              {#if unitProgress.complete}
                <span class="nav-done" title="Đã hoàn thành bài">
                  <CircleCheck size={14} strokeWidth={2.2} aria-hidden="true" />
                  <span class="sr-only">Đã hoàn thành bài</span>
                </span>
              {:else if unitProgress.mastered > 0 || unitProgress.learning > 0}
                <span
                  class="nav-unit-progress"
                  aria-label={`${unitProgress.mastered}/${unitProgress.total} mẫu đã nắm`}
                >
                  {unitProgress.mastered}/{unitProgress.total}
                </span>
              {/if}
              <ChevronRight size={14} strokeWidth={2} class="shrink-0 text-ink-3" aria-hidden="true" />
            </span>
          </a>
        {:else}
          <div class="nav-item is-planned" aria-disabled="true" title="Bài này sắp ra mắt">
            <span class="nav-no">{item.no}</span>
            <span class="min-w-0 flex-1">
              <span class="nav-vi block leading-snug">{item.nameVi}</span>
              <span class="nav-ja block truncate" lang="ja">{item.nameJa}</span>
            </span>
            <span
              class="shrink-0 rounded-full border border-line px-1.5 py-0.5 text-[8px] font-semibold uppercase tracking-[0.08em] text-ink-3"
            >
              sắp có
            </span>
          </div>
        {/if}
      {/each}
    {/each}
  </nav>

  <div class="mt-auto p-4 pt-2">
    <div class="rounded-2xl border border-line bg-surface/65 p-3.5">
      <div
        class="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-accent-deep"
      >
        <Sparkles size={12} strokeWidth={2} />
        Mẹo tra nhanh
      </div>
      <p class="mt-1.5 text-[11px] leading-relaxed text-ink-3">
        Nhấn <span class="kbd">Ctrl</span> + <span class="kbd">K</span> để tra không dấu trên toàn
        bộ {summary.totalPatterns} mẫu ngữ pháp.
      </p>
    </div>
  </div>
</div>
