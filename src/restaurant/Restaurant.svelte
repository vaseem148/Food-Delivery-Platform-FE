<script lang="ts">
  import { onMount } from 'svelte';
  import { fade } from 'svelte/transition';
  import { bell } from '../kitchen/bell.svelte.ts';
  import Board from '../kitchen/Board.svelte';
  import { cooking as app } from '../kitchen/state.svelte.ts';
  import { dishes } from '../lib/menu.ts';
  import Icon, { type IconName } from '../ui/Icon.svelte';
  import Mark from '../ui/Mark.svelte';
  import { Account } from '../web/account.svelte.ts';
  import AccountPage from '../web/AccountPage.svelte';
  import Clock from '../web/Clock.svelte';
  import FirstPassword from '../web/FirstPassword.svelte';
  import Splash from '../web/Splash.svelte';
  import { Where } from '../web/where.svelte.ts';
  import Books from './Books.svelte';
  import Front from './Front.svelte';
  import Menu from './Menu.svelte';
  import Today from './Today.svelte';

  const account = new Account('restaurant');
  const where = new Where('/restaurant');
  const pages: { id: string; name: string; icon: IconName }[] = [
    { id: '', name: 'Orders', icon: 'pan' },
    { id: 'menu', name: 'Menu', icon: 'list' },
    { id: 'today', name: 'Today', icon: 'clock' },
    { id: 'history', name: 'History', icon: 'receipt' },
  ];
  onMount(() => void account.start());
  $effect(() => {
    if (account.me && !account.me.fresh && !app.account) void app.start(account);
  });
  bell(app);
  // Without a menu there is only one thing to do.
  let begun = false;
  $effect(() => {
    if (begun || !app.shop || !app.view) return;
    begun = true;
    if (!where.page && !dishes(app.shop).length) where.go('menu');
  });

  const waiting = $derived(app.of('placed').length);
  $effect(() => {
    const name = app.shop?.name ?? 'Luqma Restaurant';
    document.title = waiting ? `${waiting} new, ${name}` : name;
  });
  let sure = $state(false);
</script>

