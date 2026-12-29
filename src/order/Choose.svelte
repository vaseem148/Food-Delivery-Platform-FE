<script lang="ts">
  import DoorPage from '../eat/DoorPage.svelte';
  import { eating as app } from '../eat/state.svelte.ts';
  import Towers from '../web/Towers.svelte';

  let chosen = $state<{ door: number; floor: number } | null>(null);
</script>

<main class="choose">
  {#if chosen}
    <Towers
      plan={app.plan!}
      now={() => app.link?.now ?? 0}
      bind:chosen
      panel={448}
      label="The towers of Dubai Marina. Click one to live there"
      how="Click your tower. Drag to move, scroll to come nearer, drag with the right button to turn."
    />
  {/if}
  <section aria-label="Your door"><DoorPage bind:chosen /></section>
</main>

<style>
  .choose {
    position: relative;
    overflow: hidden;
    min-height: 0;
    background: var(--ice);
  }
  section {
    position: absolute;
    inset: 20px auto 20px 24px;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    width: 400px;
    max-height: 720px;
    padding: 8px 6px 6px;
    border-radius: 18px;
    background: var(--paper);
    box-shadow: 0 18px 50px #0b1b2633;
  }
</style>
