<script lang="ts">
  import Icon from '../ui/Icon.svelte';
  import Sheet from '../ui/Sheet.svelte';
  import { photo } from '../lib/menu.ts';
  import { money } from '../lib/words.ts';
  import { cooking as app } from './state.svelte.ts';
</script>

<Sheet label="What you sell today" close={() => (app.selling = false)}>
  <header>
    <h2>What you sell today</h2>
    <button aria-label="Close" onclick={() => (app.selling = false)}><Icon name="close" /></button>
  </header>
  <p>A dish that is switched off cannot be ordered from this second on. Tomorrow morning everything is back.</p>
  <ul>
    {#each app.shop!.dishes as dish, i (dish.id)}
      {const sold = $derived(app.view!.sold.includes(i))}
      <li>
        <button role="switch" aria-checked={!sold} data-a="sell:{i}" onclick={() => app.act('sell', { dish: i, sold: !sold })}>
          <img src={photo(dish, true)} alt="" width="52" height="44" class={{ sold }} />
          <span>{dish.name}<small class="num">{sold ? 'Sold out' : money(dish.price)}</small></span>
          <i></i>
        </button>
      </li>
    {/each}
  </ul>
</Sheet>

<style>
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 14px 8px 0 16px;
  }
  header button {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
  }
  h2 {
    font-size: 22px;
  }
  p {
    padding: 0 16px 10px;
    color: var(--soft);
    font-size: 15px;
  }
  ul {
    padding: 0 16px max(16px, env(safe-area-inset-bottom));
  }
  li button {
    display: grid;
    grid-template-columns: 52px 1fr 50px;
    align-items: center;
    gap: 12px;
    width: 100%;
    padding: 8px 0;
    border-top: 1px solid var(--line);
    font-weight: 600;
  }
  img {
    height: 44px;
    border-radius: 6px;
    background: var(--ice);
    object-fit: cover;
  }
  .sold {
    filter: grayscale(1);
    opacity: 0.45;
  }
  small {
    display: block;
    color: var(--soft);
    font-size: 14px;
    font-weight: 400;
  }
  i {
    position: relative;
    width: 50px;
    height: 30px;
    border-radius: 9px;
    background: #b7c6cf;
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
</style>
