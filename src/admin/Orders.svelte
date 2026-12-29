<script lang="ts">
  import type { Checked, Why } from '../lib/types.ts';
  import { clock, money, plural } from '../lib/words.ts';
  import Icon from '../ui/Icon.svelte';
  import { byDay, dayName, dayOf } from '../web/days.ts';
  import Splash from '../web/Splash.svelte';
  import type { Where } from '../web/where.svelte.ts';
  import { office as app } from './state.svelte.ts';

  const { where }: { where: Where } = $props();
  let books = $state.raw<Checked[] | null>(null);
  $effect(() => {
    const look = async () => {
      const said = await app.account!.call<Checked[]>('past');
      if (typeof said !== 'string') books = said;
    };
    void look();
    const beat = setInterval(look, 15_000);
    return () => clearInterval(beat);
  });

  type Which = 'all' | 'late' | 'off' | 'web';
  const kinds: { id: Which; name: string }[] = [
    { id: 'all', name: 'All' },
    { id: 'late', name: 'Too late' },
    { id: 'off', name: 'Called off' },
    { id: 'web', name: 'From the website' },
  ];
  const why: Record<Why, string> = {
    customer: 'The customer took it back',
    kitchen: 'The kitchen said no',
    silence: 'The kitchen did not answer',
    empty: 'Everything was sold out',
  };
  let sought = $state('');
  let which = $state<Which>('all');
  let most = $state(100);

  const today = $derived(dayOf(app.now));
  /** Minutes after the last one that was promised. */
  const over = ({ done, promise }: Checked) => (done && promise ? Math.ceil((done - promise[1]) / 60_000) : 0);
  const tower = (door: number) => app.plan!.doors[door]?.name ?? '';
  const shop = (n: number) => app.menu[n]?.name ?? '';
  const fits: Record<Which, (order: Checked) => boolean> = {
    all: () => true,
    late: (order) => over(order) > 0,
    off: ({ off }) => off !== null,
    web: ({ mine }) => mine,
  };
  const rows = $derived.by(() => {
    const words = sought.trim().toLowerCase().split(/\s+/);
    return (books ?? []).filter((order) => {
      const text = `${order.id} ${order.name} ${shop(order.shop)} ${tower(order.door)} ${order.rider ?? ''}`.toLowerCase();
      return fits[which](order) && words.every((word) => text.includes(word));
    });
  });
</script>

