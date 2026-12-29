<script lang="ts">
  import { again, eating as app } from '../eat/state.svelte.ts';
  import { dishes, photo, sells, stars } from '../lib/menu.ts';
  import { aed, metres, money, plural } from '../lib/words.ts';
  import Icon from '../ui/Icon.svelte';
  import { plain } from '../web/where.svelte.ts';

  let { over = $bindable(null) }: { over?: number | null } = $props();

  type Sort = 'time' | 'stars' | 'fee';
  const sorts: { id: Sort; name: string }[] = [
    { id: 'time', name: 'Quickest' },
    { id: 'stars', name: 'Best liked' },
    { id: 'fee', name: 'Cheapest ride' },
  ];
  let sort = $state<Sort>('time');
  const selling = $derived(app.menu.flatMap((shop, s) => (sells(shop) ? s : [])));
  // Sorted when somebody asks for it or lives somewhere else, or a restaurant comes or goes. Not under their mouse because a
  // minute has changed.
  let list = $state.raw<number[]>([]);
  let listFor = '';
  $effect(() => {
    const { near, shops } = app.view ?? {};
    const name = `${app.home.door} ${sort} ${selling}`;
    if (!near || !shops || !selling.every((s) => near[s]) || name === listFor) return;
    listFor = name;
    const minutes = (s: number) => near[s].minutes[0] + near[s].minutes[1];
    const rank = { time: minutes, stars: (s: number) => -shops[s].stars, fee: (s: number) => near[s].fee }[sort];
    const shut = (s: number) => Number(!shops[s].open);
    list = selling.toSorted((a, b) => shut(a) - shut(b) || rank(a) - rank(b) || minutes(a) - minutes(b));
  });

  const soonest = $derived.by(() => {
    const { near, shops } = app.view!;
    return Math.min(...selling.filter((s) => near[s] && shops[s].open).map((s) => near[s].minutes[0]));
  });
  const meal = $derived.by(() => {
    const hour = ((app.link?.now ?? 0) / 3_600_000) % 24;
    if (hour < 11) return 'Breakfast';
    return hour < 16 ? 'Lunch' : hour < 18 ? 'Something small' : hour < 22 ? 'Dinner' : 'A late dinner';
  });

  /** What somebody has eaten lately, each meal once. */
  const before = $derived.by(() => {
    const seen = new Set<string>();
    const fresh = app.orders.filter(({ stage, shop, lines }) => {
      const meal = [shop, ...lines.map(({ dish }) => dish).sort()].join();
      return stage === 'done' && !seen.has(meal) && seen.add(meal);
    });
    return fresh.slice(0, 3);
  });

  const go = (event: MouseEvent, shop: number) => {
    if (!plain(event)) return;
    event.preventDefault();
    over = null;
    app.go('shop', { shop });
  };
  const at = (shop: number) => app.path({ page: 'shop', shop, dish: null, order: null });
</script>

