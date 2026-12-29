<script lang="ts">
  // Below the tower: what is on its way, and what is in the basket.
  import { sentence } from '../eat/say.ts';
  import Basket from '../eat/Basket.svelte';
  import { eating as app } from '../eat/state.svelte.ts';
  import { span } from '../lib/words.ts';
  import Icon from '../ui/Icon.svelte';
</script>

<div class="side">
  {#each app.live as order (order.id)}
    <button class="live" onclick={() => app.go('track', { order: order.id })}>
      <b class="num">{order.eta ? span(order.eta) : ''}</b>
      <span>{sentence(order, app.menu[order.shop].name, app.trackOf(order)).title}</span>
      <Icon name="next" size={18} />
    </button>
  {/each}
  <Basket side />
</div>

<style>
  .side {
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  .live {
    display: grid;
    flex: none;
    grid-template-columns: 1fr auto;
    align-items: center;
    gap: 0 10px;
    padding: 11px 16px 12px 22px;
    background: var(--ink);
    color: #fff;
  }
  .live + .live {
    border-top: 1px solid #ffffff26;
  }
  .live:hover {
    background: #17303f;
  }
  .live b {
    grid-column: 1;
    font-size: 22px;
    font-weight: 600;
    letter-spacing: -0.02em;
    line-height: 1.15;
  }
  .live span {
    grid-column: 1;
    color: #c4d3dc;
  }
  .live :global(svg) {
    grid-area: 1 / 2 / 3;
  }
</style>
