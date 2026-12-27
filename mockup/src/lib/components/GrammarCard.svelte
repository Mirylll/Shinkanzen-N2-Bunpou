<script lang="ts">
  import {
    CornerDownRight,
    Languages,
    Link,
    ListChecks,
    TriangleExclamationPoint,
  } from '@lucide/svelte';
  import type { GrammarExample, GrammarPattern } from '$lib/types';
  import { parseInline, stripMarkdown } from '$lib/utils';
  import FuriganaText from '$lib/components/FuriganaText.svelte';
  import StudyControls from '$lib/components/StudyControls.svelte';
  import SpeakButton from '$lib/components/SpeakButton.svelte';

  let {
    unitNo,
    pattern,
    index,
    flashing = false,
  }: {
    unitNo: string;
    pattern: GrammarPattern;
    index: number;
    flashing?: boolean;
  } = $props();

  const displayNo = $derived(String(pattern.no).padStart(2, '0'));
  const patternSpeechText = $derived(
    stripMarkdown(pattern.pattern).replace(/[〜～~]/g, '').trim()
  );

  function exampleSpeechText(example: GrammarExample): string {
    if (example.furigana?.length) {
      return example.furigana.map((segment) => segment.text).join('');
    }
    return parseInline(example.ja)
      .map((segment) => segment.text)
      .join('');
  }
</script>

<div class="reveal" style={`--i: ${Math.min(index, 9)}`}>
  <article
    id={`pattern-${pattern.no}`}
    class="grammar-card"
    data-flash={flashing ? 'true' : 'false'}
    aria-labelledby={`pattern-title-${pattern.no}`}
  >
    <div class="card-top">
      <div class="flex min-w-0 items-start gap-3">
        <span class="pattern-no">{displayNo}</span>
        <div class="flex min-w-0 flex-1 items-start gap-2">
          <h3 id={`pattern-title-${pattern.no}`} class="pattern-title min-w-0 flex-1" lang="ja">
            {pattern.pattern}
          </h3>
          <SpeakButton
            text={patternSpeechText}
            speechKey={`pattern-${unitNo}-${pattern.no}`}
            label={`mẫu ${pattern.no}`}
          />
        </div>
      </div>
      {#if pattern.tag}
        <span class="flex flex-wrap items-center gap-1.5">
          {#each pattern.tag.split('・') as tag}
            <span class="tag-badge" lang="ja">{tag}</span>
          {/each}
        </span>
      {/if}
    </div>

    <StudyControls unitNo={unitNo} patternNo={pattern.no} />

    <div class="card-body">
      <div class="meaning-row">
        <div class="meaning-ja" lang="ja">
          <Languages size={15} strokeWidth={2} class="meaning-icon" aria-hidden="true" />
          <span>{pattern.meaningJa}</span>
        </div>
        <div class="meaning-vi">{pattern.meaningVi}</div>
      </div>

      {#if pattern.examples.length}
        <div class="examples-head">
          <span class="examples-title">
            <ListChecks size={14} strokeWidth={2.2} aria-hidden="true" />
            Ví dụ
          </span>
          <span class="examples-count">{pattern.examples.length} câu</span>
        </div>
        <ol class="examples-list">
          {#each pattern.examples as ex, ei}
            <li class="example-item">
              <span class="ex-no" aria-hidden="true">{ei + 1}</span>
              <div class="min-w-0 flex-1">
                <p class="ex-ja" lang="ja">
                  {#if ex.furigana?.length}
                    <FuriganaText segments={ex.furigana} />
                  {:else}
                    {#each parseInline(ex.ja) as seg}{#if seg.strong}<strong>{seg.text}</strong>{:else}{seg.text}{/if}{/each}
                  {/if}
                </p>
                {#if ex.vi}
                  <p class="ex-vi">
                    <CornerDownRight
                      size={13}
                      strokeWidth={2.2}
                      class="ex-arrow"
                      aria-hidden="true"
                    />
                    <span>{ex.vi}</span>
                  </p>
                {/if}
              </div>
              <SpeakButton
                text={exampleSpeechText(ex)}
                speechKey={`example-${unitNo}-${pattern.no}-${ei}`}
                label={`ví dụ ${ei + 1}`}
              />
            </li>
          {/each}
        </ol>
      {/if}

      <div class="box-conn">
        <div class="box-head">
          <span class="box-icon" aria-hidden="true">
            <Link size={15} strokeWidth={2.2} />
          </span>
          <span class="box-label">Cách nối</span>
        </div>
        <p class="box-text font-jp-sans" lang="ja">{pattern.connection}</p>
      </div>

      <div class="box-note">
        <div class="box-head">
          <span class="box-icon" aria-hidden="true">
            <TriangleExclamationPoint size={15} strokeWidth={2.2} />
          </span>
          <span class="box-label">Lưu ý sử dụng</span>
        </div>
        <p class="box-text">
          {#each parseInline(pattern.note) as seg}{#if seg.strong}<strong>{seg.text}</strong>{:else}{seg.text}{/if}{/each}
        </p>
      </div>
    </div>
  </article>
</div>
