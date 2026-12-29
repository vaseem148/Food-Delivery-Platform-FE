<script lang="ts">
  import { eating as app } from '../eat/state.svelte.ts';
  import Icon from '../ui/Icon.svelte';
  import Tower from '../ui/Tower.svelte';
  import AccountPage from '../web/AccountPage.svelte';
</script>

<div class="here">
  <button class="back" onclick={() => app.back()}><Icon name="back" size={18} /> Back</button>
  {#if app.account}
    <AccountPage
      account={app.account}
      gone="Your name, your address and your password are deleted at once. The restaurants keep what they have sold, without knowing to whom."
    >
      <button class="to" onclick={() => app.go('door')}>
        <Tower floors={app.tower?.floors ?? 1} floor={app.home.floor} width={24} height={42} />
        <span><b>{app.tower?.name}</b><small>Floor {app.home.floor}, flat {app.home.flat}</small></span>
        <Icon name="next" size={18} />
      </button>
    </AccountPage>
  {/if}
</div>

<style>
  .here {
    overflow-y: auto;
    height: 100%;
    padding: 20px 16px 40px;
  }
  .here > :global(.page) {
    margin: 0 auto;
  }
  .back {
    display: flex;
    align-items: center;
    gap: 4px;
    width: 100%;
    max-width: 560px;
    min-height: 40px;
    margin: 0 auto;
    color: var(--soft);
    font-weight: 600;
  }
  .to {
    display: grid;
    grid-template-columns: 24px 1fr auto;
    align-items: center;
    gap: 14px;
    width: 100%;
    padding: 13px 0;
    border-top: 1px solid var(--line);
  }
  .to b,
  .to small {
    display: block;
  }
  .to b {
    font: 600 18px/1.2 var(--show);
  }
  .to small {
    color: var(--soft);
    font-size: 15px;
  }
</style>
