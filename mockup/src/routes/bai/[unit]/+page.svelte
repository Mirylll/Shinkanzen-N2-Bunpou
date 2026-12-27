<script lang="ts">
  import UnitPage from '$lib/components/UnitPage.svelte';

  let { data } = $props();
</script>

<UnitPage unitNo={data.unitNo} initialUnit={data.unit} />
