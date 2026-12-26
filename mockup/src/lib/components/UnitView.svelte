<script lang="ts">
  import { onMount } from 'svelte';
  import { replaceState } from '$app/navigation';
  import { Minus, Plus, Type } from '@lucide/svelte';
  import type { Unit } from '$lib/types';
  import { ROADMAP } from '$lib/data/catalog.generated';
  import { TOTAL_PATTERNS, TOTAL_UNITS } from '$lib/data/meta';
  import { openSearch, stepScale, ui } from '$lib/state.svelte';
  import { getPatternStatus } from '$lib/study';
  import { initStudy, study, touchTarget } from '$lib/study.svelte';
  import UnitHero from './UnitHero.svelte';
  import GrammarCard from './GrammarCard.svelte';

  let { unit }: { unit: Unit } = $props();

  const patterns = $derived(unit.patterns);
  const item = $derived(ROADMAP.find((row) => row.no === unit.no));
  const meta = $derived({
    vi: unit.nameVi || item?.nameVi || `Bài ${unit.no}`,
    ja: unit.nameJa || item?.nameJa || '',
  });

  const exampleCount = $derived(
    patterns.reduce((total, pattern) => total + pattern.examples.length, 0)
  );

  const jumpRanges = $derived.by(() => {
    const ranges: { from: number; to: number; targetNo: string }[] = [];
    for (let index = 0; index < patterns.length; index += 3) {
      const chunk = patterns.slice(index, index + 3);
      ranges.push({
        from: Number(chunk[0].no),
        to: Number(chunk[chunk.length - 1].no),
        targetNo: chunk[0].no,
      });
    }
    return ranges;
  });

  let targetNo = $state<string | null>(null);
  let flashTimer: ReturnType<typeof setTimeout> | undefined;

  function scrollToPattern(no: string, updateHash = true) {
    const el = document.getElementById(`pattern-${no}`);
    if (!el) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    targetNo = no;
    touchTarget(unit.no, no);
    if (flashTimer) clearTimeout(flashTimer);
    flashTimer = setTimeout(() => {
      if (targetNo === no) targetNo = null;
    }, 3000);
    if (updateHash) {
      try {
        replaceState(`#pattern-${no}`, history.state);
      } catch {
        /* bỏ qua */
      }
    }
  }

  $effect(() => {
    const target = ui.pendingTarget;
    if (!target || target.unitNo !== unit.no) return;
    ui.pendingTarget = null;
    requestAnimationFrame(() => scrollToPattern(target.patternNo));
  });

  onMount(() => {
    initStudy();
    const matchHash = (): string | null => {
      const match = window.location.hash.match(/^#pattern-(\d+)$/);
      return match && patterns.some((pattern) => pattern.no === match[1]) ? match[1] : null;
    };
    const pendingSameUnit = ui.pendingTarget?.unitNo === unit.no;
    let hashTimer: ReturnType<typeof setTimeout> | undefined;
    const initialHash = matchHash();
    if (initialHash) {
      hashTimer = setTimeout(() => scrollToPattern(initialHash, false), 120);
    } else if (!pendingSameUnit) {
      const last = study.data.lastTarget;
      const resumeNo =
        last?.unitNo === unit.no && patterns.some((pattern) => pattern.no === last.patternNo)
          ? last.patternNo
          : (patterns.find(
              (pattern) => getPatternStatus(study.data, unit.no, pattern.no) !== 'mastered'
            )?.no ?? patterns[0]?.no);
      if (resumeNo) touchTarget(unit.no, resumeNo);
    }

    function handleHashChange() {
      const no = matchHash();
      if (no) scrollToPattern(no, false);
    }
    window.addEventListener('hashchange', handleHashChange);

    return () => {
      window.removeEventListener('hashchange', handleHashChange);
      if (hashTimer) clearTimeout(hashTimer);
      if (flashTimer) clearTimeout(flashTimer);
    };
  });
</script>

<UnitHero {unit} {exampleCount} onOpenSearch={openSearch} />

<section class="mt-8 sm:mt-10" aria-labelledby="list-title">
  <div class="flex flex-wrap items-end justify-between gap-3">
    <div>
      <p class="text-[10px] font-bold uppercase tracking-[0.2em] text-accent-deep">Ngữ pháp</p>
      <h2
        id="list-title"
        class="mt-1 font-display text-[1.55rem] font-semibold tracking-[-0.02em] text-ink"
      >
        Danh sách {patterns.length} mẫu
      </h2>
    </div>

    <div class="flex items-center gap-1.5" role="group" aria-label="Cỡ chữ">
      <span class="mr-1 hidden items-center gap-1 text-[11px] font-medium text-ink-3 sm:flex">
        <Type size={13} />
        Cỡ chữ
      </span>
      <button
        type="button"
        class="font-step-btn"
        onclick={() => stepScale(-0.05)}
        disabled={ui.scale <= 0.9}
        aria-label="Giảm cỡ chữ"
        title="Giảm cỡ chữ"
      >
        <Minus size={13} />
      </button>
      <span class="min-w-[2.6rem] text-center text-[11px] font-semibold tabular-nums text-ink-2">
        {Math.round(ui.scale * 100)}%
      </span>
      <button
        type="button"
        class="font-step-btn"
        onclick={() => stepScale(0.05)}
        disabled={ui.scale >= 1.25}
        aria-label="Tăng cỡ chữ"
        title="Tăng cỡ chữ"
      >
        <Plus size={13} />
      </button>
    </div>
  </div>

  <div class="mt-4">
    <div
      class="mb-1.5 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-3"
    >
      <span>Nhảy nhanh</span>
      <span class="h-px flex-1 bg-line-soft"></span>
    </div>
    <div
      class="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0"
    >
      {#each jumpRanges as range (range.from)}
        <button
          type="button"
          class="jump-chip"
          onclick={() => scrollToPattern(range.targetNo)}
          aria-label={range.from === range.to
            ? `Đi đến mẫu ${range.from}`
            : `Đi đến mẫu ${range.from}–${range.to}`}
        >
          {range.from === range.to ? range.from : `${range.from}–${range.to}`}
        </button>
      {/each}
    </div>
  </div>

  <div class="mt-5 space-y-4 sm:space-y-5">
    {#each patterns as pattern, index (pattern.no)}
      <GrammarCard unitNo={unit.no} {pattern} index={index} flashing={targetNo === pattern.no} />
    {/each}
  </div>
</section>

<footer
  class="mt-10 flex flex-col items-center gap-1.5 border-t border-line/70 pb-6 pt-6 text-center text-[11px] leading-relaxed text-ink-3"
>
  <p>
    Dữ liệu biên soạn theo
    <span class="font-medium text-ink-2">新完全マスター文法 N2</span>
    · Shinkanzen Master Bunpou N2
  </p>
  <p>
    JLPT N2 · 文法 {patterns.length} mẫu · {TOTAL_PATTERNS} mẫu toàn bộ {TOTAL_UNITS} bài
  </p>
</footer>

<svelte:head>
  <meta
    name="description"
    content={`Bài ${unit.no} ${meta.vi} (${meta.ja}): ${patterns.length} mẫu ngữ pháp JLPT N2 kèm nghĩa, cách nối, lưu ý và ${exampleCount} ví dụ.`}
  />
</svelte:head>
