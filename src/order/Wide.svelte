<script lang="ts">
  import { fade } from 'svelte/transition';
  import DishSheet from '../eat/DishSheet.svelte';
  import type { Step } from '../eat/paths.ts';
  import { eating as app } from '../eat/state.svelte.ts';
  import Track from '../eat/Track.svelte';
  import Icon from '../ui/Icon.svelte';
  import Mark from '../ui/Mark.svelte';
  import Tower from '../ui/Tower.svelte';
  import Clock from '../web/Clock.svelte';
  import { plain } from '../web/where.svelte.ts';
  import AccountHere from './AccountHere.svelte';
  import Around from './Around.svelte';
  import Choose from './Choose.svelte';
  import Found from './Found.svelte';
  import Kitchens from './Kitchens.svelte';
  import Orders from './Orders.svelte';
  import ShopWide from './ShopWide.svelte';
  import Side from './Side.svelte';

  let sought = $state('');
  let field = $state<HTMLInputElement>();
  /** The kitchen under the mouse. The city shows the way from there. */
  let over = $state<number | null>(null);
  const page = $derived(app.homeless && app.page !== 'account' ? 'door' : app.page);
  const seeks = $derived(sought.trim().length > 1);

  // An order that is on its way fills the window, and stays there for the last word when it has arrived.
  let followed = $state<number | null>(null);
  const watched = $derived(app.watched?.id ?? null);
  const runs = $derived(app.live.some(({ id }) => id === watched));
  $effect(() => {
    if (page !== 'track') followed = null;
    else if (runs) followed = watched;
  });
  const full = $derived(page === 'track' && watched !== null && (runs || followed === watched));

  $effect(() => {
    if (app.link?.open && app.tower) app.sayHome();
  });
  const seek = () => {
    if (!['home', 'shop', 'basket'].includes(page)) app.toHome();
  };
  const keys = (event: KeyboardEvent) => {
    const busy = event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [role="dialog"]');
    if (event.key === '/' && !busy && !app.homeless) {
      event.preventDefault();
      field?.focus();
    }
    if (event.key === 'Escape' && event.target === field) [sought] = ['', field?.blur()];
  };
  const step = (what: Partial<Step>) => app.path({ page: 'home', shop: 0, dish: null, order: null, ...what });
  /** A link that stays on the page. */
  const to = (go: () => void) => (event: MouseEvent) => {
    if (!plain(event)) return;
    event.preventDefault();
    sought = '';
    go();
  };
</script>

<svelte:window onkeydown={keys} />

