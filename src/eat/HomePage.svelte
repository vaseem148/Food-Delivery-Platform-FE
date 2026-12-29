<script lang="ts" module>
  // On a slow line Chrome fetches the photos of the whole list at once. One screen ahead is enough.
  const close = $state<boolean[]>([]);
  const whenClose = (s: number) => (section: HTMLElement) => {
    if (close[s]) return;
    const eye = new IntersectionObserver(
      (seen) => {
        if (seen.some((one) => one.isIntersecting)) close[s] = true;
      },
      { root: section.parentElement, rootMargin: '100% 0px' },
    );
    eye.observe(section);
    return () => eye.disconnect();
  };
</script>

<script lang="ts">
  import Icon from '../ui/Icon.svelte';
  import Mark from '../ui/Mark.svelte';
  import Tower from '../ui/Tower.svelte';
  import { dishes, photo, sells, stars } from '../lib/menu.ts';
  import { aed, metres, money } from '../lib/words.ts';
  import { found as find } from './find.ts';
  import { eating as app } from './state.svelte.ts';

  let sought = $state('');
  let finding = $state(false);

  const selling = $derived(app.menu.flatMap((shop, i) => (sells(shop) ? i : [])));
  // The quickest kitchen is first. The order of the list only changes with the tower or with a restaurant that comes or
  // goes, not under somebody's finger.
  let order = $state<number[]>([]);
  let orderFor = '';
  $effect(() => {
    const near = app.view?.near ?? [];
    const name = `${app.home.door} ${selling}`;
    if (selling.every((s) => near[s]) && name !== orderFor) {
      orderFor = name;
      const minutes = (s: number) => near[s].minutes[0] + near[s].minutes[1];
      order = selling.toSorted((a, b) => minutes(a) - minutes(b));
    }
  });
  const list = $derived(order.length ? order : selling);
  const found = $derived(find(app.menu, sought));
  const open = (shop: number, dish?: number) => {
    app.go('shop', { shop });
    if (dish !== undefined) app.go('shop', { dish: { shop, dish } });
  };
</script>

