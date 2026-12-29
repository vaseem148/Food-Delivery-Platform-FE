<script lang="ts">
  import { onMount } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import Pages from '../eat/Pages.svelte';
  import { eating as app } from '../eat/state.svelte.ts';
  import { Account } from '../web/account.svelte.ts';
  import Splash from '../web/Splash.svelte';
  import Front from './Front.svelte';
  import Wide from './Wide.svelte';

  const account = new Account('order');
  // Below this the pages of the phone are the better ones.
  const wide = new MediaQuery('min-width: 1000px');
  onMount(() => void account.start());
  $effect(() => {
    if (account.me && !app.account) void app.start(account);
  });
  $effect(() => {
    const titles = {
      home: '',
      shop: app.menu[app.shop]?.name,
      basket: 'Basket',
      track: 'Your order',
      door: 'Your door',
      past: 'Your orders',
      account: 'Your account',
    };
    const title = account.me && titles[app.page];
    document.title = title ? `${title}, Luqma` : 'Luqma';
  });
</script>

{#if account.me}
  {#if !wide.current}<Pages />
  {:else if app.view && app.plan}<Wide />
  {:else}<Splash text={app.link?.late ? 'No network. This opens as soon as it is back.' : ''} />{/if}
{:else if account.me === null}<Front {account} />
{:else}<Splash text={account.away ? 'No network. This opens as soon as it is back.' : ''} />{/if}
