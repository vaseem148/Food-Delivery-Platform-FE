<script lang="ts">
  import { money, plural, clock } from '../lib/words.ts';
  import type { Running } from '../lib/types.ts';
  import Icon from '../ui/Icon.svelte';
  import type { Where } from '../web/where.svelte.ts';
  import CityMap from './CityMap.svelte';
  import { office as app } from './state.svelte.ts';
  import { busy, doing, happened, isLate, left, urgent } from './words.ts';

  const { where }: { where: Where } = $props();

  type Which = 'all' | 'late' | 'wait' | 'web';
  let which = $state<Which>('all');
  const kinds: { id: Which; name: string }[] = [
    { id: 'all', name: 'All' },
    { id: 'late', name: 'Late' },
    { id: 'wait', name: 'In the kitchen' },
    { id: 'web', name: 'From the website' },
  ];
  const view = $derived(app.view!);
  /** The clock in whole seconds is enough for a list. */
  const now = $derived(Math.floor(app.now / 5000) * 5000);
  const all = $derived(urgent(view.orders));
  const late = $derived(all.filter((order) => isLate(order, now)));
  const fits: Record<Which, (order: Running) => boolean> = {
    all: () => true,
    late: (order) => isLate(order, now),
    wait: ({ stage }) => ['placed', 'cooking', 'ready'].includes(stage),
    web: ({ mine }) => mine,
  };
  const some = $derived(all.filter(fits[which]));

  // /admin/live/214 is an order, and /admin/live/rider/7 somebody on a scooter.
  const riders = $derived(where.parts[1] === 'riders' || where.parts[1] === 'rider');
  const order = $derived(view.orders.find(({ id }) => String(id) === where.parts[1]) ?? null);
  /** Somebody has followed it to the end. */
  const over = $derived(!order && !riders && where.parts[1] ? where.parts[1] : '');
  const rider = $derived(where.parts[1] === 'rider' && view.riders[Number(where.parts[2])] ? Number(where.parts[2]) : null);
  const point = (n: number) => {
    const job = view.riders[n]?.job;
    if (job) where.go('live', job);
    else where.go('live', 'rider', n);
  };

  const crew = $derived(
    view.riders
      .map((one, n) => ({ ...one, n, order: view.orders.find(({ id }) => id === one.job) }))
      .filter(({ name }) => name)
      .sort(
        (a, b) => Number(b.online) - Number(a.online) || Number(Boolean(b.order)) - Number(Boolean(a.order)) || b.trips - a.trips,
      ),
  );
  const nameOf = (n: number | null) => (n === null ? '' : view.riders[n]?.name || 'Somebody');
  const tower = (door: number) => app.plan!.doors[door]?.name ?? '';
  const shop = (n: number) => app.menu[n]?.name ?? '';
  const today = $derived(view.shops.reduce((sum, { orders }) => sum + orders, 0));
  const waiting = $derived(crew.filter(({ online, order }) => online && !order).length);
</script>