{#if !books}<Splash />
{:else}
  <main class="scroll">
    <header>
      <h1>{which === 'all' && !sought.trim() ? 'What went out' : plural(rows.length, 'order')}</h1>
      <input type="search" bind:value={sought} placeholder="Number, name, tower, rider" aria-label="Search the orders" />
      <div class="kinds strip" role="radiogroup" aria-label="Which orders">
        {#each kinds as { id, name } (id)}
          <button role="radio" aria-checked={which === id} onclick={() => ([which, most] = [id, 100])}>{name}</button>
        {/each}
      </div>
    </header>
    {#each byDay(rows.slice(0, most), ({ placed }) => placed) as { day, rows: some } (day)}
      <h2>{dayName(day, today)}</h2>
      <ul>
        {#each some as order (order.id)}
          {const late = $derived(over(order))}
          <li class={{ off: order.off }}>
            <span class="num id">{order.id}</span>
            <span class="num time">{clock(order.placed)}</span>
            <span class="who">
              <b>
                {order.name}{#if order.mine}<i>website</i>{/if}
              </b><small>{tower(order.door)}, floor {order.floor}</small>
            </span>
            <span class="from">
              <a href={where.to('restaurants', app.menu[order.shop]?.id ?? '')} onclick={where.follow}>{shop(order.shop)}</a>
              <small>{order.rider ? `with ${order.rider}` : 'no rider'}</small>
            </span>
            <span class="end">
              {#if order.off}<b>Called off</b><small>{why[order.off]}</small>
              {:else if order.done}
                <b class={['num', { late: late > 0 }]}>{clock(order.done)}</b>
                <small class={{ late: late > 0 }}>{late > 0 ? `${late} min too late` : 'in time'}</small>
              {/if}
            </span>
            <span class="num stars">
              {#if order.stars}<Icon name="star" size={15} fill />{order.stars}{/if}
            </span>
            <span class="num end sum">
              {order.off ? '' : money(order.total)}<small>{order.off ? '' : `${money(order.ours)} for us`}</small>
            </span>
          </li>
        {/each}
      </ul>
    {:else}
      <p class="none">{books.length ? 'No order is like that.' : 'Nothing has gone out yet.'}</p>
    {/each}
    {#if rows.length > most}
      <button class="plain more" onclick={() => (most += 200)}>Show {Math.min(200, rows.length - most)} more</button>
    {/if}
  </main>
{/if}

<style>
  main {
    min-height: 0;
    padding: 0 30px 40px;
    container-type: inline-size;
  }
  header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
    padding: 26px 0 8px;
  }
  h1 {
    flex: 1;
    min-width: 200px;
    font-size: 38px;
    letter-spacing: -0.04em;
  }
  input {
    width: 270px;
    height: 46px;
    padding: 0 14px;
    border: 1.5px solid var(--line);
    border-radius: 12px;
    background: #fff;
  }
  .kinds {
    display: flex;
    gap: 2px;
    padding: 3px;
    border-radius: 12px;
    background: #e6eef2;
  }
  .kinds button {
    height: 40px;
    padding: 0 13px;
    border-radius: 9px;
    font-weight: 600;
    white-space: nowrap;
  }
  .kinds [aria-checked='true'] {
    background: var(--ink);
    color: #fff;
  }
  h2 {
    position: sticky;
    z-index: 1;
    top: 0;
    padding: 14px 0 8px;
    background: #f6fafb;
    font-size: 19px;
  }
  li {
    display: grid;
    grid-template-columns: 66px 54px minmax(130px, 1.2fr) minmax(130px, 1fr) minmax(110px, 0.9fr) 40px 96px;
    align-items: center;
    gap: 16px;
    padding: 8px 0;
    border-top: 1px solid var(--line);
  }
  .id {
    font-size: 19px;
    font-weight: 600;
  }
  .time {
    color: var(--soft);
  }
  li span {
    min-width: 0;
  }
  b,
  a,
  small {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  b,
  a {
    color: inherit;
    font-weight: 600;
    text-decoration: none;
  }
  a {
    min-height: 25px;
  }
  a:hover {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  small {
    color: var(--soft);
    font: 14.5px var(--text);
  }
  i {
    margin-left: 8px;
    padding: 1px 6px;
    border-radius: 5px;
    background: var(--go-pale);
    font-size: 13px;
    font-style: normal;
    font-weight: 500;
  }
  .late {
    color: var(--go-deep);
  }
  .end {
    text-align: right;
  }
  .sum {
    font-size: 17px;
    font-weight: 600;
  }
  .stars {
    display: flex;
    align-items: center;
    gap: 3px;
    font-weight: 600;
  }
  .off .who,
  .off .from,
  .off .id {
    color: var(--soft);
  }
  .none {
    padding: 22px 0;
    color: var(--soft);
  }
  .more {
    margin: 14px auto 0;
  }
  @container (max-width: 820px) {
    li {
      grid-template-columns: 58px minmax(0, 1fr) auto;
      gap: 2px 12px;
      padding: 10px 0;
    }
    .time {
      grid-column: 1;
      grid-row: 2;
    }
    .who {
      grid-column: 2;
      grid-row: 1;
    }
    .from {
      grid-column: 2;
      grid-row: 2;
    }
    .from a {
      font-weight: 400;
    }
    .from small,
    .stars {
      display: none;
    }
    .sum {
      grid-column: 3;
      grid-row: 2;
    }
    .sum small {
      display: none;
    }
  }
  @media (max-width: 759px) {
    main {
      padding: 0 16px 30px;
    }
    header {
      padding-top: 18px;
    }
    h1 {
      flex-basis: 100%;
      font-size: 30px;
    }
    input {
      width: 100%;
    }
    .kinds {
      overflow-x: auto;
      width: 100%;
      scrollbar-width: none;
    }
  }
</style>
