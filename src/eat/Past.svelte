<script lang="ts">
  import Icon from '../ui/Icon.svelte';
  import { photo } from '../lib/menu.ts';
  import { aed, clock } from '../lib/words.ts';
  import { dayName, dayOf } from '../web/days.ts';
  import Nothing from './Nothing.svelte';
  import { eating as app } from './state.svelte.ts';
  import { sentence } from './say.ts';

  const today = $derived(dayOf(app.link?.now ?? 0));
  const when = (at: number) => (dayOf(at) === today ? '' : `${dayName(dayOf(at), today)}, `);
</script>

<header>
  <button aria-label="Back" onclick={() => app.back()}><Icon name="back" /></button>
  <h1>Your orders</h1>
</header>
{#if !app.orders.length}<Nothing />{/if}
<ul class="scroll">
  {#each app.orders as order (order.id)}
    {const shop = $derived(app.menu[order.shop])}
    <li>
      <button onclick={() => app.go('track', { order: order.id })}>
        <img src={photo(shop.dishes[order.lines[0].dish], true)} alt="" width="64" height="64" />
        <span>
          <b>{shop.name}</b>
          <small>{order.lines.map((line) => `${line.n} ${shop.dishes[line.dish].name}`).join(', ')}</small>
          <small>
            {order.done ? `${when(order.done)}handed over at ${clock(order.done)}` : sentence(order, shop.name, null).title}
          </small>
        </span>
        <span class="num">{order.off ? '' : aed(order.total)}</span>
      </button>
    </li>
  {/each}
</ul>

<style>
  header {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 10px 10px 6px 4px;
    padding-top: max(10px, env(safe-area-inset-top));
  }
  header button {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
  }
  h1 {
    font-size: 25px;
    letter-spacing: -0.02em;
  }
  ul {
    flex: 1;
    padding: 0 14px;
  }
  li button {
    display: grid;
    grid-template-columns: 64px 1fr auto;
    gap: 12px;
    width: 100%;
    padding: 12px 0;
    border-bottom: 1px solid var(--line);
  }
  img {
    height: 64px;
    border-radius: 8px;
    background: var(--ice);
    object-fit: cover;
  }
  b,
  small {
    display: block;
  }
  small {
    color: var(--soft);
    font-size: 14px;
    line-height: 1.3;
  }
  small:last-child::first-letter {
    text-transform: uppercase;
  }
</style>
