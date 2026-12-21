<script lang="ts">
  import type { GrammarPattern } from '$lib/types';
  import { circledNumber, parseInline } from '$lib/utils';

  let {
    pattern,
    index,
    flashing = false,
  }: {
    pattern: GrammarPattern;
    index: number;
    flashing?: boolean;
  } = $props();

  const displayNo = $derived(String(pattern.no).padStart(2, '0'));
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
        <h3 id={`pattern-title-${pattern.no}`} class="pattern-title min-w-0" lang="ja">
          {pattern.pattern}
        </h3>
      </div>
      {#if pattern.tag}
        <span class="flex flex-wrap items-center gap-1.5">
          {#each pattern.tag.split('・') as tag}
            <span class="tag-badge" lang="ja">{tag}</span>
          {/each}
        </span>
      {/if}
    </div>

    <div class="card-body">
      <div class="meaning-row">
        <div class="meaning-ja" lang="ja">
          <span class="meaning-arrow" aria-hidden="true">⇒</span>
          {pattern.meaningJa}
        </div>
        <div class="meaning-vi">{pattern.meaningVi}</div>
      </div>

      <div class="box-conn">
        <span class="box-label">
          <span aria-hidden="true">🔗</span>
          Cách nối:
        </span>
        <span class="font-jp-sans" lang="ja">{pattern.connection}</span>
      </div>

      <div class="box-note">
        <span class="box-label">
          <span aria-hidden="true">⚠️</span>
          <strong>Lưu ý sử dụng:</strong>
        </span>
        <span>
          {#each parseInline(pattern.note) as seg}{#if seg.strong}<strong>{seg.text}</strong>{:else}{seg.text}{/if}{/each}
        </span>
      </div>

      {#if pattern.examples.length}
        <ol class="examples-list">
          {#each pattern.examples as ex, ei}
            <li class="example-item">
              <span class="ex-no" aria-hidden="true">{circledNumber(ei)}</span>
              <div class="min-w-0 flex-1">
                <p class="ex-ja" lang="ja">
                  {#each parseInline(ex.ja) as seg}{#if seg.strong}<strong>{seg.text}</strong>{:else}{seg.text}{/if}{/each}
                </p>
                {#if ex.vi}
                  <p class="ex-vi">
                    <span class="ex-arrow" aria-hidden="true">→</span>
                    {ex.vi}
                  </p>
                {/if}
              </div>
            </li>
          {/each}
        </ol>
      {/if}
    </div>
  </article>
</div>
