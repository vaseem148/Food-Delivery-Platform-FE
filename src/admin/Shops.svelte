<script lang="ts">
  import { dishes, photo, stars } from '../lib/menu.ts';
  import type { Entry } from '../lib/types.ts';
  import { plural } from '../lib/words.ts';
  import Icon from '../ui/Icon.svelte';
  import type { Where } from '../web/where.svelte.ts';
  import Shop from './Shop.svelte';
  import { office as app } from './state.svelte.ts';
  import { lastHere, mood } from './words.ts';

  const { where }: { where: Where } = $props();
  let sought = $state('');
  const all = $derived((app.entries ?? []).map((entry, n) => ({ ...entry, n })));
  const some = $derived.by(() => {
    const words = sought.trim().toLowerCase().split(/\s+/);
    const text = ({ shop, account }: Entry) => `${shop.name} ${shop.food} ${shop.place} ${account?.id ?? ''}`.toLowerCase();
    return all.filter((one) => words.every((word) => text(one).includes(word)));
  });
  const chosen = $derived(all.find(({ shop }) => shop.id === where.parts[1]) ?? null);
  const selling = $derived(all.filter((one) => mood(one, app.view?.shops[one.n]).mood === 'good').length);
  const first = (entry: Entry) => dishes(entry.shop)[0]?.dish;
</script>

