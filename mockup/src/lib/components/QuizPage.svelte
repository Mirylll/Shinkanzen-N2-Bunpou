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
  import type { GrammarPattern, Unit } from '$lib/types';
  import { loadUnit } from '$lib/data/load';
  import { ROADMAP } from '$lib/data/catalog.generated';
  import { unitHref } from '$lib/nav';
  import {
    buildQuiz,
    optionExplanation,
    quizKindLabel,
    type QuizQuestion,
  } from '$lib/quiz';

  let { unitNo }: { unitNo: string } = $props();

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

  const meta = $derived.by(() => {
    const row = ROADMAP.find((r) => r.no === unitNo);
    return { vi: row?.nameVi ?? `Bài ${unitNo}`, ja: row?.nameJa ?? '' };
  });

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

  const resultMessage = $derived(
    percent >= 90
      ? 'Tuyệt vời! Bạn đã nắm rất chắc ngữ pháp của bài này.'
      : percent >= 70
        ? 'Khá tốt! Xem lại vài câu sai để chắc kiến thức hơn nhé.'
        : 'Đừng lo, xem lại lời giải rồi làm lại sẽ nhớ lâu hơn.'
  );

  $effect(() => {
    const no = unitNo;
    void loadAttempt;
    let cancelled = false;
    loading = true;
    failed = false;
    unit = null;
    quiz = [];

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
    if (!loaded) return;

    const built = buildQuiz(loaded, 20, currentAttempt);
    quiz = built;
    index = 0;
    answers = Array.from({ length: built.length }, () => null);
    phase = 'quiz';
  });

  function scrollTop() {
    requestAnimationFrame(() => {
      document.getElementById('quiz-top')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  function choose(no: string) {
    if (!current || answers[index] !== null) return;
    answers = answers.map((value, answerIndex) => (answerIndex === index ? no : value));
  }

  function next() {
    if (!current || answers[index] === null) return;
    if (index + 1 >= quiz.length) {
      phase = 'result';
    } else {
      index += 1;
    }
    scrollTop();
  }

  function restart() {
    attempt += 1;
    scrollTop();
  }

  function startReview() {
    phase = 'review';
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

<svelte:head>
  <title>Luyện tập JLPT · Bài {unitNo} — Shinkanzen N2</title>
  <meta
    name="description"
    content={`20 câu bài tập JLPT N2 cho Bài ${unitNo} — ${meta.vi}: chọn đáp án, xem giải thích từng lựa chọn và review lại bài làm.`}
  />
</svelte:head>

<div id="quiz-top" class="quiz-shell">
  <a href={unitHref(unitNo)} class="quiz-back">
    <ArrowLeft size={15} strokeWidth={2.2} />
    Về Bài {unitNo}
  </a>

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
    <header class="quiz-header">
      <p class="quiz-kicker">JLPT N2 · Luyện tập · Bài {unitNo}</p>
      <h1 class="quiz-title">Luyện tập ngữ pháp</h1>
      <p class="quiz-subtitle">
        {meta.vi}
        <span class="quiz-subtitle-ja" lang="ja">{meta.ja}</span>
      </p>
    </header>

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

      <h2 id="quiz-question-title" class="quiz-prompt">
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
            disabled={answered}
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
      <p class="quiz-kicker">Hoàn thành · Bài {unitNo}</p>
      <h1 class="quiz-result-score">{correctCount}<span>/{quiz.length}</span></h1>
      <p class="quiz-result-label">câu trả lời đúng · {percent}%</p>
      <p class="quiz-result-message">{resultMessage}</p>
      <div class="quiz-result-actions">
        <button type="button" class="btn-primary" onclick={startReview}>
          <ListChecks size={16} strokeWidth={2.2} />
          Xem lại bài làm
        </button>
        <button type="button" class="btn-ghost" onclick={restart}>
          <RotateCcw size={15} strokeWidth={2.2} />
          Làm lại
        </button>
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
          <h1 class="quiz-review-title">{correctCount}/{quiz.length} câu đúng</h1>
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