<header>
  <button class="to" data-a="door" onclick={() => app.go('door')}>
    <Tower floors={app.tower?.floors ?? 1} floor={app.home.floor} />
    <span>
      <b>{app.tower?.name}</b>
      <small>Floor {app.home.floor}, flat {app.home.flat}</small>
    </span>
    <Icon name="down" size={18} />
  </button>
  <button
    class="round"
    aria-label="Search for a dish"
    aria-expanded={finding}
    onclick={() => ((finding = !finding), (sought = ''))}
  >
    <Icon name={finding ? 'close' : 'search'} />
  </button>
  <button class="round" aria-label="Your orders" onclick={() => app.go('past')}><Icon name="receipt" /></button>
  {#if app.account}
    <button class="round" aria-label="Your account" onclick={() => app.go('account')}>
      <b class="letter">{app.account.me?.name[0]}</b>
    </button>
  {/if}
</header>

{#if finding}
  <div class="find">
    <!-- svelte-ignore a11y_autofocus -->
    <input
      type="search"
      bind:value={sought}
      placeholder="Dosa, or something with prawns"
      aria-label="Dish or restaurant"
      autofocus
    />
  </div>
{/if}

<div class="scroll">
  {#if finding && sought.trim().length > 1}
    <h1 class="hide">Dishes with {sought.trim()}</h1>
    <ul class="found">
      {#each found as { shop, s, dish, d } (`${s} ${d}`)}
        <li>
          <button onclick={() => open(s, d)}>
            <img src={photo(dish, true)} alt="" width="64" height="64" loading="lazy" />
            <span><b>{dish.name}</b><small>{shop.name}</small></span>
            <span class="num">{money(dish.price)}</span>
          </button>
        </li>
      {:else}
        <li class="none">Nobody around {app.tower?.name} cooks that.</li>
      {/each}
    </ul>
  {:else}
    <h1><Mark size={24} /> Closest kitchens first</h1>
    {#each list as s (s)}
      {const shop = $derived(app.menu[s])}
      {const near = $derived(app.view?.near[s])}
      {const now = $derived(app.view?.shops[s])}
      <section {@attach whenClose(s)}>
        <button class="shop" data-a="shop:{s}" onclick={() => open(s)}>
          <h2>
            {shop.name}{#if now}<span class="num"><Icon name="star" size={13} fill />{stars(now)}</span>{/if}
          </h2>
          {#if now && !now.open}<span class="when"><small>not cooking now</small></span>
          {:else if near}<span class="when num">{near.minutes[0]}–{near.minutes[1]}&nbsp;<small>min</small></span>{/if}
          <p>
            {shop.food}
            {#if near}<i></i>{metres(near.metres)}<i></i>{aed(near.fee)} delivery{/if}
          </p>
        </button>
        <ul class="strip">
          {#each dishes(shop) as { dish, d } (d)}
            {const sold = $derived(now && (!now.open || now.sold.includes(d)))}
            <li>
              <button class={{ sold }} disabled={sold} data-a="dish:{s}:{d}" onclick={() => open(s, d)}>
                <img
                  src={close[s] ? photo(dish, true) : undefined}
                  alt=""
                  width="148"
                  height="112"
                  loading="lazy"
                  draggable="false"
                />
                <span>{dish.name}</span>
                <span class="num">{sold && now?.open ? 'Sold out' : money(dish.price)}</span>
              </button>
            </li>
          {/each}
        </ul>
      </section>
    {/each}
    <p class="end">Prices are in dirhams and include VAT. You pay when the food is at your door.</p>
  {/if}
</div>

<style>
  header {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 12px 10px 8px 14px;
    padding-top: max(12px, env(safe-area-inset-top));
  }
  .to {
    display: flex;
    flex: 1;
    align-items: center;
    gap: 10px;
    min-width: 0;
    min-height: 44px;
  }
  .to span {
    min-width: 0;
  }
  .to b {
    display: block;
    overflow: hidden;
    font: 650 18px/1.15 var(--show);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .to small {
    color: var(--soft);
    font-size: 14px;
  }
  .round {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border-radius: 50%;
  }
  .round:hover {
    background: var(--ice);
  }
  .letter {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    border-radius: 9px;
    background: var(--ink);
    color: #fff;
    font: 600 16px/1 var(--show);
    text-transform: uppercase;
  }
  .find {
    padding: 0 14px 10px;
  }
  input {
    width: 100%;
    height: 48px;
    padding: 0 14px;
    border: 0;
    border-radius: 12px;
    background: var(--ice);
  }
  /* The cross for the whole search is right above it. */
  input::-webkit-search-cancel-button {
    display: none;
  }
  input::placeholder {
    color: var(--soft);
  }
  .scroll {
    flex: 1;
    padding-bottom: 96px;
  }
  h1 {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 14px 4px;
    font-size: 25px;
    letter-spacing: -0.02em;
  }
  section {
    padding-top: 16px;
  }
  .shop {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 1px 10px;
    width: 100%;
    padding: 0 14px 9px;
  }
  h2 {
    display: flex;
    align-items: center;
    font-size: 18px;
  }
  h2 span {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    padding: 2px 0 0 8px;
    color: var(--soft);
    font: 14px var(--text);
  }
  .when {
    align-self: baseline;
    font-size: 18px;
    font-weight: 600;
  }
  .when small {
    color: var(--soft);
    font: 14px var(--text);
  }
  .shop p {
    display: flex;
    grid-column: 1 / -1;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 7px;
    color: var(--soft);
    font-size: 14px;
  }
  .shop i {
    width: 1px;
    height: 11px;
    background: var(--faint);
  }
  .strip {
    display: flex;
    gap: 3px;
    overflow-x: auto;
    padding: 0 14px;
    scroll-padding: 14px;
    scroll-snap-type: x proximity;
    scrollbar-width: none;
  }
  .strip li {
    flex: none;
    width: 148px;
    scroll-snap-align: start;
  }
  /* Corner by corner, because the first one can be the last one as well. */
  .strip li:first-child img {
    border-top-left-radius: 10px;
    border-bottom-left-radius: 10px;
  }
  .strip li:last-child img {
    border-top-right-radius: 10px;
    border-bottom-right-radius: 10px;
  }
  .strip button {
    display: block;
    width: 100%;
  }
  .strip img {
    width: 100%;
    height: 112px;
    border-radius: 2px;
    background: var(--ice);
    object-fit: cover;
    transition: filter 0.2s;
  }
  .strip button:hover img {
    filter: brightness(1.06);
  }
  .strip span {
    display: block;
    padding: 6px 8px 0 1px;
    font-size: 14px;
    font-weight: 600;
    line-height: 1.2;
  }
  .strip .num {
    padding-top: 1px;
    color: var(--soft);
    font-weight: 500;
  }
  .sold img {
    filter: grayscale(1);
    opacity: 0.45;
  }
  .sold {
    color: var(--soft);
  }
  .end {
    padding: 28px 14px 0;
    color: var(--soft);
    font-size: 14px;
  }
  .found button {
    display: grid;
    grid-template-columns: 64px 1fr auto;
    align-items: center;
    gap: 12px;
    width: 100%;
    padding: 6px 14px;
  }
  .found button:hover {
    background: var(--ice);
  }
  .found img {
    height: 64px;
    border-radius: 8px;
    background: var(--ice);
    object-fit: cover;
  }
  .found b,
  .found small {
    display: block;
  }
  .found small {
    color: var(--soft);
    font-size: 14px;
  }
  .none {
    padding: 24px 14px;
    color: var(--soft);
  }
</style>
