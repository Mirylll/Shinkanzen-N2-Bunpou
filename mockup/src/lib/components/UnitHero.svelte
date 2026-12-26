<script lang="ts">
  import {
    ArrowDown,
    BookOpen,
    Bookmark,
    CircleCheck,
    GraduationCap,
    Layers,
    NotebookPen,
    Quote,
    Search,
  } from '@lucide/svelte';
  import type { Unit } from '$lib/types';
  import { ROADMAP } from '$lib/data/catalog.generated';
  import { TOTAL_UNITS } from '$lib/data/meta';
  import { getPatternStatus, getUnitProgress } from '$lib/study';
  import { study } from '$lib/study.svelte';
  import { practiceHref } from '$lib/nav';

  let {
    unit,
    exampleCount,
    onOpenSearch,
  }: {
    unit: Unit;
    exampleCount: number;
    onOpenSearch: () => void;
  } = $props();

  const item = $derived(ROADMAP.find((row) => row.no === unit.no));
  const meta = $derived({
    vi: unit.nameVi || item?.nameVi || `Bài ${unit.no}`,
    ja: unit.nameJa || item?.nameJa || '',
  });
  const firstPatternNo = $derived(unit.patterns[0]?.no ?? '1');
  const tagCount = $derived(unit.patterns.filter((p) => p.tag).length);
  const progress = $derived(getUnitProgress(study.data, unit.no));
  const hasStudyData = $derived(
    progress.mastered > 0 || progress.learning > 0 || progress.bookmarked > 0
  );
  const resumePatternNo = $derived.by(() => {
    const last = study.data.lastTarget;
    if (last?.unitNo === unit.no && unit.patterns.some((p) => p.no === last.patternNo)) {
      return last.patternNo;
    }
    const next = unit.patterns.find(
      (pattern) => getPatternStatus(study.data, unit.no, pattern.no) !== 'mastered'
    );
    return next?.no ?? firstPatternNo;
  });
</script>

<section class="hero-card" aria-labelledby="unit-title">
  <div class="hero-grid"></div>
  <div class="hero-watermark" aria-hidden="true">{unit.no}</div>

  <div class="relative flex flex-col gap-6 md:flex-row md:items-stretch md:justify-between">
    <div class="min-w-0 flex-1">
      <div class="flex items-center gap-2">
        <span class="h-px w-6 bg-accent"></span>
        <span class="hero-kicker">Bài {unit.no} · Shinkanzen Master N2</span>
      </div>

      <h1 id="unit-title" class="hero-title mt-3 text-[clamp(2.15rem,4.8vw,3.2rem)]">
        {meta.vi}
      </h1>
      <p class="mt-1.5 font-jp-sans text-[0.95rem] font-semibold text-accent-deep" lang="ja">
        {meta.ja}
      </p>

      <p class="mt-2.5 max-w-[54ch] text-[0.93rem] leading-[1.75] text-ink-2">
        Bộ {unit.patterns.length} mẫu ngữ pháp JLPT N2 thuộc
        <span class="font-semibold text-ink">Phần {unit.part}</span> — kèm nghĩa tiếng Nhật, cách
        nối, lưu ý sử dụng và {exampleCount} ví dụ minh hoạ.
      </p>

      <div class="mt-5 flex flex-wrap gap-2">
        <span class="stat-chip">
          <BookOpen size={13} class="text-accent-deep" />
          <b>{unit.patterns.length}</b> mẫu ngữ pháp
        </span>
        <span class="stat-chip">
          <Quote size={13} class="text-blue" />
          <b>{exampleCount}</b> ví dụ
        </span>
        <span class="stat-chip">
          <Layers size={13} class="text-amber" />
          <b>{tagCount}</b> ghi chú văn phong
        </span>
        <span class="stat-chip stat-chip-progress">
          <CircleCheck size={13} class="text-accent-deep" />
          <b>{progress.mastered}/{progress.total}</b> mẫu đã nắm
        </span>
        {#if progress.bookmarked > 0}
          <span class="stat-chip">
            <Bookmark size={13} class="text-amber" />
            <b>{progress.bookmarked}</b> đánh dấu
          </span>
        {/if}
        <span class="stat-chip">
          <GraduationCap size={13} class="text-accent-deep" />
          Bài <b>{unit.no}</b> / {TOTAL_UNITS}
        </span>
      </div>

      <div class="hero-actions mt-6 flex flex-wrap items-center gap-2">
        <a href={`#pattern-${resumePatternNo}`} class="btn-primary">
          <BookOpen size={16} strokeWidth={2.2} />
          {hasStudyData ? 'Học tiếp' : 'Bắt đầu học'}
        </a>
        <button type="button" class="btn-ghost" onclick={onOpenSearch}>
          <Search size={15} strokeWidth={2.2} />
          Tra mẫu nhanh
          <span class="ml-1 hidden items-center gap-1 xl:inline-flex">
            <span class="kbd">Ctrl</span>
            <span class="kbd">K</span>
          </span>
        </button>
        <a href={practiceHref(unit.no)} class="hero-practice-btn">
          <NotebookPen size={15} strokeWidth={2.2} />
          Luyện tập
        </a>
      </div>
    </div>

    <div class="relative hidden shrink-0 items-start justify-end gap-3 pr-1 sm:flex md:w-[150px]">
      <div class="flex flex-col items-center gap-2">
        <div class="vertical-ja text-[1.55rem] leading-none" lang="ja">文法</div>
        <span
          class="whitespace-nowrap text-center font-display text-[0.8rem] font-semibold tracking-[0.04em] text-ink-3"
        >
          新完全マスター
        </span>
      </div>
      <div class="hero-seal" aria-hidden="true">
        <span lang="ja">文</span>
        <span lang="ja">法</span>
        <span class="hero-seal-n2">N2</span>
      </div>
    </div>
  </div>

  <a
    href={`#pattern-${resumePatternNo}`}
    class="absolute bottom-4 right-5 hidden h-8 w-8 items-center justify-center rounded-full border border-line bg-surface/80 text-ink-3 transition-colors hover:text-accent-deep sm:flex lg:hidden"
    aria-label="Xuống danh sách mẫu ngữ pháp"
  >
    <ArrowDown size={15} />
  </a>
</section>