<div class="top">
  <div>
    <h1>
      {Number.isFinite(soonest) ? `${meal} is ${soonest} minutes away.` : `${plural(selling.length, 'kitchen')} around you`}
    </h1>
    <p>Up to floor {app.home.floor} of {app.tower?.name}, the lift included.</p>
  </div>
  <div class="sorts" role="radiogroup" aria-label="Which kitchen comes first">
    {#each sorts as { id, name } (id)}
      <button role="radio" aria-checked={sort === id} data-a="sort:{id}" onclick={() => (sort = id)}>{name}</button>
    {/each}
  </div>
</div>

{#if before.length && !app.pieces}
  <ul class="again" aria-label="What you had lately">
    {#each before as order (order.id)}
      {const shop = $derived(app.menu[order.shop])}
      <li>
        <button onclick={() => ((app.basket = { ...app.basket, ...again(order) }), app.keepBasket())}>
          <img src={photo(shop.dishes[order.lines[0].dish], true)} alt="" width="60" height="60" />
          <span>
            <small>Again?</small>
            <b>{order.lines.map(({ n, dish }) => `${n > 1 ? `${n} ` : ''}${shop.dishes[dish].name}`).join(', ')}</b>
            <small>{shop.name}</small>
          </span>
        </button>
      </li>
    {/each}
  </ul>
{/if}

<ol onpointerleave={() => (over = null)}>
  {#each list as s, place (s)}
    {const shop = $derived(app.menu[s])}
    {const near = $derived(app.view!.near[s])}
    {const now = $derived(app.view!.shops[s])}
    <li class={{ shut: !now.open }} onpointerenter={() => (over = s)} onfocusin={() => (over = s)}>
      <p class="when">
        {#if now.open}<b class="num">{near.minutes[0]}</b><span>to {near.minutes[1]} min</span>
        {:else}<span>Not cooking just now</span>{/if}
      </p>
      <div>
        <h2><a href={at(s)} data-a="shop:{s}" onclick={(event) => go(event, s)}>{shop.name}</a></h2>
        <p class="facts">
          <span class="num"><Icon name="star" size={14} fill />{stars(now)}</span>
          <span>{shop.food}</span><span>{metres(near.metres)}</span><span>{aed(near.fee)} delivery</span>
        </p>
        <ul class="strip">
          {#each dishes(shop).slice(0, 5) as { dish, d } (d)}
            {const sold = $derived(!now.open || now.sold.includes(d))}
            <li>
              <button
                class={{ sold }}
                disabled={sold}
                data-a="dish:{s}:{d}"
                onclick={() => app.go(app.page, { dish: { shop: s, dish: d } })}
              >
                <img
                  src={photo(dish, true)}
                  alt=""
                  width="180"
                  height="124"
                  loading={place < 3 ? 'eager' : 'lazy'}
                  draggable="false"
                />
                <b>{dish.name}</b>
                <span class="num">{sold && now.open ? 'Sold out' : money(dish.price)}</span>
              </button>
            </li>
          {/each}
        </ul>
      </div>
    </li>
  {/each}
</ol>
<p class="end">Prices are in dirhams and include VAT. You pay when the food is at your door.</p>

<style>
  .top {
    display: flex;
    flex-wrap: wrap;
    align-items: end;
    justify-content: space-between;
    gap: 14px 30px;
    padding-bottom: 22px;
  }
  h1 {
    font-size: clamp(34px, 4.6cqw, 50px);
    letter-spacing: -0.04em;
    line-height: 1.02;
  }
  .top p {
    padding-top: 7px;
    color: var(--soft);
    font-size: 17.5px;
  }
  .sorts {
    display: flex;
    gap: 2px;
    padding: 3px;
    border-radius: 12px;
    background: var(--ice);
  }
  .sorts button {
    height: 38px;
    padding: 0 14px;
    border-radius: 9px;
    font-weight: 600;
  }
  .sorts [aria-checked='true'] {
    background: var(--ink);
    color: #fff;
  }
  .again {
    display: grid;
    overflow: hidden;
    grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
    /* One row of them is enough. */
    grid-auto-rows: 0;
    grid-template-rows: auto;
    gap: 0 10px;
    margin-bottom: 20px;
    border-radius: 12px;
  }
  .again button {
    display: grid;
    grid-template-columns: 60px 1fr;
    align-items: center;
    gap: 13px;
    width: 100%;
    padding: 7px;
    border-radius: 12px;
    background: var(--go-pale);
  }
  .again button:hover {
    background: #ffdccc;
  }
  .again img {
    height: 60px;
    border-radius: 7px;
    object-fit: cover;
  }
  .again span {
    min-width: 0;
  }
  .again b,
  .again small {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .again b {
    font-weight: 600;
    line-height: 1.25;
  }
  .again small {
    color: #57483f;
    font-size: 14px;
    line-height: 1.25;
  }

  ol > li {
    display: grid;
    grid-template-columns: 116px minmax(0, 1fr);
    gap: 18px;
    padding: 20px 0 22px;
    border-top: 1px solid var(--line);
  }
  /* The minutes are what one compares, so they stand in one column, like the times on a departure board. */
  .when b {
    display: block;
    font-size: 72px;
    font-weight: 600;
    letter-spacing: -0.06em;
    line-height: 0.82;
    transition: color 0.15s;
  }
  .when span {
    display: block;
    padding-top: 10px;
    color: var(--soft);
  }
  li:hover > .when b,
  li:focus-within > .when b {
    color: var(--go-deep);
  }
  h2 {
    font-size: 24px;
    line-height: 1.1;
    letter-spacing: -0.02em;
  }
  h2 a {
    color: inherit;
    text-decoration: none;
  }
  h2 a:hover {
    text-decoration: underline;
    text-decoration-thickness: 2px;
    text-underline-offset: 4px;
  }
  .facts {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    padding: 5px 0 11px;
    color: var(--soft);
    font-size: 15px;
    line-height: 1.3;
  }
  .facts span + span {
    margin-left: 10px;
    padding-left: 10px;
    border-left: 1px solid #c3d0d8;
  }
  .facts .num {
    display: flex;
    align-items: center;
    gap: 4px;
    color: var(--ink);
    font-weight: 600;
  }
  .strip {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 3px;
  }
  .strip button {
    display: block;
    width: 100%;
  }
  .strip img {
    width: 100%;
    height: clamp(92px, 12.6cqw, 138px);
    border-radius: 2px;
    background: var(--ice);
    object-fit: cover;
    transition: filter 0.2s;
  }
  /* Corner by corner, because the first one can be the last one as well. */
  .strip li:first-child img {
    border-top-left-radius: 12px;
    border-bottom-left-radius: 12px;
  }
  .strip li:last-child img {
    border-top-right-radius: 12px;
    border-bottom-right-radius: 12px;
  }
  .strip button:hover img {
    filter: brightness(1.07) saturate(1.06);
  }
  .strip b,
  .strip span {
    display: block;
    padding: 7px 10px 0 1px;
    font-size: 15px;
    font-weight: 600;
    line-height: 1.2;
  }
  .strip span {
    padding-top: 2px;
    color: var(--soft);
    font-weight: 500;
  }
  .strip button:hover b {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .sold {
    color: var(--soft);
  }
  .sold img {
    filter: grayscale(1);
    opacity: 0.45;
  }
  .end {
    padding: 22px 0 0;
    border-top: 1px solid var(--line);
    color: var(--soft);
  }
  @container (max-width: 760px) {
    ol > li {
      grid-template-columns: 88px minmax(0, 1fr);
    }
    .when b {
      font-size: 56px;
    }
    .strip {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
    .strip li:nth-child(5) {
      display: none;
    }
    .strip li:nth-child(4) img {
      border-radius: 2px 12px 12px 2px;
    }
  }
</style>
