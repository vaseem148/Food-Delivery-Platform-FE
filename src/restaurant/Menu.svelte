<script lang="ts">
  import { cooking as app } from '../kitchen/state.svelte.ts';
  import { dishes, parts, photo } from '../lib/menu.ts';
  import { money, plural } from '../lib/words.ts';
  import Icon from '../ui/Icon.svelte';
  import { dayOf } from '../web/days.ts';
  import DishForm from '../web/DishForm.svelte';
  import { counts } from './sums.ts';

  const shop = $derived(app.shop!);
  const day = $derived(dayOf(app.now));
  const [today, week] = $derived([
    counts(app.books ?? [], day, shop.dishes.length),
    counts(app.books ?? [], day - 6, shop.dishes.length),
  ]);
  const all = $derived(dishes(shop));
  const out = $derived(all.filter(({ d }) => app.view!.sold.includes(d)).length);
  /** The dish that is being written. A new one has no number yet. */
  let open = $state.raw<{ d: number | null } | null>(null);
</script>

<main class="scroll">
  <div class="page">
    {#if all.length}
      <div class="top">
        <h1>{out ? `${plural(out, 'dish', 'dishes')} sold out` : 'Everything is there'}</h1>
        <button class="add" data-a="add-dish" onclick={() => (open = { d: null })}>
          <Icon name="plus" size={19} />Add a dish
        </button>
      </div>
      <p class="line">
        A dish that is switched off cannot be ordered from this second on. Tomorrow morning everything is back. Click a dish to
        change it.
      </p>
      {#each parts(shop) as { part, dishes: some } (part)}
        <h2>{part}</h2>
        <ul>
          {#each some as { dish, d } (d)}
            {const sold = $derived(app.view!.sold.includes(d))}
            <li class={{ sold }}>
              <button class="what" data-a="edit:{d}" onclick={() => (open = { d })}>
                <img src={photo(dish, true)} alt="" width="132" height="96" />
                <span>
                  <b>{dish.name}</b>
                  <small>{dish.about}</small>
                  <small class="num">AED {money(dish.price)}, {dish.minutes} min on the stove</small>
                </span>
              </button>
              <p><b class="num">{today[d]}</b><small>today</small></p>
              <p><b class="num">{week[d]}</b><small>in 7 days</small></p>
              <button
                class="sell"
                role="switch"
                aria-checked={!sold}
                aria-label="{dish.name} is on sale"
                data-a="sell:{d}"
                onclick={() => app.act('sell', { dish: d, sold: !sold })}
              >
                <span aria-hidden="true">{sold ? 'Sold out' : 'On sale'}</span><i></i>
              </button>
            </li>
          {/each}
        </ul>
      {/each}
    {:else}
      <div class="empty">
        <img src="/food/none.svg" alt="" width="190" height="142" />
        <h1>What do you cook?</h1>
        <p class="line">
          Customers find {shop.name} as soon as the first dish is on the menu. A name, a price and a photo are enough to begin with.
        </p>
        <button class="go" data-a="add-dish" onclick={() => (open = { d: null })}>
          <Icon name="plus" size={20} />Add the first dish
        </button>
      </div>
    {/if}
  </div>
</main>
{#if open}{#key open}<DishForm
      account={app.account!}
      n={app.view!.shop}
      {shop}
      d={open.d}
      share={app.view!.share}
      close={() => (open = null)}
    />{/key}{/if}

<style>
  main {
    flex: 1;
    min-height: 0;
    background: #f6fafb;
    container-type: inline-size;
  }
  .page {
    max-width: 1040px;
    margin: 0 auto;
    padding: 32px 22px 60px;
  }
  .top {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px 20px;
  }
  h1 {
    font-size: clamp(32px, 5cqw, 44px);
    letter-spacing: -0.04em;
  }
  .add {
    display: flex;
    align-items: center;
    gap: 8px;
    height: 46px;
    padding: 0 18px 0 14px;
    border-radius: 12px;
    background: var(--ink);
    color: #fff;
    font-weight: 600;
  }
  .add:hover {
    background: #1c3442;
  }
  .line {
    max-width: 66ch;
    padding: 6px 0 14px;
    color: var(--soft);
    font-size: 17px;
  }
  .empty {
    display: grid;
    justify-items: start;
    max-width: 480px;
    margin: 7vh auto 0;
  }
  .empty img {
    margin-bottom: 26px;
    border-radius: 14px;
  }
  .empty .go {
    margin-top: 8px;
    padding: 0 24px 0 18px;
  }
  h2 {
    padding: 18px 0 8px;
    font-size: 19px;
  }
  li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 70px 70px 150px;
    align-items: center;
    gap: 20px;
    border-top: 1px solid var(--line);
  }
  .what {
    display: grid;
    grid-template-columns: 132px minmax(0, 1fr);
    align-items: center;
    gap: 20px;
    padding: 11px 0;
  }
  .what img {
    height: 96px;
    border-radius: 10px;
    background: var(--ice);
    object-fit: cover;
  }
  .what b {
    font: 600 18.5px/1.2 var(--show);
  }
  .what:hover b {
    text-decoration: underline;
    text-decoration-thickness: 1.5px;
    text-underline-offset: 4px;
  }
  small {
    display: block;
    color: var(--soft);
    font-size: 15px;
  }
  li p {
    text-align: right;
  }
  li p b {
    font-size: 25px;
    font-weight: 600;
    line-height: 1.1;
  }
  .sold img {
    filter: grayscale(1);
    opacity: 0.45;
  }
  .sold .what b {
    color: var(--soft);
  }
  .sell {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 11px;
    height: 48px;
    font-weight: 600;
  }
  i {
    position: relative;
    flex: none;
    width: 50px;
    height: 30px;
    border-radius: 9px;
    background: #8fa3af;
    transition: background 0.15s;
  }
  i::after {
    position: absolute;
    top: 3px;
    left: 3px;
    width: 24px;
    height: 24px;
    border-radius: 6px;
    background: #fff;
    content: '';
    transition: transform 0.15s;
  }
  [aria-checked='true'] i {
    background: var(--ink);
  }
  [aria-checked='true'] i::after {
    transform: translateX(20px);
  }
  @container (max-width: 720px) {
    .page {
      padding: 22px 14px 40px;
    }
    li {
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 12px;
    }
    .what {
      grid-template-columns: 84px minmax(0, 1fr);
      gap: 12px;
    }
    .what img {
      width: 84px;
      height: 72px;
    }
    li p,
    .sell span {
      display: none;
    }
  }
</style>