<div class="web">
  <header>
    <a class="logo" href={step({})} onclick={to(() => app.toHome())}><Mark size={27} />Luqma</a>
    <button class="to" data-a="door" disabled={app.homeless} onclick={() => ((sought = ''), app.go('door'))}>
      <Tower floors={app.tower?.floors ?? 1} floor={app.home.floor} />
      <span><b>{app.tower?.name}</b><small>Floor {app.home.floor}, flat {app.home.flat}</small></span>
      <Icon name="down" size={17} />
    </button>
    <label class="find">
      <Icon name="search" size={20} />
      <input
        type="search"
        bind:this={field}
        bind:value={sought}
        oninput={seek}
        disabled={app.homeless}
        placeholder="Dosa, or something with prawns"
        aria-label="Dish or restaurant"
      />
      {#if !sought}<kbd aria-hidden="true">/</kbd>{/if}
    </label>
    <Clock link={app.link} />
    <nav>
      <a
        href={step({ page: 'past' })}
        aria-current={page === 'past' || page === 'track' ? 'page' : undefined}
        onclick={to(() => app.go('past'))}
      >
        Orders{#if app.live.length}<i class="num">{app.live.length}</i>{/if}
      </a>
      <a
        class="who"
        href={step({ page: 'account' })}
        aria-current={page === 'account' ? 'page' : undefined}
        onclick={to(() => app.go('account'))}
      >
        <b aria-hidden="true">{app.account?.me?.name[0]}</b>{app.account?.me?.name}
      </a>
    </nav>
  </header>

  {#if page === 'door'}
    <Choose />
  {:else if full}
    <main class="full"><Track wide /></main>
  {:else if page === 'past' || page === 'track'}
    <Orders />
  {:else if page === 'account'}
    <main class="scroll alone"><AccountHere /></main>
  {:else}
    <div class="split">
      {#key `${page} ${app.shop} ${seeks}`}
        <main class="scroll">
          {#if seeks}<Found bind:sought bind:over />
          {:else if page === 'shop'}<ShopWide />
          {:else}<Kitchens bind:over />{/if}
        </main>
      {/key}
      <aside aria-label="Your side of the city">
        <Around shop={over ?? (page === 'shop' && !seeks ? app.shop : null)} />
        <Side />
      </aside>
    </div>
  {/if}

  {#if app.dish}{#key app.dish}<DishSheet shop={app.dish.shop} dish={app.dish.dish} wide />{/key}{/if}
  {#if app.link && !app.link.open}
    <p class="lost" role="status" transition:fade={{ duration: 150 }}>
      No network. What you ask for is sent as soon as it is back.
    </p>
  {/if}
</div>

<style>
  .web {
    position: relative;
    display: grid;
    grid-template: 68px minmax(0, 1fr) / minmax(0, 1fr);
    height: 100%;
    background: var(--paper);
  }
  header {
    display: grid;
    grid-template-columns: auto auto minmax(220px, 520px) 1fr auto;
    align-items: center;
    gap: 26px;
    padding: 0 28px;
    border-bottom: 1px solid var(--line);
  }
  a {
    color: inherit;
    text-decoration: none;
  }
  .logo {
    display: flex;
    align-items: center;
    gap: 10px;
    font: 600 24px var(--show);
    letter-spacing: -0.03em;
  }
  .to {
    display: flex;
    align-items: center;
    gap: 11px;
    min-height: 48px;
    max-width: 290px;
    padding: 0 10px;
    border-radius: 10px;
  }
  .to:hover:not(:disabled) {
    background: var(--ice);
  }
  .to span {
    min-width: 0;
  }
  .to b {
    display: block;
    overflow: hidden;
    font: 600 16.5px/1.2 var(--show);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .to small {
    color: var(--soft);
    font-size: 14px;
  }
  .find {
    display: flex;
    align-items: center;
    gap: 10px;
    height: 44px;
    padding: 0 12px;
    border-radius: 11px;
    background: var(--ice);
    color: var(--soft);
  }
  .find:focus-within {
    outline: 2.5px solid var(--ink);
  }
  .find input {
    flex: 1;
    min-width: 0;
    height: 100%;
    border: 0;
    outline: none;
    background: none;
    color: var(--ink);
  }
  .find input::placeholder {
    color: var(--soft);
  }
  kbd {
    min-width: 24px;
    border: 1.5px solid #c3d0d8;
    border-radius: 6px;
    font: 600 14px/22px var(--show);
    text-align: center;
  }
  nav {
    display: flex;
    justify-content: flex-end;
    gap: 6px;
  }
  nav a {
    display: flex;
    align-items: center;
    gap: 9px;
    height: 44px;
    padding: 0 13px;
    border-radius: 10px;
    font-weight: 600;
  }
  nav a:hover,
  nav [aria-current] {
    background: var(--ice);
  }
  nav i {
    min-width: 22px;
    padding: 1px 6px;
    border-radius: 7px;
    background: var(--go);
    font-size: 14px;
    font-style: normal;
    text-align: center;
  }
  .who {
    max-width: 200px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .who b {
    display: grid;
    flex: none;
    place-items: center;
    width: 28px;
    height: 28px;
    border-radius: 8px;
    background: var(--ink);
    color: #fff;
    font: 600 15px/1 var(--show);
    text-transform: uppercase;
  }
  .full,
  .split {
    position: relative;
    min-height: 0;
  }
  .split {
    display: grid;
    grid-template-columns: minmax(0, 1fr) clamp(340px, 29vw, 460px);
  }
  .split main {
    container-type: inline-size;
    padding: 30px 40px 60px;
  }
  aside {
    display: grid;
    grid-template-rows: minmax(220px, 42%) minmax(0, 1fr);
    min-height: 0;
    border-left: 1px solid var(--line);
  }
  .lost {
    position: absolute;
    z-index: 30;
    bottom: 20px;
    left: 50%;
    padding: 12px 18px;
    border-radius: 12px;
    background: var(--ink);
    color: #fff;
    translate: -50% 0;
  }
  @media (max-width: 1240px) {
    header {
      gap: 16px;
      padding: 0 20px;
    }
    .split main {
      padding: 24px 26px 50px;
    }
  }
</style>
