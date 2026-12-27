<script lang="ts">
  import UnitPage from '$lib/components/UnitPage.svelte';

  let { data } = $props();
</script>

<UnitPage unitNo="01" initialUnit={data.unit} />
