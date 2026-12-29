<script lang="ts">
  import { untrack } from 'svelte';
  import { embedded } from '../lib/shared.ts';
  import { floorAt } from '../city/plan.ts';
  import Icon from '../ui/Icon.svelte';
  import { eating as app } from './state.svelte.ts';

  /** On a wide screen the city is next to this. It shows what is chosen here, and here is chosen what somebody clicks there. */
  let { chosen = $bindable(null) }: { chosen?: { door: number; floor: number } | null } = $props();
  let sought = $state('');
  let draft = $state({ ...app.home });
  $effect(() => {
    chosen = { door: draft.door, floor: draft.floor };
  });
  $effect(() => {
    const door = chosen?.door;
    untrack(() => door !== undefined && door !== draft.door && pick(door));
  });
  const doors = $derived(app.plan?.doors ?? []);
  const tower = $derived(doors[draft.door]);
  const found = $derived.by(() => {
    const words = sought.trim().toLowerCase();
    if (!words) return [];
    return doors
      .map((door, i) => ({ door, i }))
      .filter(({ door }) => door.name.toLowerCase().includes(words))
      .slice(0, 12);
  });
  const height = $derived(app.plan && tower ? Math.round(floorAt(app.plan, tower, draft.floor)) : 0);

  const pick = (i: number) => {
    const floor = Math.min(draft.floor, doors[i].floors);
    draft = { ...draft, door: i, floor, flat: floor * 100 + (draft.flat % 100 || 1) };
    sought = '';
  };
  const toFloor = (floor: number) => {
    const to = Math.max(1, Math.min(tower.floors, Math.round(floor)));
    if (to !== draft.floor) draft = { ...draft, floor: to, flat: to * 100 + (draft.flat % 100 || 1) };
  };
  // On the big screen the real tower lights up while a finger moves over this one.
  $effect(() => {
    if (embedded) parent.postMessage({ luqma: 'look', door: draft.door, floor: draft.floor }, location.origin);
  });
  $effect(() => () => {
    if (embedded) parent.postMessage({ luqma: 'look', door: null }, location.origin);
  });

  let facade = $state<HTMLElement>()!;
  const slideTo = (y: number) => {
    const box = facade.getBoundingClientRect();
    toFloor(((box.bottom - y) / box.height) * tower.floors + 0.5);
  };
  const slide = (event: PointerEvent) => {
    if (event.type === 'pointerdown') facade.setPointerCapture(event.pointerId);
    else if (!facade.hasPointerCapture(event.pointerId)) return;
    slideTo(event.clientY);
  };
  $effect(() => {
    const own = facade;
    if (!embedded || !own) return;
    const by = (event: Event) => slideTo((event as PointerEvent).clientY);
    own.addEventListener('luqma-slide', by);
    return () => own.removeEventListener('luqma-slide', by);
  });
  const keys = (event: KeyboardEvent) => {
    const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[event.key];
    if (!by) return;
    event.preventDefault();
    toFloor(draft.floor + by);
  };
  const done = () => {
    const first = app.homeless;
    app.move({ ...draft, tower: tower.name, name: draft.name.trim() || 'Hana' });
    if (!first) app.back();
  };
</script>

