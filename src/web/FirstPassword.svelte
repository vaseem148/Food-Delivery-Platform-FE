<script lang="ts">
  // The first time that a restaurant comes in. What Luqma has handed over is only good for this.
  import Mark from '../ui/Mark.svelte';
  import type { Account } from './account.svelte.ts';

  const { account }: { account: Account } = $props();
  let password = $state('');
  let [wrong, busy, shown] = $state(['', false, false]);
  const submit = async (event: SubmitEvent) => {
    event.preventDefault();
    if (busy) return;
    [busy, wrong] = [true, ''];
    wrong = await account.change({ password: ['', password] });
    busy = false;
  };
</script>

<main class="scroll">
  <div>
    <Mark size={40} />
    <p class="name">{account.me!.name}</p>
    <h1>Now a password of your own.</h1>
    <p class="line">
      The one from Luqma was only for the first time. Choose one that nobody else knows, and use it from now on with your ID
      <b>{account.me!.mail}</b>.
    </p>
    <form onsubmit={submit}>
      <input
        class="hide"
        type="text"
        autocomplete="username"
        value={account.me!.mail}
        tabindex="-1"
        aria-hidden="true"
        readonly
      />
      <label class="field">
        Your password, at least 8 characters
        <input
          type={shown ? 'text' : 'password'}
          bind:value={password}
          required
          minlength="8"
          maxlength="128"
          autocomplete="new-password"
          name="own"
        />
      </label>
      <label class="show"><input type="checkbox" bind:checked={shown} />Show it while I type</label>
      {#if wrong}<p class="wrong" role="alert">{wrong}</p>{/if}
      <button class="go" data-a="own" disabled={busy}>{busy ? 'One moment' : 'Open my restaurant'}</button>
    </form>
    <button class="out" onclick={() => account.leave()}>This is not my restaurant</button>
  </div>
</main>

<style>
  main {
    display: grid;
    height: 100%;
    padding: 32px 20px;
    background: var(--paper);
  }
  div {
    width: 100%;
    max-width: 430px;
    margin: auto;
  }
  .name {
    padding: 22px 0 6px;
    color: var(--go-deep);
    font: 600 19px var(--show);
  }
  h1 {
    font-size: clamp(36px, 9vw, 48px);
    letter-spacing: -0.045em;
    line-height: 0.98;
  }
  .line {
    padding: 13px 0 22px;
    color: var(--soft);
    font-size: 17px;
  }
  .line b {
    color: var(--ink);
    font-weight: 600;
  }
  .show {
    display: flex;
    align-items: center;
    gap: 9px;
    min-height: 48px;
    color: var(--soft);
    cursor: pointer;
  }
  .show input {
    width: 20px;
    height: 20px;
    margin: 0;
    accent-color: var(--ink);
  }
  .wrong {
    padding-bottom: 12px;
    color: var(--stop);
    font-weight: 600;
  }
  .go {
    width: 100%;
  }
  .out {
    min-height: 44px;
    margin-top: 10px;
    color: var(--soft);
    text-decoration: underline;
    text-underline-offset: 4px;
  }
</style>
