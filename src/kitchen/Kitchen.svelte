<script lang="ts">
  import { onMount } from 'svelte';
  import { embedded } from '../lib/shared.ts';
  import { aed, clock, plural } from '../lib/words.ts';
  import Icon from '../ui/Icon.svelte';
  import Mark from '../ui/Mark.svelte';
  import { bell } from './bell.svelte.ts';
  import Board from './Board.svelte';
  import Selling from './Selling.svelte';
  import { cooking as app } from './state.svelte.ts';

  onMount(() => {
    void app.start();
    if (embedded) void import('../auto/kitchen.ts').then(({ begin }) => begin(app));
  });
  const waiting = $derived(app.of('placed').length);
  $effect(() => {
    if (!embedded) document.title = waiting ? `${waiting} new, Luqma Kitchen` : 'Luqma Kitchen';
  });
  bell(app);
</script>

<main>
  {#if app.view && app.shop}
    <header>
      <div>
        <label>
          <h1 class="hide">Which restaurant this tablet belongs to</h1>
          <select value={app.view.shop} onchange={(e) => app.act('stand', { shop: Number(e.currentTarget.value) })}>
            {#each app.menu as shop, i (shop.id)}<option value={i}>{shop.name}</option>{/each}
          </select>
          <b class="name" aria-hidden="true">{app.shop.name}<Icon name="down" size={17} /></b>
        </label>
        <p>{plural(app.view.orders, 'order')} today<span>, {aed(Math.round(app.view.taken / 100) * 100)} for you</span></p>
      </div>
      <b class="num time">{clock(app.now)}</b>
      <button
        class={['menu', { quiet: app.quiet }]}
        aria-label="Ring for a new order"
        aria-pressed={!app.quiet}
        onclick={() => app.hush()}
      >
        <Icon name={app.quiet ? 'nobell' : 'bell'} />
      </button>
      <button class="menu" aria-label="Dishes that are sold out" onclick={() => (app.selling = true)}>
        <Icon name="list" />
      </button>
    </header>

    <Board />
    {#if app.wrong}<p class="wrong" role="alert">{app.wrong}</p>{/if}
    {#if app.link && !app.link.open}<p class="wrong" role="status">
        No network. What you press is sent as soon as it is back.
      </p>{/if}
    {#if app.selling}<Selling />{/if}
  {:else}
    <div class="wait" aria-busy="true">
      <Mark size={44} />
      <p>{app.trouble || (app.link?.late ? 'No network. This opens as soon as it is back.' : '')}</p>
    </div>
  {/if}
</main>

<style>
  main {
    position: relative;
    display: flex;
    flex-direction: column;
    height: 100%;
    overflow: hidden;
    background: #e6eef2;
    container-type: inline-size;
  }
  header {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 12px 10px 10px 14px;
    padding-top: max(12px, env(safe-area-inset-top));
  }
  header div {
    flex: 1;
    min-width: 0;
  }
  label {
    position: relative;
    display: block;
    width: fit-content;
    max-width: 100%;
  }
  select {
    position: absolute;
    inset: -8px 0;
    width: 100%;
    opacity: 0;
    cursor: pointer;
  }
  select:focus-visible + .name {
    outline: 3px solid var(--ink);
    outline-offset: 3px;
    border-radius: 4px;
  }
  .name {
    display: flex;
    font-family: var(--show);
    font-weight: 600;
    align-items: center;
    gap: 5px;
    font-size: 20px;
    white-space: nowrap;
  }
  header p {
    color: var(--soft);
    font-size: 14px;
    white-space: nowrap;
  }
  .time {
    font-size: 19px;
    font-weight: 600;
  }
  .menu {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border-radius: 12px;
    background: #fff;
  }
  .quiet {
    background: #d3dfe6;
    color: var(--soft);
  }
  .wrong {
    position: absolute;
    z-index: 5;
    inset: auto 10px 10px;
    padding: 12px 14px;
    border-radius: 12px;
    background: var(--ink);
    color: #fff;
    font-size: 15px;
  }
  .wait {
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 14px;
    height: 100%;
    color: var(--soft);
  }
  /* A phone has a clock of its own. */
  @container (max-width: 479px) {
    .time {
      display: none;
    }
  }
  @container (max-width: 359px) {
    header span {
      display: none;
    }
  }
  @container (min-width: 980px) {
    header {
      padding-inline: 18px;
    }
    .name {
      font-size: 24px;
    }
  }
</style>
