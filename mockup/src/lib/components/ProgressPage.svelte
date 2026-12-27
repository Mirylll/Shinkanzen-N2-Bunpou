<script lang="ts">
  import { onMount } from 'svelte';
  import {
    ArrowLeft,
    ArrowRight,
    Bookmark,
    CircleCheck,
    CircleDot,
    Clock,
    Download,
    ListChecks,
    RotateCcw,
    Trash,
    TriangleExclamationPoint,
    Upload,
    X,
  } from '@lucide/svelte';
  import { AVAILABLE_UNITS, PARTS, ROADMAP } from '$lib/data/catalog.generated';
  import { loadUnit } from '$lib/data/load';
  import {
    getBestFullQuizForUnit,
    getBookmarkedPatterns,
    getDuePatterns,
    getQuizHistoryForUnit,
    getUnitProgress,
    parseStudyImport,
    quizPercent,
    summarizeStudy,
  } from '$lib/study';
  import {
    createStudyExportJson,
    dismissStudyNotice,
    initStudy,
    replaceStudyData,
    resetStudy,
    reviewPattern,
    setPatternBookmark,
    study,
  } from '$lib/study.svelte';
  import {
    continueStudyHref,
    patternHref,
    practiceHref,
    reviewPracticeHref,
    unitHref,
  } from '$lib/nav';
  import type { GrammarPattern, Unit } from '$lib/types';
  import {
    breadcrumbNode,
    canonicalUrl,
    jsonLdGraph,
    webPageNode,
    websiteNode,
  } from '$lib/seo';
  import Seo from './Seo.svelte';

  const PROGRESS_PATH = '/tien-do/';
  const progressTitle = 'Tiến độ học của bạn | Ngữ pháp JLPT N2 · Shinkanzen N2';
  const progressDescription =
    'Theo dõi tiến độ học ngữ pháp JLPT N2: mẫu đã nắm, bookmark, lịch ôn nhẹ, lịch sử luyện tập và sao lưu dữ liệu học tập trên trình duyệt.';
  const progressBreadcrumbId = `${canonicalUrl(PROGRESS_PATH)}#breadcrumb`;
  const progressJsonLd = jsonLdGraph([
    websiteNode(),
    webPageNode({
      path: PROGRESS_PATH,
      title: progressTitle,
      description: progressDescription,
      breadcrumbId: progressBreadcrumbId,
    }),
    breadcrumbNode(PROGRESS_PATH, [
      { name: 'Trang chủ', path: '/' },
      { name: 'Tiến độ học', path: PROGRESS_PATH },
    ]),
  ]);

  const dateFormatter = new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const dateTimeFormatter = new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  let now = $state(Date.now());
  let units = $state.raw<Record<string, Unit>>({});
  let detailsPending = $state(0);
  let fileInput = $state<HTMLInputElement | null>(null);
  let feedback = $state<{ kind: 'ok' | 'error'; message: string } | null>(null);

  const requestedUnitNos = new Set<string>();

  const summary = $derived(summarizeStudy(study.data, now, AVAILABLE_UNITS));
  const duePatterns = $derived(getDuePatterns(study.data, now));
  const bookmarkedPatterns = $derived(getBookmarkedPatterns(study.data));
  const continueHref = $derived(continueStudyHref(study.data.lastTarget));
  const hasAnyData = $derived(
    summary.mastered + summary.learning + summary.bookmarked + summary.quizAttempts > 0 ||
      study.data.lastTarget !== null
  );

  const quizGroups = $derived.by(() =>
    ROADMAP.filter((item) => AVAILABLE_UNITS.includes(item.no))
      .map((item) => {
        const records = getQuizHistoryForUnit(study.data, item.no);
        return {
          unit: item,
          records,
          latest: records[0] ?? null,
          bestFull: getBestFullQuizForUnit(study.data, item.no),
        };
      })
      .filter((group) => group.records.length > 0)
  );

  $effect(() => {
    if (!study.loaded) return;
    const needed = new Set<string>();
    for (const due of duePatterns) needed.add(due.unitNo);
    for (const item of bookmarkedPatterns) needed.add(item.unitNo);

    const missing = [...needed].filter(
      (unitNo) => !units[unitNo] && !requestedUnitNos.has(unitNo)
    );
    if (!missing.length) return;
    for (const unitNo of missing) requestedUnitNos.add(unitNo);
    detailsPending += 1;

    void Promise.all(
      missing.map(async (unitNo) => {
        try {
          const loaded = await loadUnit(fetch, unitNo);
          if (loaded) {
            units = { ...units, [unitNo]: loaded };
          } else {
            requestedUnitNos.delete(unitNo);
          }
        } catch {
          requestedUnitNos.delete(unitNo);
        }
      })
    ).finally(() => {
      detailsPending = Math.max(0, detailsPending - 1);
    });
  });

  onMount(() => {
    now = Date.now();
    initStudy();
  });

  function findPattern(unitNo: string, patternNo: string): GrammarPattern | null {
    return units[unitNo]?.patterns.find((pattern) => pattern.no === patternNo) ?? null;
  }

  function formatDate(timestamp: number): string {
    return dateFormatter.format(new Date(timestamp));
  }

  function formatDateTime(timestamp: number): string {
    return dateTimeFormatter.format(new Date(timestamp));
  }

  function rememberDue(unitNo: string, patternNo: string) {
    reviewPattern(unitNo, patternNo, 'remember');
    now = Date.now();
  }

  function relearnDue(unitNo: string, patternNo: string) {
    reviewPattern(unitNo, patternNo, 'relearn');
    now = Date.now();
  }

  function exportProgress() {
    const json = createStudyExportJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `shinkanzen-tien-do-${stamp}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    feedback = { kind: 'ok', message: 'Đã tạo tệp sao lưu tiến độ.' };
  }

  function chooseImportFile() {
    fileInput?.click();
  }

  async function handleImportFile(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    if (file.size > 1_000_000) {
      feedback = {
        kind: 'error',
        message: 'Tệp quá lớn. Tệp tiến độ hợp lệ thường chỉ vài chục KB.',
      };
      return;
    }

    let text: string;
    try {
      text = await file.text();
    } catch {
      feedback = { kind: 'error', message: 'Không đọc được tệp đã chọn. Bạn thử lại nhé.' };
      return;
    }

    const parsed = parseStudyImport(text);
    if (!parsed.ok) {
      feedback = { kind: 'error', message: parsed.error };
      return;
    }

    const confirmed = window.confirm(
      'Nhập dữ liệu sẽ thay thế toàn bộ tiến độ học hiện tại trên thiết bị này. Bạn có chắc muốn tiếp tục?'
    );
    if (!confirmed) return;

    replaceStudyData(parsed.data);
    requestedUnitNos.clear();
    now = Date.now();
    feedback = { kind: 'ok', message: 'Đã nhập dữ liệu tiến độ từ tệp.' };
  }

  function handleReset() {
    const confirmed = window.confirm(
      'Xóa toàn bộ tiến độ học (trạng thái mẫu, bookmark, lịch ôn và lịch sử quiz) trên thiết bị này? Thao tác này không thể hoàn tác.'
    );
    if (!confirmed) return;
    resetStudy();
    now = Date.now();
    feedback = { kind: 'ok', message: 'Đã xóa toàn bộ tiến độ học tập.' };
  }
</script>

<Seo
  title={progressTitle}
  description={progressDescription}
  path={PROGRESS_PATH}
  type="article"
  jsonLd={progressJsonLd}
/>

<div class="progress-page">
  <header class="progress-hero">
    <div class="min-w-0">
      <p class="quiz-kicker">Hồ sơ học tập · Shinkanzen N2</p>
      <h1 class="progress-title">Tiến độ học của bạn</h1>
      <p class="progress-lead">
        Đánh dấu mẫu đã nắm, lưu bookmark, ôn lại các mẫu đến hạn và theo dõi lịch sử luyện tập.
        Mọi dữ liệu được lưu riêng trên trình duyệt này.
      </p>
    </div>
    <div class="progress-hero-actions">
      <a href={continueHref} class="btn-primary">
        <ArrowRight size={15} strokeWidth={2.2} />
        Học tiếp
      </a>
      <a href={unitHref('01')} class="btn-ghost">
        <ArrowLeft size={15} strokeWidth={2.2} />
        Về Bài 01
      </a>
    </div>
  </header>

  {#if study.notice}
    <div class="study-notice" role="status">
      <TriangleExclamationPoint size={17} strokeWidth={2.2} aria-hidden="true" />
      <p>{study.notice}</p>
      <button
        type="button"
        class="study-notice-close"
        aria-label="Đóng thông báo"
        onclick={dismissStudyNotice}
      >
        <X size={15} strokeWidth={2.2} />
      </button>
    </div>
  {/if}

  {#if !study.loaded}
    <div aria-busy="true" aria-live="polite" aria-label="Đang tải tiến độ học">
      <div class="progress-stats" aria-hidden="true">
        {#each [0, 1, 2, 3, 4] as item (item)}
          <div class="progress-stat progress-skeleton">
            <div class="h-7 w-7 rounded-lg bg-paper-3"></div>
            <div class="mt-3 h-7 w-16 rounded bg-paper-3/80"></div>
            <div class="mt-2 h-3 w-24 rounded bg-paper-3/60"></div>
          </div>
        {/each}
      </div>
      <div class="progress-section progress-skeleton mt-5">
        <div class="h-4 w-36 rounded bg-paper-3"></div>
        <div class="mt-4 h-2 w-full rounded-full bg-paper-3/70"></div>
        <div class="mt-5 h-16 w-full rounded-xl bg-paper-3/50"></div>
      </div>
    </div>
  {:else}
    <section class="progress-stats" aria-label="Tổng quan tiến độ">
      <article class="progress-stat">
        <span class="progress-stat-icon is-accent" aria-hidden="true">
          <CircleCheck size={18} strokeWidth={2.2} />
        </span>
        <p class="progress-stat-value">
          {summary.mastered}<span>/{summary.totalPatterns}</span>
        </p>
        <p class="progress-stat-label">mẫu đã nắm</p>
      </article>
      <article class="progress-stat">
        <span class="progress-stat-icon is-blue" aria-hidden="true">
          <CircleDot size={18} strokeWidth={2.2} />
        </span>
        <p class="progress-stat-value">{summary.learning}</p>
        <p class="progress-stat-label">mẫu đang học</p>
      </article>
      <article class="progress-stat">
        <span class="progress-stat-icon is-amber" aria-hidden="true">
          <Bookmark size={18} strokeWidth={2.2} />
        </span>
        <p class="progress-stat-value">{summary.bookmarked}</p>
        <p class="progress-stat-label">mẫu đánh dấu</p>
      </article>
      <article class="progress-stat">
        <span class="progress-stat-icon is-amber" aria-hidden="true">
          <Clock size={18} strokeWidth={2.2} />
        </span>
        <p class="progress-stat-value">{summary.dueCount}</p>
        <p class="progress-stat-label">mẫu cần ôn hôm nay</p>
      </article>
      <article class="progress-stat">
        <span class="progress-stat-icon is-blue" aria-hidden="true">
          <ListChecks size={18} strokeWidth={2.2} />
        </span>
        <p class="progress-stat-value">{summary.quizAttempts}</p>
        <p class="progress-stat-label">lượt luyện tập</p>
      </article>
    </section>

    <section class="progress-overall" aria-labelledby="overall-progress-title">
      <div class="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p class="progress-section-kicker">Toàn khóa</p>
          <h2 id="overall-progress-title" class="progress-overall-title">
            Đã hoàn thành {summary.completedUnits}/{summary.totalUnits} bài
          </h2>
        </div>
        <p class="progress-overall-percent">{summary.percent}%</p>
      </div>
      <div
        class="progress-overall-bar"
        role="progressbar"
        aria-label="Tiến độ nắm mẫu ngữ pháp toàn khóa"
        aria-valuemin="0"
        aria-valuemax="100"
        aria-valuenow={summary.percent}
      >
        <div style={`width: ${summary.percent}%`}></div>
      </div>
      <p class="progress-overall-note">
        Đã nắm {summary.mastered}/{summary.totalPatterns} mẫu · Đang học {summary.learning} mẫu ·
        {summary.bookmarked} mẫu đánh dấu
      </p>
    </section>

    <section id="on-tap" class="progress-section" aria-labelledby="due-title">
      <div class="progress-section-head">
        <div>
          <p class="progress-section-kicker">Ôn tập nhẹ</p>
          <h2 id="due-title" class="progress-section-title">
            Cần ôn hôm nay
            <span class="progress-count-badge">{duePatterns.length}</span>
          </h2>
        </div>
        <p class="progress-section-hint">
          Lịch ôn nhẹ sau khi đánh dấu Đã nắm: 1 · 3 · 7 · 14 ngày.
        </p>
      </div>

      {#if duePatterns.length === 0}
        <p class="progress-empty">Không có mẫu nào đến hạn ôn hôm nay.</p>
      {:else}
        <ul class="due-list">
          {#each duePatterns as due (due.unitNo + ':' + due.patternNo)}
            {@const info = findPattern(due.unitNo, due.patternNo)}
            <li class="due-item">
              <div class="min-w-0 flex-1">
                <a href={patternHref(due.unitNo, due.patternNo)} class="progress-pattern-link">
                  <span class="progress-pattern-no">Bài {due.unitNo} · Mẫu {due.patternNo}</span>
                  <span class="progress-pattern-title" lang="ja">
                    {info?.pattern ?? `Mẫu ${due.patternNo}`}
                  </span>
                </a>
                <p class="progress-pattern-sub">
                  {info?.meaningVi ?? (detailsPending > 0 ? 'Đang tải mẫu…' : 'Mẫu ngữ pháp')}
                </p>
                <p class="due-meta">
                  <Clock size={12} strokeWidth={2.2} aria-hidden="true" />
                  Hạn ôn: {formatDate(due.dueAt)}
                </p>
              </div>
              <div class="due-actions">
                <button
                  type="button"
                  class="study-action-btn is-primary"
                  onclick={() => rememberDue(due.unitNo, due.patternNo)}
                >
                  Vẫn nhớ
                </button>
                <button
                  type="button"
                  class="study-action-btn"
                  onclick={() => relearnDue(due.unitNo, due.patternNo)}
                >
                  Học lại
                </button>
              </div>
            </li>
          {/each}
        </ul>
      {/if}
    </section>

    <section class="progress-section" aria-labelledby="bookmark-title">
      <div class="progress-section-head">
        <div>
          <p class="progress-section-kicker">Mẫu khó</p>
          <h2 id="bookmark-title" class="progress-section-title">
            Mẫu đã đánh dấu
            <span class="progress-count-badge">{bookmarkedPatterns.length}</span>
          </h2>
        </div>
        <p class="progress-section-hint">
          Nhấn biểu tượng đánh dấu trên thẻ mẫu để lưu nhanh những câu cần xem lại.
        </p>
      </div>

      {#if bookmarkedPatterns.length === 0}
        <p class="progress-empty">Chưa có mẫu nào được đánh dấu.</p>
      {:else}
        <ul class="bookmark-list">
          {#each bookmarkedPatterns as mark (mark.unitNo + ':' + mark.patternNo)}
            {@const info = findPattern(mark.unitNo, mark.patternNo)}
            <li class="bookmark-item">
              <a href={patternHref(mark.unitNo, mark.patternNo)} class="progress-pattern-link min-w-0 flex-1">
                <span class="progress-pattern-no">Bài {mark.unitNo} · Mẫu {mark.patternNo}</span>
                <span class="progress-pattern-title" lang="ja">
                  {info?.pattern ?? `Mẫu ${mark.patternNo}`}
                </span>
                <span class="progress-pattern-sub block">
                  {info?.meaningVi ?? (detailsPending > 0 ? 'Đang tải mẫu…' : 'Mẫu ngữ pháp')}
                </span>
              </a>
              <button
                type="button"
                class="bookmark-remove-btn"
                aria-label={`Bỏ đánh dấu mẫu ${mark.patternNo} Bài ${mark.unitNo}`}
                title="Bỏ đánh dấu mẫu này"
                onclick={() => setPatternBookmark(mark.unitNo, mark.patternNo, false)}
              >
                <X size={14} strokeWidth={2.2} aria-hidden="true" />
                <span class="hidden sm:inline">Bỏ đánh dấu</span>
              </button>
            </li>
          {/each}
        </ul>
      {/if}
    </section>

    <section class="progress-section" aria-labelledby="roadmap-progress-title">
      <div class="progress-section-head">
        <div>
          <p class="progress-section-kicker">Theo lộ trình</p>
          <h2 id="roadmap-progress-title" class="progress-section-title">Tiến độ từng bài</h2>
        </div>
        <p class="progress-section-hint">Bài được tính hoàn thành khi toàn bộ mẫu đều ở trạng thái Đã nắm.</p>
      </div>

      <div class="progress-parts">
        {#each PARTS as part (part.id)}
          {@const items = ROADMAP.filter(
            (item) => item.part === part.id && AVAILABLE_UNITS.includes(item.no)
          )}
          <div class="progress-part">
            <div class="progress-part-head">
              <p class="part-kicker">Phần {part.id}</p>
              <p class="progress-part-title">
                <span lang="ja">{part.titleJa}</span> · {part.titleVi}
              </p>
            </div>
            <div class="progress-unit-grid">
              {#each items as item (item.no)}
                {@const unitProgress = getUnitProgress(study.data, item.no)}
                <a
                  href={unitHref(item.no)}
                  class="progress-unit-card"
                  class:is-complete={unitProgress.complete}
                >
                  <div class="flex items-start justify-between gap-1.5">
                    <div class="min-w-0">
                      <p class="progress-unit-no">Bài {item.no}</p>
                      <p class="progress-unit-name">{item.nameVi}</p>
                    </div>
                    {#if unitProgress.complete}
                      <span class="progress-unit-badge">
                        <CircleCheck size={12} strokeWidth={2.4} aria-hidden="true" />
                        Xong
                      </span>
                    {:else}
                      <span class="progress-unit-count">
                        {unitProgress.mastered}/{unitProgress.total}
                      </span>
                    {/if}
                  </div>
                  <div class="progress-unit-bar" aria-hidden="true">
                    <div style={`width: ${unitProgress.percent}%`}></div>
                  </div>
                </a>
              {/each}
            </div>
          </div>
        {/each}
      </div>
    </section>

    <section class="progress-section" aria-labelledby="quiz-history-title">
      <div class="progress-section-head">
        <div>
          <p class="progress-section-kicker">Luyện tập</p>
          <h2 id="quiz-history-title" class="progress-section-title">Lịch sử quiz theo bài</h2>
        </div>
        <p class="progress-section-hint">
          Điểm tốt nhất chỉ tính trên đề đầy đủ 20 câu. Lượt ôn mẫu sai được lưu riêng.
        </p>
      </div>

      {#if quizGroups.length === 0}
        <p class="progress-empty">
          Chưa có lượt luyện tập nào.
          <a href={practiceHref('01')} class="progress-text-link">Luyện tập Bài 01</a>
        </p>
      {:else}
        <div class="quiz-history-groups">
          {#each quizGroups as group (group.unit.no)}
            {@const latest = group.latest}
            <article class="quiz-history-card">
              <div class="quiz-history-head">
                <div class="min-w-0">
                  <a href={unitHref(group.unit.no)} class="progress-pattern-link">
                    <span class="progress-pattern-no">Bài {group.unit.no}</span>
                    <span class="quiz-history-unit-name">{group.unit.nameVi}</span>
                  </a>
                  <p class="quiz-history-meta">
                    {#if group.bestFull}
                      Tốt nhất: <b>{group.bestFull.correct}/{group.bestFull.total}</b>
                      ({quizPercent(group.bestFull)}%)
                    {/if}
                    {#if group.bestFull}·{/if}
                    {group.records.length} lượt
                  </p>
                </div>
                <a href={practiceHref(group.unit.no)} class="study-action-btn">
                  <RotateCcw size={13} strokeWidth={2.2} aria-hidden="true" />
                  Làm đề
                </a>
              </div>

              {#if latest}
                <div class="quiz-history-latest">
                  <div class="min-w-0">
                    <p class="quiz-history-latest-line">
                      Gần nhất: <b>{latest.correct}/{latest.total}</b>
                      ({quizPercent(latest)}%)
                      <span class="quiz-mode-badge">
                        {latest.mode === 'review' ? 'Ôn mẫu sai' : 'Đề đầy đủ'}
                      </span>
                    </p>
                    <p class="quiz-history-date">{formatDateTime(latest.completedAt)}</p>
                  </div>
                  {#if latest.wrongPatternNos.length > 0}
                    <a
                      href={reviewPracticeHref(group.unit.no, latest.wrongPatternNos)}
                      class="study-action-btn is-primary"
                    >
                      <RotateCcw size={13} strokeWidth={2.2} aria-hidden="true" />
                      Luyện lại {latest.wrongPatternNos.length} mẫu sai
                    </a>
                  {/if}
                </div>
              {/if}

              {#if group.records.length > 1}
                <details class="quiz-history-details">
                  <summary>Xem {group.records.length - 1} lượt trước</summary>
                  <ul class="quiz-history-list">
                    {#each group.records.slice(1) as record (record.id)}
                      <li class="quiz-history-row">
                        <span class="quiz-history-row-date">{formatDateTime(record.completedAt)}</span>
                        <span><b>{record.correct}/{record.total}</b> ({quizPercent(record)}%)</span>
                        <span class="quiz-mode-badge">
                          {record.mode === 'review' ? 'Ôn mẫu sai' : 'Đề đầy đủ'}
                        </span>
                        {#if record.wrongPatternNos.length > 0}
                          <a
                            href={reviewPracticeHref(group.unit.no, record.wrongPatternNos)}
                            class="progress-retry-link"
                          >
                            Ôn lại {record.wrongPatternNos.length} mẫu sai
                          </a>
                        {/if}
                      </li>
                    {/each}
                  </ul>
                </details>
              {/if}
            </article>
          {/each}
        </div>
      {/if}
    </section>

    <section class="progress-section progress-data" aria-labelledby="data-title">
      <div class="progress-section-head">
        <div>
          <p class="progress-section-kicker">Dữ liệu của bạn</p>
          <h2 id="data-title" class="progress-section-title">Sao lưu &amp; chuyển máy</h2>
        </div>
        <p class="progress-section-hint">
          Tiến độ chỉ nằm trong trình duyệt này. Xuất tệp JSON để sao lưu hoặc chuyển sang thiết bị khác.
        </p>
      </div>

      <div class="progress-data-actions">
        <button
          type="button"
          class="btn-primary"
          onclick={exportProgress}
          disabled={!hasAnyData}
        >
          <Download size={15} strokeWidth={2.2} aria-hidden="true" />
          Xuất JSON
        </button>
        <button type="button" class="btn-ghost" onclick={chooseImportFile}>
          <Upload size={15} strokeWidth={2.2} aria-hidden="true" />
          Nhập JSON
        </button>
        <button
          type="button"
          class="btn-danger"
          onclick={handleReset}
          disabled={!hasAnyData}
        >
          <Trash size={15} strokeWidth={2.2} aria-hidden="true" />
          Xóa toàn bộ tiến độ
        </button>
        <input
          bind:this={fileInput}
          type="file"
          accept="application/json,.json"
          class="sr-only"
          tabindex="-1"
          aria-hidden="true"
          onchange={handleImportFile}
        />
      </div>

      {#if feedback}
        <p
          class="progress-feedback"
          class:is-error={feedback.kind === 'error'}
          role="status"
          aria-live="polite"
        >
          {feedback.message}
        </p>
      {/if}
      <p class="progress-data-note">
        Không có tài khoản hay máy chủ: dữ liệu không rời khỏi thiết bị trừ khi bạn tự xuất tệp.
      </p>
    </section>
  {/if}
</div>
