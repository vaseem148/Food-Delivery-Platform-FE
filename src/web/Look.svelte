<script lang="ts">
  // The three buttons for those who have no mouse, or no patience for it.
  import type { Shot } from '../city/director.ts';
  import type { Grip } from '../city/grip.ts';
  import Icon from '../ui/Icon.svelte';

  const { grip, now, held }: { grip: Grip; now: () => Shot | undefined; held?: () => void } = $props();
  const act = (doing: () => boolean) => () => {
    if (doing()) held?.();
  };
</script>

<div>
  <button aria-label="Turn the city" onclick={act(() => grip.turn(0.4, now()))}><Icon name="again" size={18} /></button>
  <button aria-label="Nearer" onclick={act(() => grip.nearer(0.7, now()))}><Icon name="plus" size={18} /></button>
  <button aria-label="Further away" onclick={act(() => grip.nearer(1.4, now()))}><Icon name="minus" size={18} /></button>
</div>

<style>
  div {
    display: flex;
    flex-wrap: wrap;
    border-radius: 11px;
    background: #fffffff5;
  }
  button {
    display: grid;
    place-items: center;
    width: 42px;
    height: 42px;
  }
</style>
