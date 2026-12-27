<script lang="ts">
  import { Square, Volume2 } from '@lucide/svelte';
  import { speakJapanese, speech } from '$lib/speech.svelte';

  let {
    text,
    speechKey,
    label,
  }: {
    text: string;
    speechKey: string;
    label: string;
  } = $props();

  const active = $derived(speech.speakingKey === speechKey);
</script>

{#if speech.supported}
  <button
    type="button"
    class="tts-btn"
    class:is-speaking={active}
    aria-label={active ? `Dừng đọc ${label}` : `Đọc ${label} bằng tiếng Nhật`}
    aria-pressed={active}
    title={active ? 'Dừng đọc' : 'Đọc tiếng Nhật'}
    onclick={() => speakJapanese(text, speechKey)}
  >
    {#if active}
      <Square size={12} strokeWidth={2.4} aria-hidden="true" />
    {:else}
      <Volume2 size={15} strokeWidth={2.1} aria-hidden="true" />
    {/if}
  </button>
{/if}