<header>
  {#if !app.homeless}<button aria-label="Back" onclick={() => app.back()}><Icon name="back" /></button>{/if}
  <h1 class={{ alone: app.homeless }}>{app.homeless ? 'Where do you live?' : 'Your door'}</h1>
</header>

<div class="find">
  <Icon name="search" size={20} />
  <input type="search" bind:value={sought} placeholder="Find one of {doors.length} towers" aria-label="Find your tower" />
</div>
{#if sought.trim()}
  <ul class="scroll">
    {#each found as { door, i } (i)}
      <li><button data-a="tower:{i}" onclick={() => pick(i)}>{door.name}<small>{door.floors} floors</small></button></li>
    {:else}
      <li class="none">There is no tower with this name on our map.</li>
    {/each}
  </ul>
{:else if tower}
  <div class="body">
    <div
      class="facade"
      bind:this={facade}
      role="slider"
      tabindex="0"
      aria-label="Floor"
      aria-orientation="vertical"
      aria-valuemin="1"
      aria-valuemax={tower.floors}
      aria-valuenow={draft.floor}
      data-a="facade"
      style:--floors={tower.floors}
      onpointerdown={slide}
      onpointermove={slide}
      onkeydown={keys}
    >
      <i style:bottom="{((draft.floor - 1) / tower.floors) * 100}%"></i>
    </div>
    <div class="says">
      <h2>{tower.name}</h2>
      <p class="num">{draft.floor}<small>of {tower.floors}</small></p>
      <p class="high">{height} m above the street. Slide over the tower to choose your floor.</p>
      <label>
        Flat<input
          inputmode="numeric"
          maxlength="5"
          value={draft.flat}
          onchange={(e) => (draft.flat = Math.max(1, Math.min(65535, parseInt(e.currentTarget.value) || draft.flat)))}
        />
      </label>
      {#if !app.account}
        <label>Name at the door<input maxlength="24" bind:value={draft.name} autocomplete="off" /></label>
      {/if}
    </div>
  </div>
  <footer><button class="go" data-a="here" onclick={done}>Bring it here</button></footer>
{/if}

<style>
  header {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 10px 10px 6px 4px;
    padding-top: max(10px, env(safe-area-inset-top));
  }
  header button {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
  }
  h1 {
    font-size: 25px;
    letter-spacing: -0.02em;
  }
  .alone {
    padding: 8px 10px;
  }
  .find {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 0 14px;
    padding-left: 12px;
    border-radius: 12px;
    background: var(--ice);
  }
  .find input {
    flex: 1;
    min-width: 0;
    height: 48px;
    border: 0;
    background: none;
  }
  .find input::placeholder {
    color: var(--soft);
  }
  ul {
    flex: 1;
    padding: 8px 14px;
  }
  li button {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    min-height: 50px;
    border-bottom: 1px solid var(--line);
    font-weight: 600;
  }
  li small {
    color: var(--soft);
    font-weight: 400;
  }
  .none {
    padding: 16px 0;
    color: var(--soft);
  }
  .body {
    display: grid;
    flex: 1;
    grid-template: minmax(min-content, 1fr) / 38% 1fr;
    gap: 22px;
    overflow-y: auto;
    min-height: 0;
    padding: 18px 14px 8px;
  }
  .facade {
    --row: calc(100% / var(--floors));
    position: relative;
    border: 2px solid var(--ink);
    border-bottom-width: 5px;
    border-radius: 6px 6px 0 0;
    background:
      linear-gradient(
        90deg,
        var(--paper) 0 10%,
        transparent 10% 28%,
        var(--paper) 28% 32%,
        transparent 32% 48%,
        var(--paper) 48% 52%,
        transparent 52% 68%,
        var(--paper) 68% 72%,
        transparent 72% 90%,
        var(--paper) 90%
      ),
      repeating-linear-gradient(0deg, var(--paper) 0 2px, transparent 2px 8px), #cbdae2;
    cursor: ns-resize;
    touch-action: none;
  }
  .facade i {
    position: absolute;
    right: -10px;
    left: -10px;
    height: max(var(--row), 9px);
    border-radius: 3px;
    background: var(--go);
    transition: bottom 0.08s linear;
  }
  .says {
    align-self: center;
    min-width: 0;
  }
  h2 {
    font-size: 21px;
  }
  .num {
    padding: 8px 0 6px;
    font-size: 78px;
    font-weight: 600;
    letter-spacing: -0.05em;
    line-height: 0.95;
  }
  .num small {
    padding-left: 8px;
    color: var(--soft);
    font: 17px var(--text);
    letter-spacing: 0;
  }
  .high {
    padding-bottom: 14px;
    color: var(--soft);
    font-size: 14.5px;
  }
  label {
    display: block;
    padding-top: 8px;
    color: var(--soft);
    font-size: 14px;
  }
  label input {
    width: 100%;
    height: 44px;
    padding: 0 12px;
    border: 1.5px solid var(--line);
    border-radius: 10px;
    background: none;
    color: var(--ink);
    font-size: 16px;
    font-weight: 600;
  }
  footer {
    padding: 10px 14px max(12px, env(safe-area-inset-bottom));
  }
  .go {
    width: 100%;
  }
</style>
