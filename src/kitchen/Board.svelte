<script lang="ts">
  import { flip } from 'svelte/animate';
  import { fly } from 'svelte/transition';
  import { cooking as app, type Column } from './state.svelte.ts';
  import TicketCard from './TicketCard.svelte';

  // The city of the websites goes on at eleven, as soon as the last bag of the evening is home.
  const hour = $derived((app.now % 86_400_000) / 3_600_000);
  const late = $derived(Boolean(app.account) && (hour >= 23 || hour < 11));
  const columns: { id: Column; name: string; none: string }[] = $derived([
    {
      id: 'placed',
      name: 'New',
      none: late ? 'It is late. The next order comes at eleven in the morning.' : 'Nothing new. The next order rings here.',
    },
    { id: 'cooking', name: 'Cooking', none: 'The stoves are free.' },
    { id: 'ready', name: 'Ready', none: 'Nothing is waiting for a rider.' },
  ]);
  const move = (event: KeyboardEvent, i: number) => {
    const by = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!by) return;
    app.column = columns[(i + by + 3) % 3].id;
    document.getElementById(`tab-${app.column}`)?.focus();
  };
</script>

<div class="board">
  <div class="tabs" role="tablist" aria-label="Orders">
    {#each columns as column, i (column.id)}
      {const n = $derived(app.of(column.id).length)}
      <button
        role="tab"
        id="tab-{column.id}"
        data-a="tab:{column.id}"
        aria-selected={app.column === column.id}
        aria-controls="col-{column.id}"
        tabindex={app.column === column.id ? 0 : -1}
        class={{ rings: column.id === 'placed' && n > 0 }}
        onclick={() => (app.column = column.id)}
        onkeydown={(event) => move(event, i)}
      >
        {column.name}<span class="num">{n}</span>
      </button>
    {/each}
  </div>

  <div class="columns">
    {#each columns as column (column.id)}
      <section id="col-{column.id}" class={['scroll', { on: app.column === column.id }]} aria-label={column.name}>
        <h2>{column.name}<span class="num">{app.of(column.id).length}</span></h2>
        <ul>
          {#each app.of(column.id) as ticket (ticket.id)}
            <li in:fly={{ y: -14, duration: 220 }} animate:flip={{ duration: 220 }}><TicketCard {ticket} /></li>
          {:else}
            <li class="none">{column.none}</li>
          {/each}
        </ul>
      </section>
    {/each}
  </div>
</div>

<style>
  .board {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    container-type: inline-size;
  }
  .tabs {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 4px;
    padding: 0 10px;
  }
  .tabs button {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    height: 46px;
    border-radius: 12px 12px 0 0;
    color: var(--soft);
    font-weight: 600;
  }
  .tabs span,
  h2 span {
    min-width: 24px;
    padding: 1px 6px;
    border-radius: 7px;
    background: #d3dfe6;
    color: var(--ink);
    font-size: 14.5px;
    text-align: center;
  }
  .tabs [aria-selected='true'] {
    background: #f6fafb;
    color: var(--ink);
  }
  .tabs .rings span {
    background: var(--go);
  }
  .columns {
    display: grid;
    flex: 1;
    min-height: 0;
    background: #f6fafb;
  }
  section {
    display: none;
    min-height: 0;
    padding: 12px 10px 24px;
  }
  section.on {
    display: block;
  }
  /* The tab says it already. */
  h2 {
    position: absolute;
    overflow: hidden;
    width: 1px;
    height: 1px;
    clip-path: inset(50%);
  }
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 330px), 1fr));
    align-items: start;
    gap: 10px;
  }
  .none {
    padding: 26px 6px;
    color: var(--soft);
  }
  @container (min-width: 980px) {
    ul {
      grid-template-columns: minmax(0, 1fr);
    }
    .tabs {
      display: none;
    }
    .columns {
      grid-template-columns: repeat(3, 1fr);
      gap: 1px;
      background: #cfdce3;
      border-top: 1px solid #cfdce3;
    }
    section {
      display: block;
      padding: 0 14px 24px;
      background: #f0f5f8;
    }
    h2 {
      position: sticky;
      z-index: 2;
      top: 0;
      display: flex;
      width: auto;
      height: auto;
      clip-path: none;
      align-items: center;
      gap: 9px;
      margin: 0 -14px;
      padding: 14px;
      background: #f0f5f8;
      font-size: 19px;
    }
  }
</style>
