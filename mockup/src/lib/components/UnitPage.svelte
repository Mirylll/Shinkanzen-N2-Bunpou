<script lang="ts">
  import { RotateCcw } from '@lucide/svelte';
  import type { Unit } from '$lib/types';
  import { loadUnit } from '$lib/data/load';
  import { ROADMAP } from '$lib/data/catalog.generated';
  import { unitHref } from '$lib/nav';
  import UnitView from './UnitView.svelte';

  let { unitNo }: { unitNo: string } = $props();

  let unit = $state.raw<Unit | null>(null);
  let loading = $state(true);
  let failed = $state(false);
  let attempt = $state(0);

  const meta = $derived.by(() => {
    const row = ROADMAP.find((r) => r.no === unitNo);
    return { vi: row?.nameVi ?? `Bài ${unitNo}`, ja: row?.nameJa ?? '' };
  });

  $effect(() => {
    const no = unitNo;
    void attempt;
    let cancelled = false;
    loading = true;
    failed = false;
    unit = null;

    loadUnit(fetch, no)
      .then((loaded) => {
        if (cancelled) return;
        if (loaded) unit = loaded;
        else failed = true;
      })
      .catch(() => {
        if (!cancelled) failed = true;
      })
      .finally(() => {
        if (!cancelled) loading = false;
      });

    return () => {
      cancelled = true;
    };
  });

  function retry() {
    attempt += 1;
  }
</script>

<svelte:head>
  <title>Shinkanzen N2 · Bài {unitNo} — {meta.vi}</title>
</svelte:head>

{#if unit}
  <UnitView {unit} />
{:else if failed}
  <section class="hero-card" aria-labelledby="unit-error-title">
    <div class="hero-grid"></div>
    <div class="relative">
      <div class="flex items-center gap-2">
        <span class="h-px w-6 bg-accent"></span>
        <span class="hero-kicker">Bài {unitNo} · Shinkanzen Master N2</span>
      </div>
      <h1 id="unit-error-title" class="hero-title mt-3 text-[clamp(2rem,4.5vw,3rem)]">
        Không tải được dữ liệu
      </h1>
      <p class="mt-3 max-w-[48ch] text-[0.93rem] leading-[1.75] text-ink-2">
        Không thể tải nội dung Bài {unitNo} — {meta.vi}. Có thể kết nối mạng bị ngắt hoặc tệp dữ
        liệu chưa được tải. Bạn thử lại nhé.
      </p>
      <div class="mt-5 flex flex-wrap items-center gap-2.5">
        <button type="button" class="btn-primary" onclick={retry}>
          <RotateCcw size={15} strokeWidth={2.2} />
          Thử lại
        </button>
        <a href={unitHref('01')} class="btn-ghost">Về Bài 01</a>
      </div>
    </div>
  </section>
{:else}
  <div aria-busy={loading} aria-live="polite" aria-label={`Đang tải Bài ${unitNo} — ${meta.vi}`}>
    <section class="hero-card">
      <div class="hero-grid"></div>
      <div class="relative" aria-hidden="true">
        <div class="flex items-center gap-2">
          <span class="h-px w-6 bg-accent"></span>
          <span class="hero-kicker">Bài {unitNo} · Shinkanzen Master N2</span>
        </div>
        <div class="mt-4 h-11 w-2/3 max-w-[26rem] animate-pulse rounded-xl bg-paper-3"></div>
        <div class="mt-4 h-4 w-full max-w-[34rem] animate-pulse rounded bg-paper-3/80"></div>
        <div class="mt-2 h-4 w-4/5 max-w-[28rem] animate-pulse rounded bg-paper-3/70"></div>
        <div class="mt-5 flex flex-wrap gap-2">
          {#each [0, 1, 2, 3] as n (n)}
            <div class="h-8 w-24 animate-pulse rounded-full bg-paper-3/80"></div>
          {/each}
        </div>
        <div class="mt-6 flex flex-wrap gap-2.5">
          <div class="h-10 w-36 animate-pulse rounded-full bg-paper-3"></div>
          <div class="h-10 w-40 animate-pulse rounded-full bg-paper-3/70"></div>
        </div>
      </div>
    </section>

    <div
      class="mt-8 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-3"
    >
      <span class="h-1.5 w-1.5 animate-pulse rounded-full bg-accent"></span>
      Đang tải nội dung Bài {unitNo} — {meta.vi}…
    </div>

    <div class="mt-5 space-y-4 sm:space-y-5" aria-hidden="true">
      {#each [0, 1, 2] as n (n)}
        <div class="grammar-card animate-pulse">
          <div class="h-3 w-24 rounded bg-paper-3"></div>
          <div class="mt-4 h-8 w-48 max-w-full rounded bg-paper-3/80"></div>
          <div class="mt-4 h-3 w-full rounded bg-paper-3/60"></div>
          <div class="mt-2 h-3 w-3/4 rounded bg-paper-3/60"></div>
        </div>
      {/each}
    </div>
  </div>
{/if}
