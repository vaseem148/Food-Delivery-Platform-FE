<script lang="ts">
  import { onMount } from 'svelte';
  import Icon, { type IconName } from '../ui/Icon.svelte';
  import Mark from '../ui/Mark.svelte';
  import { Account } from '../web/account.svelte.ts';
  import AccountPage from '../web/AccountPage.svelte';
  import Clock from '../web/Clock.svelte';
  import Splash from '../web/Splash.svelte';
  import { Where } from '../web/where.svelte.ts';
  import Front from './Front.svelte';
  import Live from './Live.svelte';
  import Money from './Money.svelte';
  import New from './New.svelte';
  import Orders from './Orders.svelte';
  import Shops from './Shops.svelte';
  import { office as app } from './state.svelte.ts';
  import { isLate } from './words.ts';

  const account = new Account('admin');
  const where = new Where('/admin');
  const pages: { id: string; name: string; icon: IconName }[] = [
    { id: '', name: 'Live', icon: 'city' },
    { id: 'restaurants', name: 'Restaurants', icon: 'pan' },
    { id: 'orders', name: 'Orders', icon: 'receipt' },
    { id: 'money', name: 'Money', icon: 'chart' },
  ];
  onMount(() => void account.start());
  $effect(() => {
    if (account.me && !app.account) void app.start(account);
  });
  /** The entry of the menu that a page belongs to. */
  const at = $derived(where.page === 'live' ? '' : where.page === 'new' ? 'restaurants' : where.page);
  const late = $derived(app.view?.orders.filter((order) => isLate(order, app.now)).length ?? 0);
  $effect(() => {
    document.title = [pages.find(({ id }) => id === at)?.name, 'Luqma Admin'].filter(Boolean).join(', ');
  });
</script>

{#if account.me && app.view && app.plan && app.entries}
  <div class="web">
    <header>
      <p class="logo"><Mark size={27} /><span>Luqma</span></p>
      <nav aria-label="Pages">
        {#each pages as { id, name, icon } (id)}
          <a href={where.to(...(id ? [id] : []))} aria-current={at === id ? 'page' : undefined} onclick={where.follow}>
            <Icon name={icon} size={21} /><span>{name}</span>
            {#if !id && late}<b class="num" title="{late} late">{late}</b>{/if}
          </a>
        {/each}
      </nav>
      <div class="foot">
        <Clock link={app.link} />
        <a href={where.to('account')} aria-current={at === 'account' ? 'page' : undefined} onclick={where.follow}>
          <Icon name="key" size={21} /><span>{account.me.name}</span>
        </a>
      </div>
    </header>
    {#if at === 'restaurants'}
      {#if where.page === 'new'}<New {where} />{:else}<Shops {where} />{/if}
    {:else if at === 'orders'}<Orders {where} />
    {:else if at === 'money'}<Money {where} />
    {:else if at === 'account'}
      <main class="scroll account">
        <AccountPage
          {account}
          help="It is written down where the server runs, as ADMIN_PASSWORD, and can only be changed there."
        />
      </main>
    {:else}<Live {where} />{/if}
    {#if app.link && !app.link.open}
      <p class="lost" role="status">No line to the server. What you see is a moment old.</p>
    {/if}
  </div>
{:else if account.me === null}<Front {account} />
{:else}<Splash text={account.away || app.link?.late ? 'No network. This opens as soon as it is back.' : ''} />{/if}

<style>
  .web {
    position: relative;
    display: grid;
    grid-template: minmax(0, 1fr) / 208px minmax(0, 1fr);
    height: 100%;
    overflow: hidden;
    background: #f6fafb;
  }
  header {
    --soft: #a9bcc8;
    display: flex;
    flex-direction: column;
    padding: 18px 12px 14px;
    background: var(--ink);
    color: #fff;
  }
  .logo {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 0 10px 24px;
    font: 600 24px var(--show);
    letter-spacing: -0.03em;
  }
  nav {
    display: grid;
    gap: 2px;
  }
  a {
    display: flex;
    align-items: center;
    gap: 12px;
    height: 46px;
    padding: 0 12px;
    border-radius: 11px;
    color: #c4d3dc;
    font-weight: 600;
    text-decoration: none;
  }
  a:hover {
    background: #162c3a;
    color: #fff;
  }
  [aria-current] {
    background: #1d3644;
    color: #fff;
  }
  header :focus-visible {
    outline-color: #fff;
  }
  a span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  nav b {
    min-width: 24px;
    margin-left: auto;
    padding: 1px 6px;
    border-radius: 7px;
    background: var(--go);
    color: var(--ink);
    font-size: 14.5px;
    text-align: center;
  }
  .foot {
    display: grid;
    gap: 14px;
    margin-top: auto;
  }
  .foot :global(p) {
    padding: 0 12px;
    text-align: left;
  }
  .account {
    padding: 40px 24px 60px;
  }
  .account :global(.page) {
    margin: 0 auto;
  }
  .lost {
    position: absolute;
    z-index: 9;
    bottom: 18px;
    left: 50%;
    max-width: calc(100% - 24px);
    padding: 12px 18px;
    border-radius: 12px;
    background: var(--ink);
    color: #fff;
    translate: -50% 0;
  }
  @media (max-width: 1180px) and (min-width: 760px) {
    .web {
      grid-template-columns: 84px minmax(0, 1fr);
    }
    header {
      padding: 16px 7px 12px;
    }
    .logo {
      justify-content: center;
      padding: 0 0 18px;
    }
    .logo span {
      display: none;
    }
    a {
      position: relative;
      flex-direction: column;
      justify-content: center;
      gap: 3px;
      height: 62px;
      padding: 0 2px;
      font-size: 13px;
    }
    a span {
      max-width: 100%;
    }
    nav b {
      position: absolute;
      top: 6px;
      left: calc(50% + 7px);
      margin: 0;
    }
    .foot :global(p) {
      padding: 0;
      text-align: center;
    }
    .foot :global(p b) {
      font-size: 18px;
    }
  }
  /* A phone that lies on its side. */
  @media (max-height: 480px) and (min-width: 760px) {
    header {
      padding: 10px 7px 8px;
    }
    .logo {
      padding-bottom: 8px;
    }
    a {
      height: 54px;
    }
    .foot :global(p) {
      display: none;
    }
  }
  /* On a small screen the pages are at the bottom, where the thumb is. */
  @media (max-width: 759px) {
    .web {
      grid-template: minmax(0, 1fr) auto / minmax(0, 1fr);
    }
    header {
      flex-direction: row;
      grid-row: 2;
      padding: 0 4px env(safe-area-inset-bottom);
    }
    .logo,
    .foot :global(p) {
      display: none;
    }
    nav {
      display: contents;
    }
    .foot {
      display: contents;
    }
    a {
      position: relative;
      flex: 1 1 auto;
      flex-direction: column;
      justify-content: center;
      gap: 1px;
      min-width: 0;
      height: 60px;
      padding: 0 2px;
      border-radius: 0;
      font-size: 13px;
    }
    a span {
      max-width: 100%;
    }
    [aria-current] {
      background: none;
      box-shadow: inset 0 3px 0 var(--go);
    }
    nav b {
      position: absolute;
      top: 5px;
      left: calc(50% + 7px);
      margin: 0;
    }
    .account {
      padding: 26px 16px 40px;
    }
    .lost {
      bottom: calc(74px + env(safe-area-inset-bottom));
      width: max-content;
    }
  }
</style>
