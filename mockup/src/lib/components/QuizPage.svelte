<script lang="ts">
  import {
    ArrowLeft,
    ArrowRight,
    CircleCheck,
    CircleX,
    ListChecks,
    RotateCcw,
    Trophy,
  } from '@lucide/svelte';
  import { tick } from 'svelte';
  import { browser } from '$app/environment';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import type { GrammarPattern, Unit } from '$lib/types';
  import { loadUnit } from '$lib/data/load';
  import { ROADMAP } from '$lib/data/catalog.generated';
  import {
    patternHref,
    practiceHref,
    reviewPracticeHref,
    unitHref,
  } from '$lib/nav';
  import {
    getBestFullQuizForUnit,
    getQuizHistoryForUnit,
    quizPercent,
  } from '$lib/study';
  import { recordQuizResult, study } from '$lib/study.svelte';
  import {
    breadcrumbNode,
    canonicalUrl,
    jsonLdGraph,
    quizNode,
    webPageNode,
    websiteNode,
  } from '$lib/seo';
  import Seo from './Seo.svelte';
  import {
    buildQuiz,
    optionExplanation,
    quizKindLabel,
    type QuizQuestion,
  } from '$lib/quiz';

  let {
    unitNo,
    initialUnit = null,
  }: {
    unitNo: string;
    initialUnit?: Unit | null;
  } = $props();

  const letters = ['A', 'B', 'C', 'D'];

  let unit = $state.raw<Unit | null>(null);
  let loading = $state(true);
  let failed = $state(false);
  let loadAttempt = $state(0);

  let quiz = $state.raw<QuizQuestion[]>([]);
  let index = $state(0);
  let answers = $state<(string | null)[]>([]);
  let phase = $state<'quiz' | 'result' | 'review'>('quiz');
  let attempt = $state(0);
  let finishedRecordId = $state<string | null>(null);
  let recorded = false;

  const meta = $derived.by(() => {
    const row = ROADMAP.find((r) => r.no === unitNo);
    return { vi: row?.nameVi ?? `Bài ${unitNo}`, ja: row?.nameJa ?? '' };
  });

  const quizPath = $derived(`/bai/${unitNo}/luyen-tap/`);
  const quizTitle = $derived(`Luyện tập JLPT N2 Bài ${unitNo} — ${meta.vi} | Shinkanzen N2`);
  const quizDescription = $derived(
    `20 câu bài tập trắc nghiệm JLPT N2 cho Bài ${unitNo} — ${meta.vi}: chọn đáp án, xem giải thích từng lựa chọn và ôn lại các mẫu làm sai.`
  );
  const quizBreadcrumbId = $derived(`${canonicalUrl(quizPath)}#breadcrumb`);
  const quizJsonLd = $derived(
    jsonLdGraph([
      websiteNode(),
      webPageNode({
        path: quizPath,
        title: quizTitle,
        description: quizDescription,
        breadcrumbId: quizBreadcrumbId,
      }),
      breadcrumbNode(
        quizPath,
        unitNo === '01'
          ? [
              { name: 'Trang chủ', path: '/' },
              { name: 'Luyện tập', path: quizPath },
            ]
          : [
              { name: 'Trang chủ', path: '/' },
              { name: `Bài ${unitNo} — ${meta.vi}`, path: `/bai/${unitNo}/` },
              { name: 'Luyện tập', path: quizPath },
            ]
      ),
      quizNode({
        path: quizPath,
        name: `Luyện tập JLPT N2 — Bài ${unitNo} ${meta.vi}`,
        description: quizDescription,
        unitNo,
      }),
    ])
  );

  const requestedFocus = $derived.by(() => {
    // `url.searchParams` không được đọc lúc prerender (và unit chỉ có ở client).
    if (!browser || !unit) return [];
    const raw = page.url.searchParams.get('mau');
    if (!raw) return [];
    const valid = new Set(unit.patterns.map((pattern) => pattern.no));
    const unique = new Set<string>();
    for (const part of raw.split(',')) {
      const no = part.trim();
      if (valid.has(no)) unique.add(no);
    }
    return [...unique].sort((a, b) => Number(a) - Number(b));
  });
  const isFocusMode = $derived(requestedFocus.length > 0);
  const focusScopeKey = $derived(isFocusMode ? requestedFocus.join(',') : 'full');
  const focusPatterns = $derived(
    unit && requestedFocus.length
      ? unit.patterns.filter((pattern) => requestedFocus.includes(pattern.no))
      : []
  );

  const current = $derived(quiz[index] ?? null);
  const selectedNo = $derived(answers[index] ?? null);
  const answered = $derived(selectedNo !== null);
  const answeredCount = $derived(answers.filter((answer) => answer !== null).length);
  const correctCount = $derived(
    quiz.reduce((sum, question, questionIndex) => {
      return sum + (answers[questionIndex] === question.correctNo ? 1 : 0);
    }, 0)
  );
  const percent = $derived(quiz.length ? Math.round((correctCount / quiz.length) * 100) : 0);
  const progress = $derived(
    quiz.length ? ((index + (answered ? 1 : 0)) / quiz.length) * 100 : 0
  );

  const unitHistory = $derived(getQuizHistoryForUnit(study.data, unitNo));
  const bestFull = $derived(getBestFullQuizForUnit(study.data, unitNo));
  const latestRecord = $derived(unitHistory[0] ?? null);
  const previousRecord = $derived.by(() => {
    if (!finishedRecordId) return latestRecord;
    return unitHistory.find((record) => record.id !== finishedRecordId) ?? null;
  });

  const wrongPatterns = $derived.by(() => {
    if (phase !== 'result') return [];
    const wrongByNo = new Map<string, GrammarPattern>();
    for (let questionIndex = 0; questionIndex < quiz.length; questionIndex += 1) {
      const question = quiz[questionIndex];
      if (answers[questionIndex] === question.correctNo) continue;
      const correctPattern = question.options.find(
        (option) => option.no === question.correctNo
      );
      if (correctPattern) wrongByNo.set(correctPattern.no, correctPattern);
    }
    return [...wrongByNo.values()].sort((a, b) => Number(a.no) - Number(b.no));
  });
  const wrongPatternNos = $derived(wrongPatterns.map((pattern) => pattern.no));

  const resultMessage = $derived(
    percent >= 90
      ? 'Tuyệt vời! Bạn đã nắm rất chắc ngữ pháp của bài này.'
      : percent >= 70
        ? 'Khá tốt! Xem lại vài câu sai để chắc kiến thức hơn nhé.'
        : 'Đừng lo, xem lại lời giải rồi làm lại sẽ nhớ lâu hơn.'
  );

  $effect(() => {
    const no = unitNo;
    const preset = initialUnit;
    const tries = loadAttempt;
    let cancelled = false;
    loading = true;
    failed = false;
    unit = null;
    quiz = [];
    phase = 'quiz';
    recorded = false;
    finishedRecordId = null;

    if (tries === 0 && preset?.no === no) {
      unit = preset;
      loading = false;
      return;
    }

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

  $effect(() => {
    const loaded = unit;
    const currentAttempt = attempt;
    const scope = focusScopeKey;
    if (!loaded) return;

    const focus = scope === 'full' ? undefined : scope.split(',');
    const built = buildQuiz(
      loaded,
      20,
      currentAttempt,
      focus ? { focusPatternNos: focus } : {}
    );
    quiz = built;
    index = 0;
    answers = Array.from({ length: built.length }, () => null);
    phase = 'quiz';
    recorded = false;
    finishedRecordId = null;
  });

  function scrollTop() {
    requestAnimationFrame(() => {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      document.getElementById('quiz-top')?.scrollIntoView({
        behavior: reduced ? 'auto' : 'smooth',
        block: 'start',
      });
    });
  }

  async function focusHeading(id: string) {
    await tick();
    requestAnimationFrame(() => {
      document.getElementById(id)?.focus({ preventScroll: true });
    });
  }

  function choose(no: string) {
    if (!current || answers[index] !== null) return;
    answers = answers.map((value, answerIndex) => (answerIndex === index ? no : value));
  }

  function persistResult() {
    if (recorded || !unit || !quiz.length) return;
    recorded = true;

    let correct = 0;
    const wrongNos = new Set<string>();
    for (let questionIndex = 0; questionIndex < quiz.length; questionIndex += 1) {
      const question = quiz[questionIndex];
      if (answers[questionIndex] === question.correctNo) {
        correct += 1;
      } else {
        wrongNos.add(question.correctNo);
      }
    }

    finishedRecordId = recordQuizResult(
      unit.no,
      attempt,
      correct,
      quiz.length,
      [...wrongNos].sort((a, b) => Number(a) - Number(b)),
      isFocusMode ? 'review' : 'full'
    );
  }

  async function next() {
    if (!current || answers[index] === null) return;
    if (index + 1 >= quiz.length) {
      phase = 'result';
      persistResult();
      scrollTop();
      await focusHeading('quiz-result-title');
    } else {
      index += 1;
      scrollTop();
      await focusHeading('quiz-question-title');
    }
  }

  async function restart() {
    recorded = false;
    finishedRecordId = null;
    attempt += 1;
    scrollTop();
    await focusHeading('quiz-question-title');
  }

  async function startReview() {
    phase = 'review';
    scrollTop();
    await focusHeading('quiz-review-title');
  }

  async function retryWrong() {
    if (!unit || !wrongPatternNos.length) return;
    const target = reviewPracticeHref(unit.no, wrongPatternNos);
    const targetMau = wrongPatternNos.join(',');
    const currentMau = page.url.searchParams.get('mau') ?? '';
    if (isFocusMode && targetMau === currentMau) {
      await restart();
      return;
    }
    await goto(target);
    scrollTop();
  }

  function findOption(question: QuizQuestion, no: string | null): GrammarPattern | null {
    if (!no) return null;
    return question.options.find((option) => option.no === no) ?? null;
  }

  function retryLoad() {
    loadAttempt += 1;
  }
</script>

<Seo
  title={quizTitle}
  description={quizDescription}
  path={quizPath}
  type="article"
  jsonLd={quizJsonLd}
/>

<div id="quiz-top" class="quiz-shell">
  <div class="sr-only" role="status" aria-live="polite" aria-atomic="true">
    {#if phase === 'result'}
      Hoàn thành bài luyện tập: {correctCount}/{quiz.length} câu đúng, {percent}%.
    {:else if phase === 'review'}
      Đang xem lại bài làm: {correctCount}/{quiz.length} câu đúng.
    {/if}
  </div>
  <a href={unitHref(unitNo)} class="quiz-back">
    <ArrowLeft size={15} strokeWidth={2.2} />
    Về Bài {unitNo}
  </a>

  {#if !failed}
    <header class="quiz-header">
      <p class="quiz-kicker">
        JLPT N2 · {isFocusMode ? 'Ôn lại mẫu sai' : 'Luyện tập'} · Bài {unitNo}
      </p>
      <h1 class="quiz-title">{isFocusMode ? 'Luyện lại mẫu sai' : 'Luyện tập ngữ pháp'}</h1>
      <p class="quiz-subtitle">
        {meta.vi}
        <span class="quiz-subtitle-ja" lang="ja">{meta.ja}</span>
      </p>
      {#if latestRecord || bestFull}
        <p class="quiz-history-line">
          {#if latestRecord}
            Lần gần nhất: <b>{latestRecord.correct}/{latestRecord.total}</b>
          {/if}
          {#if latestRecord && bestFull}
            <span aria-hidden="true">·</span>
          {/if}
          {#if bestFull}
            Tốt nhất (đề đầy đủ): <b>{bestFull.correct}/{bestFull.total}</b>
            ({quizPercent(bestFull)}%)
          {/if}
        </p>
      {/if}
    </header>
  {/if}

  {#if failed}
    <section class="quiz-card quiz-state" aria-labelledby="quiz-error-title">
      <p class="quiz-kicker">Bài {unitNo} · Luyện tập JLPT</p>
      <h1 id="quiz-error-title" class="quiz-state-title">Không tải được dữ liệu bài học</h1>
      <p class="quiz-state-text">
        Không thể tải nội dung Bài {unitNo} — {meta.vi}. Có thể kết nối mạng bị ngắt hoặc tệp dữ
        liệu chưa sẵn sàng. Bạn thử lại nhé.
      </p>
      <div class="quiz-state-actions">
        <button type="button" class="btn-primary" onclick={retryLoad}>
          <RotateCcw size={15} strokeWidth={2.2} />
          Thử lại
        </button>
        <a href={unitHref(unitNo)} class="btn-ghost">Về bài học</a>
      </div>
    </section>
  {:else if loading || !unit}
    <div aria-busy="true" aria-live="polite" aria-label={`Đang tải bài tập Bài ${unitNo}`}>
      <section class="quiz-card quiz-loading">
        <div class="h-3 w-32 animate-pulse rounded bg-paper-3"></div>
        <div class="mt-4 h-8 w-3/4 max-w-[28rem] animate-pulse rounded bg-paper-3/80"></div>
        <div class="mt-3 h-4 w-full max-w-[34rem] animate-pulse rounded bg-paper-3/70"></div>
        <div class="mt-6 space-y-2.5">
          {#each [0, 1, 2, 3] as item (item)}
            <div class="h-12 animate-pulse rounded-xl bg-paper-3/70"></div>
          {/each}
        </div>
      </section>
    </div>
  {:else if phase === 'quiz' && current}
    {#if isFocusMode}
      <div class="quiz-focus-banner">
        <div class="min-w-0">
          <p class="quiz-focus-title">Đang ôn lại {focusPatterns.length} mẫu làm sai</p>
          <p class="quiz-focus-list">
            {#each focusPatterns as pattern, patternIndex (pattern.no)}
              {#if patternIndex > 0}<span aria-hidden="true">·</span>{/if}
              <span lang="ja">{pattern.pattern}</span>
            {/each}
          </p>
        </div>
        <a href={practiceHref(unitNo)} class="btn-ghost">Làm đề đầy đủ</a>
      </div>
    {/if}

    <section class="quiz-card" aria-labelledby="quiz-question-title">
      <div class="quiz-meta">
        <span class="quiz-kind">{quizKindLabel(current.kind)}</span>
        <span class="quiz-count">Câu {index + 1}/{quiz.length}</span>
        <span class="quiz-score">Đúng {correctCount}/{answeredCount}</span>
      </div>

      <div
        class="quiz-progress"
        role="progressbar"
        aria-label="Tiến độ bài tập"
        aria-valuemin="0"
        aria-valuemax={quiz.length}
        aria-valuenow={index + (answered ? 1 : 0)}
      >
        <div class="quiz-progress-fill" style={`width: ${progress}%`}></div>
      </div>

      <h2 id="quiz-question-title" class="quiz-prompt" tabindex="-1">
        {#if current.kind === 'cloze'}
          <span lang="ja">
            {#each current.prompt.split('____') as part, partIndex}
              {#if partIndex > 0}<span class="quiz-blank" aria-label="chỗ trống">____</span>{/if}{part}
            {/each}
          </span>
        {:else}
          <span>{current.prompt}</span>
        {/if}
      </h2>

      <div class="quiz-options" role="group" aria-label="Chọn đáp án">
        {#each current.options as option, optionIndex (option.no)}
          {@const isCorrect = option.no === current.correctNo}
          {@const isChosen = option.no === selectedNo}
          {@const optionState = !answered
            ? ''
            : isCorrect
              ? 'is-correct'
              : isChosen
                ? 'is-wrong'
                : 'is-dimmed'}
          <button
            type="button"
            class="quiz-option {optionState}"
            aria-disabled={answered}
            aria-pressed={isChosen}
            onclick={() => choose(option.no)}
          >
            <span class="quiz-option-letter">{letters[optionIndex] ?? optionIndex + 1}</span>
            <span class="quiz-option-body">
              <span class="quiz-option-pattern" lang="ja">{option.pattern}</span>
              {#if option.tag}
                <span class="quiz-option-tags">
                  {#each option.tag.split('・') as tag}
                    <span class="tag-badge" lang="ja">{tag}</span>
                  {/each}
                </span>
              {/if}
            </span>
            {#if answered && isCorrect}
              <CircleCheck
                size={20}
                strokeWidth={2.2}
                class="quiz-option-icon is-correct"
                aria-label="Đáp án đúng"
              />
            {:else if answered && isChosen}
              <CircleX
                size={20}
                strokeWidth={2.2}
                class="quiz-option-icon is-wrong"
                aria-label="Đáp án sai"
              />
            {/if}
          </button>
        {/each}
      </div>

      {#if answered}
        <section class="quiz-explain" aria-live="polite" aria-labelledby="quiz-explain-title">
          <h3 id="quiz-explain-title" class="quiz-explain-title">Giải thích đáp án</h3>
          <ul class="quiz-explain-list">
            {#each current.options as option (option.no)}
              {@const optionCorrect = option.no === current.correctNo}
              {@const optionChosen = option.no === selectedNo}
              <li
                class="quiz-explain-item"
                class:is-correct={optionCorrect}
                class:is-wrong={optionChosen && !optionCorrect}
              >
                <span class="quiz-explain-status">
                  {optionCorrect ? 'Đúng' : optionChosen ? 'Bạn chọn' : 'Sai'}
                </span>
                <div class="min-w-0">
                  <p class="quiz-explain-pattern" lang="ja">{option.pattern}</p>
                  <p class="quiz-explain-text">{optionExplanation(option)}</p>
                  {#if optionCorrect && current.promptVi}
                    <p class="quiz-explain-source">Ví dụ: {current.promptVi}</p>
                  {/if}
                  {#if optionCorrect}
                    <a href={patternHref(unitNo, option.no)} class="quiz-pattern-link">
                      Xem thẻ mẫu {option.no}
                    </a>
                  {/if}
                </div>
              </li>
            {/each}
          </ul>
        </section>

        <div class="quiz-actions">
          <button type="button" class="btn-primary" onclick={next}>
            {index + 1 >= quiz.length ? 'Xem kết quả' : 'Câu tiếp theo'}
            <ArrowRight size={16} strokeWidth={2.2} />
          </button>
        </div>
      {/if}
    </section>
  {:else if phase === 'result'}
    <section class="quiz-card quiz-result">
      <div class="quiz-result-icon" aria-hidden="true">
        <Trophy size={26} strokeWidth={2} />
      </div>
      <p class="quiz-kicker">
        Hoàn thành · Bài {unitNo}{isFocusMode ? ' · Ôn mẫu sai' : ''}
      </p>
      <h1 id="quiz-result-title" class="quiz-result-score" tabindex="-1">
        {correctCount}<span>/{quiz.length}</span>
      </h1>
      <p class="quiz-result-label">câu trả lời đúng · {percent}%</p>
      <p class="quiz-result-message">{resultMessage}</p>

      {#if previousRecord || bestFull}
        <p class="quiz-result-history">
          {#if previousRecord}
            Lần trước: <b>{previousRecord.correct}/{previousRecord.total}</b>
          {/if}
          {#if previousRecord && bestFull}
            <span aria-hidden="true">·</span>
          {/if}
          {#if bestFull}
            Tốt nhất (đề đầy đủ): <b>{bestFull.correct}/{bestFull.total}</b>
            ({quizPercent(bestFull)}%)
          {/if}
        </p>
      {/if}

      {#if wrongPatterns.length > 0}
        <div class="quiz-result-wrong">
          <p class="quiz-result-wrong-title">Mẫu cần xem lại ({wrongPatterns.length})</p>
          <ul class="quiz-result-wrong-list">
            {#each wrongPatterns as pattern (pattern.no)}
              <li>
                <a href={patternHref(unitNo, pattern.no)} class="quiz-pattern-link">
                  <span class="quiz-wrong-pattern" lang="ja">{pattern.pattern}</span>
                  <span class="quiz-pattern-sign">Mẫu {pattern.no}</span>
                </a>
              </li>
            {/each}
          </ul>
        </div>
      {/if}

      <div class="quiz-result-actions">
        {#if wrongPatterns.length > 0}
          <button type="button" class="btn-primary" onclick={retryWrong}>
            <RotateCcw size={15} strokeWidth={2.2} />
            Luyện lại {wrongPatterns.length} mẫu sai
          </button>
          <button type="button" class="btn-ghost" onclick={startReview}>
            <ListChecks size={16} strokeWidth={2.2} />
            Xem lại bài làm
          </button>
        {:else}
          <button type="button" class="btn-primary" onclick={startReview}>
            <ListChecks size={16} strokeWidth={2.2} />
            Xem lại bài làm
          </button>
        {/if}
        <button type="button" class="btn-ghost" onclick={restart}>
          <RotateCcw size={15} strokeWidth={2.2} />
          Làm lại
        </button>
        {#if isFocusMode}
          <a href={practiceHref(unitNo)} class="btn-ghost">Làm đề đầy đủ</a>
        {/if}
        <a href={unitHref(unitNo)} class="btn-ghost">
          <ArrowLeft size={15} strokeWidth={2.2} />
          Về bài học
        </a>
      </div>
    </section>
  {:else if phase === 'review'}
    <section class="quiz-review">
      <header class="quiz-review-head">
        <div>
          <p class="quiz-kicker">Xem lại bài làm · Bài {unitNo}</p>
          <h1 id="quiz-review-title" class="quiz-review-title" tabindex="-1">
            {correctCount}/{quiz.length} câu đúng
          </h1>
          <p class="quiz-review-sub">{meta.vi} · {percent}%</p>
        </div>
        <div class="quiz-review-actions">
          <button type="button" class="btn-ghost" onclick={() => (phase = 'result')}>
            Kết quả
          </button>
          <button type="button" class="btn-primary" onclick={restart}>
            <RotateCcw size={15} strokeWidth={2.2} />
            Làm lại
          </button>
          <a href={unitHref(unitNo)} class="btn-ghost">Về bài học</a>
        </div>
      </header>

      <ol class="quiz-review-list">
        {#each quiz as question, questionIndex (question.id)}
          {@const chosen = answers[questionIndex]}
          {@const chosenPattern = findOption(question, chosen)}
          {@const correctPattern = findOption(question, question.correctNo)}
          {@const questionCorrect = chosen === question.correctNo}
          <li
            class="quiz-review-item"
            class:is-correct={questionCorrect}
            class:is-wrong={chosen !== null && !questionCorrect}
          >
            <div class="quiz-review-item-head">
              <span class="quiz-review-no">Câu {questionIndex + 1}</span>
              <span
                class="quiz-review-badge {questionCorrect
                  ? 'is-correct'
                  : chosen
                    ? 'is-wrong'
                    : ''}"
              >
                {questionCorrect ? 'Đúng' : chosen ? 'Sai' : 'Chưa làm'}
              </span>
              <span class="quiz-review-kind">{quizKindLabel(question.kind)}</span>
            </div>

            <div class="quiz-review-prompt">
              {#if question.kind === 'cloze'}
                <span lang="ja">
                  {#each question.prompt.split('____') as part, partIndex}
                    {#if partIndex > 0}<span class="quiz-blank">____</span>{/if}{part}
                  {/each}
                </span>
              {:else}
                {question.prompt}
              {/if}
            </div>

            <p class="quiz-review-answer">
              Bạn chọn:
              <b lang={chosenPattern ? 'ja' : undefined}>{chosenPattern?.pattern ?? '—'}</b>
              · Đáp án: <b lang="ja">{correctPattern?.pattern ?? '—'}</b>
            </p>

            <details class="quiz-review-details" open={!questionCorrect}>
              <summary>Lời giải chi tiết</summary>
              <ul class="quiz-explain-list">
                {#each question.options as option (option.no)}
                  {@const optionCorrect = option.no === question.correctNo}
                  <li class="quiz-explain-item" class:is-correct={optionCorrect}>
                    <span class="quiz-explain-status">
                      {optionCorrect ? 'Đúng' : 'Sai'}
                    </span>
                    <div class="min-w-0">
                      <p class="quiz-explain-pattern" lang="ja">{option.pattern}</p>
                      <p class="quiz-explain-text">{optionExplanation(option)}</p>
                      {#if optionCorrect && question.promptVi}
                        <p class="quiz-explain-source">Ví dụ: {question.promptVi}</p>
                      {/if}
                      {#if optionCorrect}
                        <a href={patternHref(unitNo, option.no)} class="quiz-pattern-link">
                          Xem thẻ mẫu {option.no}
                        </a>
                      {/if}
                    </div>
                  </li>
                {/each}
              </ul>
            </details>
          </li>
        {/each}
      </ol>

      <div class="quiz-review-footer">
        <button type="button" class="btn-primary" onclick={restart}>
          <RotateCcw size={15} strokeWidth={2.2} />
          Làm lại bài tập
        </button>
        <a href={unitHref(unitNo)} class="btn-ghost">Về bài học</a>
      </div>
    </section>
  {:else}
    <section class="quiz-card quiz-state">
      <p class="quiz-kicker">Bài {unitNo} · Luyện tập JLPT</p>
      <h1 class="quiz-state-title">Chưa tạo được đề luyện tập</h1>
      <p class="quiz-state-text">
        Bài này chưa có đủ dữ liệu mẫu ngữ pháp để tạo 20 câu hỏi. Bạn thử tải lại trang nhé.
      </p>
      <div class="quiz-state-actions">
        <button type="button" class="btn-primary" onclick={retryLoad}>Thử lại</button>
        <a href={unitHref(unitNo)} class="btn-ghost">Về bài học</a>
      </div>
    </section>
  {/if}
</div>