<main class={{ one: chosen }}>
  <section class="list scroll" aria-label="Restaurants">
    <header>
      <div>
        <h1>{plural(all.length, 'restaurant')}</h1>
        <p>{selling === all.length ? 'All of them take orders.' : `${selling} of them take orders.`}</p>
      </div>
      <input type="search" bind:value={sought} placeholder="Name or ID" aria-label="Search the restaurants" />
      <a class="new" href={where.to('new')} data-a="new-shop" onclick={where.follow}>
        <Icon name="plus" size={20} />New restaurant
      </a>
    </header>
    <div class="head" aria-hidden="true">
      <span></span><span>Restaurant</span><span>Signs in with</span><span>Now</span><span class="end">Today</span><span
        class="end"
      >
        Stars
      </span><span class="end">Our share</span>
    </div>
    <ul>
      {#each some as entry (entry.n)}
        {const desk = $derived(app.view?.shops[entry.n])}
        {const now = $derived(mood(entry, desk))}
        {const face = $derived(first(entry))}
        <li>
          <a
            href={where.to('restaurants', entry.shop.id)}
            aria-current={entry.n === chosen?.n ? 'true' : undefined}
            data-a="shop:{entry.n}"
            onclick={where.follow}
          >
            <img src={face ? photo(face, true) : '/food/none.svg'} alt="" width="58" height="46" loading="lazy" />
            <span class="name"><b>{entry.shop.name}</b><small>{entry.shop.food}, {entry.shop.place}</small></span>
            <span class="id"><b>{entry.account?.id ?? '–'}</b><small>{lastHere(entry, desk, app.asked)}</small></span>
            <span class={['now', now.mood]}><i></i>{now.text}</span>
            <span class="num end">{desk?.orders ?? 0}</span>
            <span class="num end">{desk ? stars(desk) : ''}</span>
            <span class="num end">{entry.shop.share} %</span>
          </a>
        </li>
      {:else}<li class="none">No restaurant is like “{sought.trim()}”.</li>{/each}
    </ul>
  </section>
  {#if chosen}{#key chosen.n}<Shop {where} n={chosen.n} entry={chosen} />{/key}{/if}
</main>

<style>
  main {
    display: grid;
    min-height: 0;
  }
  .one {
    grid-template-columns: 330px minmax(0, 1fr);
  }
  .list {
    min-height: 0;
    padding: 0 28px 40px;
    container-type: inline-size;
  }
  header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
    padding: 26px 0 18px;
  }
  header div {
    flex: 1;
  }
  h1 {
    font-size: 38px;
    letter-spacing: -0.04em;
    white-space: nowrap;
  }
  header p {
    color: var(--soft);
    font-size: 16.5px;
  }
  input {
    flex: 0 1 250px;
    width: 0;
    height: 46px;
    padding: 0 14px;
    border: 1.5px solid var(--line);
    border-radius: 12px;
    background: #fff;
  }
  .new {
    display: flex;
    align-items: center;
    gap: 8px;
    height: 46px;
    padding: 0 18px 0 13px;
    border-radius: 12px;
    background: var(--go);
    color: var(--ink);
    font-weight: 650;
    text-decoration: none;
  }
  .new:hover {
    background: #ff6c36;
  }
  .head,
  li a {
    display: grid;
    grid-template-columns: 58px minmax(150px, 1.5fr) minmax(130px, 1fr) minmax(130px, 0.9fr) 62px 54px 84px;
    align-items: center;
    gap: 16px;
  }
  .head {
    position: sticky;
    z-index: 1;
    top: 0;
    padding: 9px 10px;
    background: #f6fafb;
    box-shadow: 0 1px 0 #c9d7df;
    color: var(--soft);
    font-size: 14.5px;
  }
  .end {
    text-align: right;
  }
  li a {
    margin: 0 0 1px;
    padding: 9px 10px;
    border-radius: 11px;
    color: inherit;
    text-decoration: none;
  }
  li + li {
    border-top: 1px solid var(--line);
  }
  li a:hover {
    background: #e9f1f5;
  }
  img {
    width: 58px;
    height: 46px;
    border-radius: 8px;
    background: var(--ice);
    object-fit: cover;
  }
  li span {
    min-width: 0;
  }
  li b,
  li small {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .name b {
    font: 600 18px/1.25 var(--show);
    letter-spacing: -0.015em;
  }
  .id b {
    font-weight: 600;
  }
  small {
    color: var(--soft);
    font-size: 14.5px;
  }
  li .num {
    font-size: 18px;
    font-weight: 600;
  }
  .now {
    display: flex;
    align-items: center;
    gap: 9px;
  }
  .now i {
    flex: none;
    width: 10px;
    height: 10px;
    border-radius: 3px;
    background: #1f8a5f;
  }
  .quiet i {
    background: #9fb1bc;
  }
  .stop i {
    background: var(--stop);
  }
  .quiet,
  .stop {
    color: var(--soft);
  }
  .none {
    padding: 24px 10px;
    color: var(--soft);
  }

  /* Next to an open restaurant, the list only says which one it is. */
  .one .list {
    padding: 0 10px 30px;
    border-right: 1px solid var(--line);
    background: #eef4f7;
  }
  .one header {
    gap: 8px;
    padding: 18px 8px 12px;
  }
  .one header div {
    flex-basis: 100%;
  }
  .one h1 {
    font-size: 25px;
  }
  .one header p,
  .one .head,
  .one .id,
  .one .end {
    display: none;
  }
  .one input {
    flex: 1;
    width: 0;
  }
  .one .new {
    width: 46px;
    padding: 0 13px;
    overflow: hidden;
    color: transparent;
    white-space: nowrap;
  }
  .one .new :global(svg) {
    flex: none;
    color: var(--ink);
  }
  .one li a {
    grid-template-columns: 46px minmax(0, 1fr) 10px;
    gap: 11px;
    padding: 7px 9px;
  }
  .one li + li {
    border: 0;
  }
  .one [aria-current] {
    background: #fff;
  }
  .one img {
    width: 46px;
    height: 40px;
  }
  .one .name b {
    font-size: 16.5px;
  }
  .one .now {
    gap: 0;
    overflow: hidden;
    font-size: 0;
  }
  @container (max-width: 860px) {
    .head {
      display: none;
    }
    li a {
      grid-template-columns: 58px minmax(0, 1fr) auto;
      gap: 4px 13px;
    }
    img {
      grid-row: span 2;
    }
    .id {
      grid-column: 2;
      grid-row: 2;
    }
    .id b,
    .id small {
      display: inline;
      font-size: 14.5px;
      font-weight: 400;
    }
    .id small {
      margin-left: 7px;
    }
    li .end {
      display: none;
    }
    .now {
      grid-column: 3;
      grid-row: 1;
      font-size: 14.5px;
    }
  }
  @media (max-width: 999px) {
    .one {
      grid-template-columns: minmax(0, 1fr);
    }
    .one .list {
      display: none;
    }
  }
  @media (max-width: 759px) {
    .list {
      padding: 0 14px 30px;
    }
    header {
      padding: 18px 0 10px;
    }
    header div {
      flex-basis: 100%;
    }
    h1 {
      font-size: 30px;
    }
    input {
      flex: 1;
      width: 0;
    }
    li a {
      padding: 10px 0;
    }
  }
</style>