{#snippet minutes(one: Running)}
  {const n = $derived(left(one, now))}
  <span class={['left num', { over: n !== null && n < 0 }]}>
    {#if n === null}<i>new</i>{:else if n < 0}+{-n}<small>late</small>{:else}{n}<small>min</small>{/if}
  </span>
{/snippet}

<main>
  <section class="map" aria-label="The city">
    <CityMap {order} {rider} {point} />
    <dl>
      <div>
        <dd class="num">{all.length}</dd>
        <dt>open</dt>
      </div>
      <div class={{ hot: late.length }}>
        <dd class="num">{late.length}</dd>
        <dt>late</dt>
      </div>
      <div>
        <dd class="num">{waiting}</dd>
        <dt>riders wait</dt>
      </div>
      <div>
        <dd class="num">{today}</dd>
        <dt>since midnight</dt>
      </div>
    </dl>
  </section>

  <aside class="scroll" aria-label={order ? 'One order' : riders ? 'Riders' : 'Open orders'}>
    {#if order}
      {const kitchen = $derived(app.menu[order.shop])}
      {const n = $derived(left(order, now))}
      <article>
        <button class="up" data-a="up" onclick={() => where.go()}><Icon name="back" size={18} />All open orders</button>
        <h1 class="num">{order.id}</h1>
        <p class={['state', { over: n !== null && n < 0 }]}>
          {doing(order, nameOf(order.rider), now)}{#if n !== null && n < 0}, {plural(-n, 'minute')} later than promised{/if}.
        </p>
        <dl class="facts">
          <div>
            <dt>From</dt>
            <dd><a href={where.to('restaurants', kitchen.id)} onclick={where.follow}>{kitchen.name}</a></dd>
          </div>
          <div>
            <dt>To</dt>
            <dd>{order.name}, {tower(order.door)}, floor {order.floor}</dd>
          </div>
          {#if order.promise}<div>
              <dt>Promised</dt>
              <dd class="num">{clock(order.promise[0])} to {clock(order.promise[1])}</dd>
            </div>{/if}
          {#if order.rider !== null}<div>
              <dt>Rider</dt>
              <dd>{nameOf(order.rider)}</dd>
            </div>{/if}
        </dl>
        <ul class="lines">
          {#each order.lines as line, i (i)}
            <li class={{ gone: line.plate === 'gone' }}>
              <span>{line.n} × {kitchen.dishes[line.dish]?.name}</span><span class="num">{money(line.price * line.n)}</span>
            </li>
          {/each}
        </ul>
        <ol>
          {#each order.log.toReversed() as [at, fact], i (order.log.length - i)}
            <li>
              <span class="num">{clock(at)}</span>{happened(fact, order, kitchen, nameOf, nameOf(order.rider) || 'The rider')}
            </li>
          {/each}
        </ol>
      </article>
    {:else}
      <h1 class="hide">{riders ? 'Riders' : 'Open orders'}</h1>
      <div class="top">
        <nav aria-label="What the list shows">
          <a href={where.to()} aria-current={riders ? undefined : 'page'} onclick={where.follow}>
            Orders <span class="num">{all.length}</span>
          </a>
          <a href={where.to('live', 'riders')} aria-current={riders ? 'page' : undefined} onclick={where.follow}>
            Riders <span class="num">{crew.length}</span>
          </a>
        </nav>
        {#if !riders}
          <div class="kinds strip" role="radiogroup" aria-label="Which orders">
            {#each kinds as { id, name } (id)}
              <button role="radio" aria-checked={which === id} onclick={() => (which = id)}>{name}</button>
            {/each}
          </div>
        {/if}
      </div>
      {#if over}
        <p class="done" role="status">
          Order {over} is not open any more. <a href={where.to('orders')} onclick={where.follow}>What went out</a>
        </p>
      {/if}
      {#if riders}
        <ul class="rows">
          {#each crew as one (one.n)}
            <li>
              <a
                href={one.job ? where.to('live', one.job) : where.to('live', 'rider', one.n)}
                class={{ off: !one.online }}
                aria-current={one.n === rider ? 'true' : undefined}
                data-a="rider:{one.n}"
                onclick={where.follow}
              >
                <span class="left num">{one.trips}<small>{one.trips === 1 ? 'ride' : 'rides'}</small></span>
                <span class="who">
                  <b>
                    {one.name}{#if one.mine}<i>{one.here ? 'app open' : 'app closed'}</i>{/if}
                  </b>
                  <small>{busy(one, one.order, tower, shop)}</small>
                </span>
                <span class="num end"><small>AED</small> {money(Math.round(one.earned / 100) * 100)}</span>
              </a>
            </li>
          {/each}
        </ul>
      {:else}
        <ul class="rows">
          {#each some as one (one.id)}
            <li>
              <a href={where.to('live', one.id)} data-a="order:{one.id}" onclick={where.follow}>
                {@render minutes(one)}
                <span class="who">
                  <b>
                    {shop(one.shop)}{#if one.mine}<i>website</i>{/if}
                  </b>
                  <small>{tower(one.door)}, floor {one.floor}</small>
                  <small>{doing(one, nameOf(one.rider), now)}</small>
                </span>
              </a>
            </li>
          {:else}
            <li class="none">{all.length ? 'No order is like that at the moment.' : 'Nobody waits for food at the moment.'}</li>
          {/each}
        </ul>
      {/if}
    {/if}
  </aside>
</main>

<style>
  main {
    display: grid;
    grid-template-columns: minmax(0, 1fr) clamp(340px, 29vw, 420px);
    min-height: 0;
  }
  .map {
    position: relative;
    overflow: hidden;
  }
  .map dl {
    position: absolute;
    top: 16px;
    left: 16px;
    display: flex;
    padding: 9px 4px 10px;
    border-radius: 14px;
    background: #fffffff2;
  }
  .map dl div {
    padding: 0 17px;
  }
  .map dl div + div {
    border-left: 1px solid var(--line);
  }
  .map dd {
    font-size: 31px;
    font-weight: 600;
    letter-spacing: -0.04em;
    line-height: 1;
  }
  .map dt {
    padding-top: 3px;
    color: var(--soft);
    font-size: 14px;
    white-space: nowrap;
  }
  .hot dd {
    color: var(--go-deep);
  }

  aside {
    min-height: 0;
    background: var(--paper);
  }
  .top {
    position: sticky;
    z-index: 2;
    top: 0;
    padding: 14px 18px 10px;
    background: var(--paper);
    box-shadow: 0 1px 0 var(--line);
  }
  nav {
    display: flex;
    gap: 22px;
  }
  nav a {
    color: var(--faint);
    font: 600 24px var(--show);
    letter-spacing: -0.03em;
    text-decoration: none;
  }
  nav a:hover,
  nav [aria-current] {
    color: var(--ink);
  }
  nav span {
    margin-left: 2px;
    color: var(--soft);
    font-size: 16px;
    vertical-align: 5px;
  }
  .kinds {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
    padding-top: 9px;
  }
  .kinds button {
    height: 34px;
    padding: 0 11px;
    border-radius: 9px;
    background: var(--ice);
    font-size: 15px;
    font-weight: 600;
  }
  .kinds [aria-checked='true'] {
    background: var(--ink);
    color: #fff;
  }
  .done {
    padding: 12px 18px;
    background: var(--ice);
    font-size: 15.5px;
  }
  .rows a {
    display: grid;
    grid-template-columns: 62px minmax(0, 1fr) auto;
    align-items: start;
    gap: 10px;
    padding: 11px 18px 12px;
    color: inherit;
    text-decoration: none;
  }
  .rows li + li {
    border-top: 1px solid var(--line);
  }
  .rows a:hover,
  .rows [aria-current] {
    background: #f1f6f8;
  }
  /* What one looks for: how many minutes there are. */
  .left {
    font-size: 32px;
    font-weight: 600;
    letter-spacing: -0.045em;
    line-height: 1;
  }
  .left small {
    display: block;
    padding-top: 3px;
    color: var(--soft);
    font: 14px var(--text);
    letter-spacing: 0;
  }
  .left i {
    font-size: 22px;
    font-style: normal;
    letter-spacing: -0.03em;
  }
  .left.over,
  .left.over small,
  .state.over {
    color: var(--go-deep);
  }
  .who b,
  .who small {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .who b {
    font-weight: 600;
    font-size: 17px;
    line-height: 1.25;
  }
  .who small {
    color: var(--soft);
    font-size: 14.5px;
    line-height: 1.35;
  }
  .who i {
    margin-left: 8px;
    padding: 1px 6px;
    border-radius: 5px;
    background: var(--go-pale);
    font-size: 13px;
    font-style: normal;
  }
  .end {
    padding-top: 2px;
    font-weight: 600;
  }
  .off {
    color: var(--soft);
  }
  .none {
    padding: 22px 18px;
    color: var(--soft);
  }

  article {
    padding: 12px 20px 30px;
  }
  article h1 {
    padding-top: 6px;
    font-size: 62px;
    letter-spacing: -0.055em;
    line-height: 0.95;
  }
  .up {
    display: flex;
    align-items: center;
    gap: 4px;
    min-height: 34px;
    margin-left: -5px;
    color: var(--soft);
    font-weight: 600;
  }
  .up:hover {
    color: var(--ink);
  }
  .state {
    padding: 8px 0 16px;
    font: 600 20px/1.2 var(--show);
    letter-spacing: -0.015em;
  }
  .facts div {
    display: grid;
    grid-template-columns: 84px minmax(0, 1fr);
    padding: 7px 0;
    border-top: 1px solid var(--line);
  }
  .facts dt {
    color: var(--soft);
  }
  .facts a {
    display: inline-block;
    min-height: 25px;
    color: inherit;
    font-weight: 600;
    text-underline-offset: 4px;
  }
  .lines {
    margin: 12px 0 18px;
    padding: 9px 13px;
    border-radius: 11px;
    background: var(--ice);
  }
  .lines li {
    display: flex;
    justify-content: space-between;
    gap: 14px;
    padding: 3px 0;
  }
  .gone {
    color: var(--soft);
    text-decoration: line-through;
  }
  ol li {
    display: grid;
    grid-template-columns: 58px minmax(0, 1fr);
    padding: 4px 0;
  }
  ol li:not(:first-child) {
    color: var(--soft);
  }
  @media (max-width: 759px) {
    main {
      grid-template: 40vh minmax(0, 1fr) / minmax(0, 1fr);
    }
    .kinds {
      flex-wrap: nowrap;
      overflow-x: auto;
      margin: 0 -18px;
      padding: 9px 18px 0;
      scrollbar-width: none;
    }
    .kinds button {
      flex: none;
    }
    .map dl {
      top: 8px;
      right: 8px;
      left: 8px;
      justify-content: space-between;
      padding: 6px 2px 7px;
    }
    .map dl div {
      padding: 0 11px;
    }
    .map dd {
      font-size: 24px;
    }
    .map dt {
      font-size: 13.5px;
    }
    article {
      padding-top: 6px;
    }
    article h1 {
      font-size: 44px;
    }
  }
</style>
