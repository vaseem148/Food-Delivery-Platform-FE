<script lang="ts">
  import { cooking as app } from '../kitchen/state.svelte.ts';
  import { photo } from '../lib/menu.ts';
  import type { Sold } from '../lib/types.ts';
  import { aed, clock, money, plural } from '../lib/words.ts';
  import Icon from '../ui/Icon.svelte';
  import { byDay, dayName, dayOf } from '../web/days.ts';
  import Splash from '../web/Splash.svelte';
  import type { Where } from '../web/where.svelte.ts';
  import { csv } from './sums.ts';

  const { where }: { where: Where } = $props();
  type Which = 'all' | 'web' | 'late' | 'off';
  const kinds: { id: Which; name: string }[] = [
    { id: 'all', name: 'All' },
    { id: 'web', name: 'From the website' },
    { id: 'late', name: 'Packed late' },
    { id: 'off', name: 'Called off' },
  ];
  let sought = $state('');
  let which = $state<Which>('all');
  let most = $state(120);

  const shop = $derived(app.shop!);
  const today = $derived(dayOf(app.now));
  const late = ({ accepted, minutes, ready }: Sold) =>
    accepted === null || minutes === null || ready === null ? 0 : Math.round((ready - accepted) / 60_000 - minutes);
  const fits: Record<Which, (order: Sold) => boolean> = {
    all: () => true,
    web: ({ mine }) => mine,
    late: (order) => late(order) > 2,
    off: ({ off }) => off !== null,
  };
  const rows = $derived.by(() => {
    const words = sought.trim().toLowerCase();
    const says = ({ id, name, rider, lines }: Sold) =>
      [id, name, rider, ...lines.map(({ dish }) => shop.dishes[dish].name)].join(' ').toLowerCase();
    return (app.books ?? [])
      .filter((order) => fits[which](order) && (!words || says(order).includes(words)))
      .toSorted((a, b) => b.placed - a.placed);
  });
  const chosen = $derived(Number(where.parts[1]) || null);
  const asked = $derived((app.books ?? []).find(({ id }) => id === chosen) ?? null);
  /** Next to the list there is always an order to read: the newest, until somebody chooses. */
  const shown = $derived(asked ?? rows[0] ?? null);
  const why = {
    customer: 'The customer took it back.',
    kitchen: 'You could not cook it.',
    silence: 'Nobody answered in time.',
    empty: 'Every dish was sold out.',
  };

  const save = () => {
    const head = [
      'order',
      'day',
      'ordered',
      'customer',
      'dishes',
      'food',
      'for you',
      'minutes said',
      'minutes late',
      'delivered',
      'stars',
    ];
    const body = rows.map((order) => [
      order.id,
      dayOf(order.placed),
      clock(order.placed),
      order.name,
      order.lines.map(({ n, dish }) => `${n} ${shop.dishes[dish].name}`).join('; '),
      (order.food / 100).toFixed(2),
      (order.taken / 100).toFixed(2),
      order.minutes,
      order.ready === null ? null : late(order),
      order.done === null ? 'called off' : clock(order.done),
      order.stars,
    ]);
    // With the mark in front Excel reads names in every script.
    const address = URL.createObjectURL(new Blob(['\ufeff' + csv([head, ...body])], { type: 'text/csv' }));
    Object.assign(document.createElement('a'), { href: address, download: `${shop.id}-orders.csv` }).click();
    setTimeout(() => URL.revokeObjectURL(address), 1000);
  };
</script>

