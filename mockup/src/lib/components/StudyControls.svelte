<script lang="ts">
  import {
    Bookmark,
    BookmarkCheck,
    Circle,
    CircleCheck,
    CircleDot,
    Clock,
  } from '@lucide/svelte';
  import {
    isReviewDue,
    patternKey,
    type DisplayStatus,
  } from '$lib/study';
  import { setPatternStatus, study, togglePatternBookmark } from '$lib/study.svelte';

  let { unitNo, patternNo }: { unitNo: string; patternNo: string } = $props();

  const entry = $derived(study.data.patterns[patternKey(unitNo, patternNo)]);
  const status = $derived<DisplayStatus>(
    entry?.status === 'learning' || entry?.status === 'mastered' ? entry.status : 'new'
  );
  const bookmarked = $derived(entry?.bookmarked === true);
  const reviewDue = $derived(isReviewDue(entry, Date.now()));
</script>

<div class="study-controls">
  <div
    class="study-status-group"
    role="group"
    aria-label={`Trạng thái học mẫu ${patternNo}`}
  >
    <button
      type="button"
      class="study-status-btn"
      class:is-active={status === 'new'}
      data-status="new"
      aria-pressed={status === 'new'}
      title="Đặt mẫu này về chưa học"
      onclick={() => setPatternStatus(unitNo, patternNo, 'new')}
    >
      <Circle size={13} strokeWidth={2.2} aria-hidden="true" />
      Chưa học
    </button>
    <button
      type="button"
      class="study-status-btn"
      class:is-active={status === 'learning'}
      data-status="learning"
      aria-pressed={status === 'learning'}
      title="Đánh dấu mẫu này đang học"
      onclick={() => setPatternStatus(unitNo, patternNo, 'learning')}
    >
      <CircleDot size={13} strokeWidth={2.2} aria-hidden="true" />
      Đang học
    </button>
    <button
      type="button"
      class="study-status-btn"
      class:is-active={status === 'mastered'}
      data-status="mastered"
      aria-pressed={status === 'mastered'}
      title="Đánh dấu mẫu này đã nắm"
      onclick={() => setPatternStatus(unitNo, patternNo, 'mastered')}
    >
      <CircleCheck size={13} strokeWidth={2.2} aria-hidden="true" />
      Đã nắm
    </button>
  </div>

  <div class="study-controls-end">
    {#if reviewDue}
      <span class="study-due-badge" title="Mẫu này đã đến hạn ôn lại">
        <Clock size={12} strokeWidth={2.2} aria-hidden="true" />
        Đến hạn ôn
      </span>
    {/if}

    <button
      type="button"
      class="study-bookmark-btn"
      class:is-bookmarked={bookmarked}
      aria-pressed={bookmarked}
      aria-label={bookmarked ? `Bỏ đánh dấu mẫu ${patternNo}` : `Đánh dấu mẫu ${patternNo}`}
      title={bookmarked ? 'Bỏ đánh dấu mẫu này' : 'Đánh dấu mẫu này để xem lại'}
      onclick={() => togglePatternBookmark(unitNo, patternNo)}
    >
      {#if bookmarked}
        <BookmarkCheck size={14} strokeWidth={2.2} aria-hidden="true" />
        <span>Đã đánh dấu</span>
      {:else}
        <Bookmark size={14} strokeWidth={2.2} aria-hidden="true" />
        <span>Đánh dấu</span>
      {/if}
    </button>
  </div>
</div>
