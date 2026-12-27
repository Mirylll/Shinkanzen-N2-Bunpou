<script lang="ts">
  import QuizPage from '$lib/components/QuizPage.svelte';

  let { data } = $props();
</script>

<QuizPage unitNo={data.unitNo} initialUnit={data.unit} />
