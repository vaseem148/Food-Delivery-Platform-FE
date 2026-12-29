<script lang="ts">
  import { onMount } from 'svelte';
  import { embedded } from '../lib/shared.ts';
  import Pages from './Pages.svelte';
  import { eating as app } from './state.svelte.ts';

  onMount(() => {
    void app.start();
    if (embedded) void import('../auto/eat.ts').then(({ begin }) => begin(app));
  });
</script>

<Pages />
