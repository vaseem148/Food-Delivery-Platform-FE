<script lang="ts">
  import { fade, fly } from 'svelte/transition';
  import Mark from '../ui/Mark.svelte';
  import Basket from './Basket.svelte';
  import DishSheet from './DishSheet.svelte';
  import DoorPage from './DoorPage.svelte';
  import HomePage from './HomePage.svelte';
  import LiveBar from './LiveBar.svelte';
  import Past from './Past.svelte';
  import ShopPage from './ShopPage.svelte';
  import { eating as app } from './state.svelte.ts';
  import Track from './Track.svelte';

  const page = $derived(app.homeless && app.page !== 'account' ? 'door' : app.page);
  // A new line has to be told again where the food should go.
  $effect(() => {
    if (app.link?.open && app.tower) app.sayHome();
  });
</script>

<main>
  {#if app.view && app.plan}
    {#key page}
      <div class="page" in:fly={{ y: page === 'home' ? 0 : 18, duration: 200 }}>
        {#if page === 'home'}<HomePage />
        {:else if page === 'shop'}<ShopPage />
        {:else if page === 'basket'}<Basket />
        {:else if page === 'track'}<Track />
        {:else if page === 'door'}<DoorPage />
        {:else if page === 'account' && app.account}
          {#await import('../order/AccountHere.svelte') then { default: AccountHere }}<AccountHere />{/await}
        {:else}<Past />{/if}
      </div>
    {/key}
    {#if page === 'home' || page === 'shop'}<LiveBar />{/if}
    {#if app.dish}{#key app.dish}<DishSheet shop={app.dish.shop} dish={app.dish.dish} />{/key}{/if}
    {#if app.link && !app.link.open}
      <p class="lost" role="status" transition:fade={{ duration: 150 }}>
        No network. What you ask for is sent as soon as it is back.
      </p>
    {/if}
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
    max-width: 620px;
    height: 100%;
    margin: 0 auto;
    overflow: hidden;
    background: var(--paper);
    box-shadow: 0 0 0 1px var(--line);
  }
  .page {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
  }
  .wait {
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 14px;
    height: 100%;
    color: var(--soft);
  }
  .lost {
    position: absolute;
    z-index: 30;
    inset: auto 12px 12px;
    padding: 12px 14px;
    border-radius: 12px;
    background: var(--ink);
    color: #fff;
    font-size: 14px;
  }
</style>