{#if account.me?.fresh}<FirstPassword {account} />
{:else if account.me && app.view && app.shop}
  <div class="web">
    <header>
      <Mark size={26} />
      <p class="name">{app.shop.name}</p>
      <nav aria-label="Pages">
        {#each pages as { id, name, icon } (id)}
          <a href={where.to(...(id ? [id] : []))} aria-current={where.page === id ? 'page' : undefined} onclick={where.follow}>
            <span class="icon"><Icon name={icon} size={21} /></span>{name}
            {#if !id && waiting}<b class="num">{waiting}</b>{/if}
          </a>
        {/each}
      </nav>
      <Clock link={app.link} />
      <button
        class="open"
        role="switch"
        aria-checked={app.view.open}
        data-a="open"
        onclick={() => (app.view!.open ? (sure = true) : app.act('open', { open: true }))}
      >
        <span>{app.view.open ? 'Taking orders' : 'Closed'}</span><i></i>
      </button>
      <button class="tool" aria-label="Ring for a new order" aria-pressed={!app.quiet} onclick={() => app.hush()}>
        <Icon name={app.quiet ? 'nobell' : 'bell'} />
      </button>
      <a
        class="tool"
        href={where.to('account')}
        aria-label="Account"
        aria-current={where.page === 'account' ? 'page' : undefined}
        onclick={where.follow}
      >
        <b class="letter">{app.shop.name[0]}</b>
      </a>
    </header>

    {#if app.view.off}
      <section class="shut" aria-label="Off the list">
        Luqma has taken {app.shop.name} off the list, so customers do not see it. Talk to the people who gave you your ID.
      </section>
    {:else if !app.view.open}
      <section class="shut" aria-label="Closed">
        Customers see that {app.shop.name} is not cooking. What has been ordered before still has to go out.
        <button data-a="reopen" onclick={() => app.act('open', { open: true })}>Take orders again</button>
      </section>
    {:else if app.view.away && !where.page}
      <section class="shut" aria-label="A stand-in cooks">
        Nobody has answered here for a while, so a stand-in cooks for the practice town. What real people order still rings.
        <button data-a="back" onclick={() => app.act('open', { open: true })}>I am back</button>
      </section>
    {/if}
    {#if where.page === 'menu'}<Menu />
    {:else if where.page === 'today'}<Today {where} />
    {:else if where.page === 'history'}<Books {where} />
    {:else if where.page === 'account'}
      <main class="scroll account">
        <AccountPage
          {account}
          help="Forgotten? Luqma gives you a new first password. The people there also change the name and the place."
        />
      </main>
    {:else}
      <main class="orders">
        <h1 class="hide">Orders</h1>
        <Board />
      </main>
    {/if}

    {#if sure}
      <div class="ask" role="alertdialog" aria-label="Stop taking orders?" transition:fade={{ duration: 120 }}>
        <p><b>Stop taking orders?</b> Nobody can order here until you switch it on again.</p>
        <div>
          <button class="plain" onclick={() => (sure = false)}>Go on cooking</button>
          <button class="go" data-a="shut" onclick={() => ((sure = false), app.act('open', { open: false }))}>
            Stop for now
          </button>
        </div>
      </div>
    {/if}
    {#if app.wrong}<p class="wrong" role="alert">{app.wrong}</p>{/if}
    {#if app.link && !app.link.open}
      <p class="wrong" role="status">No network. What you press is sent as soon as it is back.</p>
    {/if}
  </div>
{:else if account.me === null}<Front {account} />
{:else}<Splash text={account.away || app.link?.late ? 'No network. This opens as soon as it is back.' : ''} />{/if}

<style>
  .orders {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
  }
  .web {
    position: relative;
    display: flex;
    flex-direction: column;
    height: 100%;
    overflow: hidden;
    background: #e6eef2;
  }
  header {
    display: flex;
    flex: none;
    align-items: center;
    gap: 12px;
    min-height: 68px;
    padding: 0 22px;
  }
  .name {
    overflow: hidden;
    font: 600 23px var(--show);
    letter-spacing: -0.025em;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  nav {
    display: flex;
    gap: 2px;
    margin: 0 auto 0 18px;
  }
  a {
    color: inherit;
    text-decoration: none;
  }
  nav a {
    display: flex;
    align-items: center;
    gap: 8px;
    height: 44px;
    padding: 0 15px;
    border-radius: 11px;
    color: #3b5160;
    font-weight: 600;
  }
  nav a:hover {
    background: #d8e3e9;
  }
  nav [aria-current] {
    background: #fff;
    color: var(--ink);
  }
  nav b {
    min-width: 23px;
    padding: 1px 6px;
    border-radius: 7px;
    background: var(--go);
    color: var(--ink);
    font-size: 14.5px;
    text-align: center;
  }
  .icon {
    display: none;
  }
  .open {
    display: flex;
    align-items: center;
    gap: 10px;
    height: 44px;
    margin-left: 8px;
    padding: 0 8px 0 14px;
    border-radius: 11px;
    background: #fff;
    font-weight: 600;
    white-space: nowrap;
  }
  .open i {
    position: relative;
    width: 46px;
    height: 28px;
    border-radius: 8px;
    background: #8fa3af;
    transition: background 0.15s;
  }
  .open i::after {
    position: absolute;
    top: 3px;
    left: 3px;
    width: 22px;
    height: 22px;
    border-radius: 5.5px;
    background: #fff;
    content: '';
    transition: transform 0.15s;
  }
  .open[aria-checked='true'] i {
    background: var(--ink);
  }
  .open[aria-checked='true'] i::after {
    transform: translateX(18px);
  }
  .tool {
    display: grid;
    flex: none;
    place-items: center;
    width: 44px;
    height: 44px;
    border-radius: 11px;
    background: #fff;
  }
  .tool[aria-pressed='false'] {
    background: #d3dfe6;
    color: #3b5160;
  }
  .letter {
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    border-radius: 8px;
    background: var(--ink);
    color: #fff;
    font: 600 16px/1 var(--show);
  }
  .shut {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 16px;
    padding: 11px 22px;
    background: var(--ink);
    color: #fff;
  }
  .shut button {
    min-height: 30px;
    color: #ff9a73;
    font-weight: 600;
    text-decoration: underline;
    text-underline-offset: 4px;
  }
  .account {
    flex: 1;
    padding: 36px 22px 50px;
    background: #f6fafb;
  }
  .account :global(.page) {
    margin: 0 auto;
  }
  .ask {
    position: absolute;
    z-index: 9;
    top: 74px;
    right: 22px;
    width: min(380px, calc(100% - 28px));
    padding: 18px;
    border-radius: 16px;
    background: #fff;
    box-shadow: 0 18px 50px #0b1b2647;
  }
  .ask p {
    padding-bottom: 14px;
    color: var(--soft);
  }
  .ask b {
    display: block;
    color: var(--ink);
    font: 600 19px var(--show);
  }
  .ask div {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }
  .ask .go {
    min-height: 46px;
    font-size: 16px;
  }
  .wrong {
    position: absolute;
    z-index: 8;
    bottom: 18px;
    left: 50%;
    max-width: calc(100% - 24px);
    padding: 12px 18px;
    border-radius: 12px;
    background: var(--ink);
    color: #fff;
    translate: -50% 0;
  }
  @media (max-width: 1160px) {
    nav a {
      padding: 0 11px;
    }
  }
  /* On a small screen the pages are at the bottom, where the thumb is. */
  @media (max-width: 899px) {
    header {
      gap: 9px;
      min-height: 60px;
      padding: env(safe-area-inset-top) 12px 0;
    }
    .name {
      flex: 1;
      font-size: 20px;
    }
    .open {
      margin: 0;
      padding: 0 8px;
    }
    .open span {
      position: absolute;
      overflow: hidden;
      width: 1px;
      height: 1px;
      clip-path: inset(50%);
    }
    nav {
      position: absolute;
      z-index: 6;
      inset: auto 0 0;
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 0;
      margin: 0;
      padding-bottom: env(safe-area-inset-bottom);
      border-top: 1px solid #cfdce3;
      background: #fff;
    }
    nav a {
      position: relative;
      flex-direction: column;
      justify-content: center;
      gap: 1px;
      height: 60px;
      padding: 0;
      border-radius: 0;
      font-size: 13.5px;
    }
    nav [aria-current] {
      box-shadow: inset 0 3px 0 var(--go);
    }
    nav b {
      position: absolute;
      top: 6px;
      left: calc(50% + 6px);
    }
    .icon {
      display: block;
    }
    .web {
      padding-bottom: calc(60px + env(safe-area-inset-bottom));
    }
    .wrong {
      bottom: calc(74px + env(safe-area-inset-bottom));
    }
  }
  @media (max-width: 420px) {
    header > :global(svg) {
      display: none;
    }
  }
</style>
