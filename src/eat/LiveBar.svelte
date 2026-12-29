<script lang="ts">
  import { fly } from 'svelte/transition';
  import { aed, plural, span } from '../lib/words.ts';
  import { eating as app } from './state.svelte.ts';
  import { sentence } from './say.ts';

  const order = $derived(app.running);
</script>

{#if app.pieces || order}
  <div class="bars" transition:fly={{ y: 60, duration: 220 }}>
    {#if order}
      <button class="live" onclick={() => app.go('track', { order: order.id })}>
        <span>{sentence(order, app.menu[order.shop].name, app.trackOf(order)).title}</span>
        <b class="num">{order.eta ? span(order.eta) : ''}</b>
      </button>
    {/if}
    {#if app.pieces}
      <button class="go" data-a="basket" onclick={() => app.go('basket')}>
        <span>{plural(app.pieces, 'dish', 'dishes')} from {app.menu[app.basket.shop].name}</span>
        <b class="num">{aed(app.food)}</b>
      </button>
    {/if}
  </div>
{/if}

<style>
  .bars {
    position: absolute;
    z-index: 5;
    inset: auto 10px max(10px, env(safe-area-inset-bottom));
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 6px;
  }
  button {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-height: 56px;
    padding: 0 16px;
    border-radius: 14px;
    box-shadow: 0 6px 24px #0b1b2638;
    font-size: 15.5px;
  }
  span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  b {
    flex: none;
    font-size: 17px;
    font-weight: 650;
  }
  .live {
    background: var(--ink);
    color: #fff;
  }
</style>
