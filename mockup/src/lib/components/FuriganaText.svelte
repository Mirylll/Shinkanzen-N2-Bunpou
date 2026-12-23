<script lang="ts">
  import type { FuriganaSegment } from '$lib/types';

  let { segments }: { segments: FuriganaSegment[] } = $props();
</script>

{#each segments as seg, i (i)}{#if seg.reading}<!-- svelte-ignore a11y_no_noninteractive_tabindex --><ruby tabindex="0">{seg.text}<rt>{seg.reading}</rt></ruby>{:else}{seg.text}{/if}{/each}