{#if !app.books}<Splash />
{:else}
  <main class={{ open: asked }}>
    <h1 class="hide">History</h1>
    <section class="list scroll" aria-label="Orders">
      <div class="head">
        <p class="title" aria-hidden="true">History</p>
        <button class="save" onclick={save} disabled={!rows.length}>Save as CSV</button>
        <label>
          <Icon name="search" size={19} />
          <input type="search" bind:value={sought} placeholder="Number, name, dish or rider" aria-label="Find an order" />
        </label>
        <div class="kinds" role="radiogroup" aria-label="Which orders">
          {#each kinds as { id, name } (id)}
            <button role="radio" aria-checked={which === id} onclick={() => ((which = id), (most = 120))}>{name}</button>
          {/each}
        </div>
      </div>
      {#each byDay(rows.slice(0, most), ({ placed }) => placed) as { day, rows: some } (day)}
        <h2>{dayName(day, today)}<small>{plural(some.length, 'order')}</small></h2>
        <ul>
          {#each some as order (order.id)}
            <li>
              <a href={where.to('history', order.id)} aria-current={order === shown ? 'true' : undefined} onclick={where.follow}>
                <b class="num">{order.id}</b>
                <span>
                  <strong>{order.name}</strong>
                  <small>{order.lines.map(({ n, dish }) => `${n > 1 ? `${n} ` : ''}${shop.dishes[dish].name}`).join(', ')}</small>
                </span>
                <span class="num end">
                  {order.off ? 'Called off' : money(order.taken)}<small>{clock(order.placed)}</small>
                </span>
              </a>
            </li>
          {/each}
        </ul>
      {:else}
        <p class="none">{app.books.length ? 'No order is like that.' : 'What has gone out is kept here.'}</p>
      {/each}
      {#if rows.length > most}
        <button class="plain more" onclick={() => (most += 200)}>Show {Math.min(200, rows.length - most)} more</button>
      {/if}
    </section>

    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <section class="one scroll" aria-label="One order" tabindex="0">
      {#if shown}
        {const off = $derived(shown.off)}
        <div class="sheet">
          <button class="back" onclick={() => where.go('history')}><Icon name="back" size={18} /> All orders</button>
          <p class="num big">{shown.id}</p>
          <h2>{shown.name}, {dayName(dayOf(shown.placed), today).toLowerCase()} at {clock(shown.placed)}</h2>
          {#if off}<p class="off">{why[off]} Nothing was charged.</p>{/if}
          <ul class="lines">
            {#each shown.lines as line, i (i)}
              {const dish = $derived(shop.dishes[line.dish])}
              <li class={{ out: line.plate === 'gone' }}>
                <img src={photo(dish, true)} alt="" width="64" height="50" />
                <span>
                  {line.n} × {dish.name}
                  <small>
                    {dish.extras
                      .filter((_, e) => (line.extras >> e) & 1)
                      .map(([name]) => name)
                      .join(', ')}
                  </small>
                </span>
                <span class="num">{money(line.price * line.n)}</span>
              </li>
            {/each}
          </ul>
          {#if shown.note}<p class="note"><Icon name="note" size={18} />{shown.note}</p>{/if}
          {#if !off}
            <dl>
              <div>
                <dt>Food</dt>
                <dd class="num">{money(shown.food)}</dd>
              </div>
              <div>
                <dt>Our share</dt>
                <dd class="num">−{money(shown.food - shown.taken)}</dd>
              </div>
              <div class="sum">
                <dt>For you</dt>
                <dd class="num">{aed(shown.taken)}</dd>
              </div>
            </dl>
          {/if}
          <ol>
            <li><span class="num">{clock(shown.placed)}</span>Ordered</li>
            {#if shown.accepted !== null}
              <li><span class="num">{clock(shown.accepted)}</span>You said {plural(shown.minutes ?? 0, 'minute')}</li>
            {/if}
            {#if shown.ready !== null}
              <li>
                <span class="num">{clock(shown.ready)}</span>
                <span>
                  Bag packed{#if late(shown) > 2}, <b>{plural(late(shown), 'minute')} late</b>{:else if late(shown) < -2}, {plural(
                      -late(shown),
                      'minute',
                    )} early{/if}
                </span>
              </li>
            {/if}
            {#if shown.done !== null}<li><span class="num">{clock(shown.done)}</span>{shown.rider} handed it over</li>{/if}
          </ol>
          {#if shown.stars}
            <p class="stars" role="img" aria-label="{shown.stars} of 5 stars">
              {#each [1, 2, 3, 4, 5] as n (n)}<Icon name="star" size={22} fill={n <= shown.stars} />{/each}
            </p>
          {/if}
        </div>
      {:else}
        <p class="none">Choose an order to see what was in it, what you earned with it, and how long everything took.</p>
      {/if}
    </section>
  </main>
{/if}

<style>
  main {
    display: grid;
    flex: 1;
    grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
    min-height: 0;
    background: #f6fafb;
  }
  .list {
    border-right: 1px solid var(--line);
    background: #fff;
  }
  .head {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    gap: 14px 12px;
    padding: 22px 24px 14px;
  }
  .title {
    font: 600 32px/1.12 var(--show);
    letter-spacing: -0.03em;
  }
  .save {
    height: 40px;
    padding: 0 4px;
    color: var(--ink);
    font-weight: 600;
    text-decoration: underline;
    text-decoration-color: var(--faint);
    text-underline-offset: 5px;
  }
  .save:disabled {
    color: var(--soft);
  }
  label {
    display: flex;
    grid-column: 1 / -1;
    align-items: center;
    gap: 9px;
    height: 46px;
    padding: 0 13px;
    border-radius: 11px;
    background: var(--ice);
    color: var(--soft);
  }
  label:focus-within {
    outline: 2.5px solid var(--ink);
  }
  input {
    flex: 1;
    min-width: 0;
    height: 100%;
    border: 0;
    outline: none;
    background: none;
    color: var(--ink);
  }
  input::placeholder {
    color: var(--soft);
  }
  .kinds {
    display: flex;
    flex-wrap: wrap;
    grid-column: 1 / -1;
    gap: 6px;
  }
  .kinds button {
    height: 36px;
    padding: 0 13px;
    border-radius: 9px;
    background: var(--ice);
    font-size: 15px;
    font-weight: 600;
  }
  .kinds [aria-checked='true'] {
    background: var(--ink);
    color: #fff;
  }
  .list h2 {
    position: sticky;
    z-index: 1;
    top: 0;
    display: flex;
    justify-content: space-between;
    padding: 12px 24px 6px;
    background: #fff;
    color: var(--soft);
    font: 600 15px var(--text);
    letter-spacing: 0;
  }
  a {
    display: grid;
    grid-template-columns: 62px minmax(0, 1fr) auto;
    align-items: center;
    gap: 14px;
    padding: 9px 24px;
    color: inherit;
    text-decoration: none;
    content-visibility: auto;
    contain-intrinsic-height: 60px;
  }
  a:hover {
    background: #f6fafb;
  }
  a[aria-current] {
    background: var(--ice);
    box-shadow: inset 4px 0 0 var(--go);
  }
  a > b {
    font-size: 19px;
    font-weight: 600;
  }
  strong {
    font-weight: 600;
  }
  small {
    display: block;
    overflow: hidden;
    color: var(--soft);
    font: 14.5px/1.3 var(--text);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .end {
    font-weight: 600;
    text-align: right;
  }
  .more {
    margin: 14px 24px 24px;
  }
  .none {
    max-width: 44ch;
    padding: 30px 24px;
    color: var(--soft);
    font-size: 17px;
  }
  .sheet {
    max-width: 480px;
    margin: 28px auto 40px;
    padding: 24px 26px 26px;
    border-radius: 18px;
    background: #fff;
    box-shadow: 0 1px 3px #0b1b2626;
  }
  .back {
    display: none;
    align-items: center;
    gap: 4px;
    min-height: 40px;
    margin: -8px 0 6px -5px;
    color: var(--soft);
    font-weight: 600;
  }
  .big {
    font-size: 56px;
    font-weight: 600;
    letter-spacing: -0.05em;
    line-height: 0.95;
  }
  .sheet h2 {
    padding: 8px 0 12px;
    font: 17px var(--text);
    letter-spacing: 0;
  }
  .off {
    padding-bottom: 12px;
    color: var(--stop);
    font-weight: 600;
  }
  .lines li {
    display: grid;
    grid-template-columns: 64px 1fr auto;
    align-items: center;
    gap: 13px;
    padding: 8px 0;
    border-top: 1px solid var(--line);
    font-weight: 600;
  }
  .lines img {
    height: 50px;
    border-radius: 7px;
    background: var(--ice);
    object-fit: cover;
  }
  .out {
    color: var(--soft);
    text-decoration: line-through;
  }
  .note {
    display: flex;
    gap: 8px;
    margin-bottom: 10px;
    padding: 9px 12px;
    border-radius: 9px;
    background: var(--go-pale);
  }
  dl {
    padding: 10px 0 14px;
    border-top: 1px solid var(--line);
  }
  dl div {
    display: flex;
    justify-content: space-between;
    padding: 2px 0;
    color: var(--soft);
  }
  dl .sum {
    padding-top: 6px;
    color: var(--ink);
    font-size: 18px;
    font-weight: 650;
  }
  ol {
    padding-top: 10px;
    border-top: 1px solid var(--line);
  }
  ol li {
    display: grid;
    grid-template-columns: 56px 1fr;
    padding: 3px 0;
  }
  ol .num {
    color: var(--soft);
  }
  ol b {
    color: var(--go-deep);
    font-weight: 600;
  }
  .stars {
    display: flex;
    gap: 3px;
    padding-top: 14px;
    color: var(--go);
  }
  @media (max-width: 899px) {
    main {
      grid-template-columns: minmax(0, 1fr);
    }
    .one {
      display: none;
      padding: 0 12px;
    }
    .open .one {
      display: block;
    }
    .open .list {
      display: none;
    }
    .sheet {
      margin: 12px auto 24px;
    }
    .back {
      display: flex;
    }
    .head,
    h2,
    a {
      padding-inline: 16px;
    }
    a[aria-current] {
      background: none;
      box-shadow: none;
    }
  }
</style>
