<script lang="ts">
  import { eating as app } from '../eat/state.svelte.ts';
  import { found } from '../eat/find.ts';
  import { photo, sells } from '../lib/menu.ts';
  import { money } from '../lib/words.ts';

  let { sought = $bindable(), over = $bindable(null) }: { sought: string; over?: number | null } = $props();
  const all = $derived(found(app.menu, sought, 40));
  const ideas = ['Prawn', 'Dosa', 'Burger', 'Chocolate'];
</script>

<h1>
  {all.length ? `${all.length === 40 ? 'The first 40' : all.length} with “${sought.trim()}”` : `Nobody cooks “${sought.trim()}”`}
</h1>
{#if !all.length}
  <p class="none">
    There are {app.menu.filter(sells).length} kitchens around {app.tower?.name}. Try a dish, an ingredient or the name of a
    restaurant.
  </p>
  <p class="ideas">
    {#each ideas as idea (idea)}<button class="plain" onclick={() => (sought = idea.toLowerCase())}>{idea}</button>{/each}
  </p>
{/if}
<ul onpointerleave={() => (over = null)}>
  {#each all as { shop, s, dish, d } (`${s} ${d}`)}
    {const now = $derived(app.view!.shops[s])}
    {const sold = $derived(!now?.open || now.sold.includes(d))}
    <li onpointerenter={() => (over = s)}>
      <button
        class={{ sold }}
        disabled={sold}
        data-a="dish:{s}:{d}"
        onclick={() => app.go(app.page, { dish: { shop: s, dish: d } })}
      >
        <img src={photo(dish, true)} alt="" width="220" height="150" loading="lazy" />
        <span>
          <b>{dish.name}</b>
          <b class="num">{sold ? 'Sold out' : money(dish.price)}</b>
          <small>{shop.name}</small>
          <small class="num">{app.view!.near[s]?.minutes[0]}–{app.view!.near[s]?.minutes[1]} min</small>
        </span>
      </button>
    </li>
  {/each}
</ul>

<style>
  h1 {
    padding-bottom: 20px;
    font-size: 34px;
    letter-spacing: -0.03em;
  }
  .none {
    max-width: 46ch;
    margin-top: -10px;
    color: var(--soft);
    font-size: 17px;
  }
  .ideas {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    padding-top: 18px;
  }
  .ideas button {
    width: auto;
    padding: 0 18px;
  }
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
    gap: 24px 14px;
  }
  li button {
    display: block;
    width: 100%;
  }
  img {
    width: 100%;
    height: 150px;
    border-radius: 12px;
    background: var(--ice);
    object-fit: cover;
  }
  li button:hover img {
    filter: brightness(1.07);
  }
  span {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 0 10px;
    padding-top: 9px;
  }
  b {
    font-weight: 600;
    line-height: 1.25;
  }
  small {
    color: var(--soft);
    font-size: 14.5px;
  }
  .sold {
    color: var(--soft);
  }
  .sold img {
    filter: grayscale(1);
    opacity: 0.45;
  }
</style>
