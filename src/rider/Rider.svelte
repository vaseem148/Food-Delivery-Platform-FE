<script lang="ts">
  import { onMount } from 'svelte';
  import Ride from '../ride/Ride.svelte';
  import { riding as app } from '../ride/state.svelte.ts';
  import Icon from '../ui/Icon.svelte';
  import { Account } from '../web/account.svelte.ts';
  import AccountPage from '../web/AccountPage.svelte';
  import Splash from '../web/Splash.svelte';
  import { Where } from '../web/where.svelte.ts';
  import Earned from './Earned.svelte';
  import Front from './Front.svelte';

  const account = new Account('rider');
  const where = new Where('/rider');
  onMount(() => void account.start());

  // Somebody who reads their earnings must not miss a ride.
  const busy = $derived(Boolean(app.offer ?? app.job));
  $effect(() => {
    if (busy && where.page) where.go();
  });
  $effect(() => {
    document.title = app.offer ? 'A ride for you, Luqma Rider' : 'Luqma Rider';
  });
</script>

{#snippet foot()}
  <nav aria-label="Pages">
    <a href={where.to('earned')} onclick={where.follow}>Rides and money<Icon name="next" size={18} /></a>
    <a href={where.to('account')} onclick={where.follow}>Account<Icon name="next" size={18} /></a>
  </nav>
{/snippet}

{#if account.me}
  <!-- The map stays: it hears the satellites and rings, whatever somebody is reading. -->
  <div class={['ride', { behind: where.page }]} inert={Boolean(where.page)}><Ride {account} {foot} /></div>
  {#if where.page}
    <main class="scroll">
      <div class="page">
        <button class="back" onclick={() => where.go()}><Icon name="back" size={20} /> Back to the map</button>
        {#if where.page === 'account'}
          <AccountPage
            {account}
            gone="Your name, your address and your password are deleted at once. The kitchens and customers of your rides only read “a former rider” from then on."
          />
        {:else}<Earned />{/if}
      </div>
    </main>
  {/if}
{:else if account.me === null}<Front {account} />
{:else}<Splash text={account.away ? 'No network. This opens as soon as it is back.' : ''} />{/if}

<style>
  :global([data-app='rider'] body) {
    background: #07131b;
  }
  .ride {
    height: 100%;
  }
  .behind {
    visibility: hidden;
  }
  nav {
    padding-top: 10px;
  }
  a {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 48px;
    border-top: 1px solid #203845;
    color: #c4d3dc;
    font-size: 17px;
    font-weight: 600;
    text-decoration: none;
  }
  a:first-child {
    border-top: 0;
  }
  a:hover {
    color: #fff;
  }
  main {
    position: absolute;
    inset: 0;
    background: #07131b;
    color: #fff;
  }
  .page {
    max-width: 860px;
    margin: 0 auto;
    padding: max(16px, env(safe-area-inset-top)) 18px 50px;
  }
  .back {
    display: flex;
    align-items: center;
    gap: 5px;
    min-height: 44px;
    margin: 0 0 14px -5px;
    color: var(--soft);
    font-size: 16.5px;
    font-weight: 600;
  }
  .back:hover {
    color: #fff;
  }
</style>
