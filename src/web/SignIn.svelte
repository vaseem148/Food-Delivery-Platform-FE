<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Account } from './account.svelte.ts';

  interface Props {
    account: Account;
    title: string;
    line: string;
    /** Restaurants and admins get their account from us. */
    joins?: boolean;
    /** What a restaurant signs in with instead of an address. */
    by?: string;
    /** What to call the way in without an account. */
    look?: string;
    children?: Snippet;
  }
  const { account, title, line, joins = true, by = '', look = '', children }: Props = $props();

  let fresh = $state(false);
  let [name, mail, password] = $state(['', '', '']);
  let shown = $state(false);
  let [wrong, busy] = $state(['', false]);
  const practice = $derived(account.practice);

  const go = async (doing: () => Promise<string>) => {
    if (busy) return;
    [busy, wrong] = [true, ''];
    wrong = await doing();
    busy = false;
  };
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    void go(() => (fresh ? account.join(name, mail, password) : account.enter(mail, password)));
  };
</script>

<div class="in">
  <h1>{title}</h1>
  <p class="line">{line}</p>

  {#if joins}
    <div class="which" role="radiogroup" aria-label="Do you have an account?">
      <button role="radio" aria-checked={!fresh} data-a="known" onclick={() => ([fresh, wrong] = [false, ''])}>Sign in</button>
      <button role="radio" aria-checked={fresh} data-a="fresh" onclick={() => ([fresh, wrong] = [true, ''])}>New here</button>
    </div>
  {/if}
  <form onsubmit={submit}>
    {#if fresh}
      <label>Your name<input bind:value={name} required maxlength="40" autocomplete="name" aria-label="Your name" /></label>
    {/if}
    <label>
      {by || 'E-mail'}
      <input
        type={by ? 'text' : 'email'}
        bind:value={mail}
        required
        maxlength="120"
        autocomplete="username"
        autocapitalize="none"
        spellcheck="false"
        aria-label={by || 'E-mail'}
      />
    </label>
    <label class="secret">
      Password{#if fresh}<small>at least 8 characters</small>{/if}
      <input
        type={shown ? 'text' : 'password'}
        bind:value={password}
        required
        minlength={fresh ? 8 : undefined}
        maxlength="128"
        autocomplete={fresh ? 'new-password' : 'current-password'}
        aria-label="Password"
      />
      <button type="button" aria-pressed={shown} onclick={() => (shown = !shown)}>{shown ? 'Hide' : 'Show'}</button>
    </label>
    {#if wrong}<p class="wrong" role="alert">{wrong}</p>{/if}
    <button class="go" data-a="enter" disabled={busy}>{busy ? 'One moment' : fresh ? 'Make my account' : 'Sign in'}</button>
  </form>

  {#if practice && !fresh}
    <p class="practice">
      <span>To try it, everybody may use <b>{practice.mail}</b> with the password <b>{practice.password}</b>.</span>
      <button data-a="practice" disabled={busy} onclick={() => go(() => account.enter(practice.mail, practice.password))}>
        Sign in with it
      </button>
    </p>
  {/if}
  {#if practice && look}
    <button class="plain look" data-a="look" disabled={busy} onclick={() => go(() => account.look())}>{look}</button>
  {/if}
  {@render children?.()}
</div>

<style>
  .in {
    width: 100%;
    max-width: 400px;
  }
  h1 {
    font-size: clamp(36px, 9vw, 48px);
    letter-spacing: -0.045em;
    line-height: 0.98;
  }
  .line {
    padding: 12px 0 24px;
    color: var(--soft);
    font-size: 17px;
  }
  .which {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 2px;
    margin-bottom: 18px;
    padding: 3px;
    border-radius: 12px;
    background: var(--ice);
  }
  .which button {
    height: 42px;
    border-radius: 9px;
    font-weight: 600;
    text-align: center;
  }
  .which [aria-checked='true'] {
    background: var(--ink);
    color: var(--paper);
  }
  label {
    position: relative;
    display: block;
    padding-bottom: 14px;
    color: var(--soft);
    font-size: 15px;
  }
  label small {
    padding-left: 8px;
    font-size: 14px;
  }
  input {
    display: block;
    width: 100%;
    height: 50px;
    margin-top: 4px;
    padding: 0 14px;
    border: 1.5px solid var(--faint);
    border-radius: 11px;
    background: none;
    color: var(--ink);
    font-size: 17px;
  }
  input:focus-visible {
    border-color: var(--ink);
    outline: 1.5px solid var(--ink);
    outline-offset: 0;
    border-radius: 11px;
  }
  .secret input {
    padding-right: 72px;
  }
  .secret button {
    position: absolute;
    right: 4px;
    bottom: 18px;
    height: 42px;
    padding: 0 12px;
    color: var(--ink);
    font-size: 15px;
    font-weight: 600;
  }
  .wrong {
    padding-bottom: 12px;
    color: var(--stop);
    font-weight: 600;
  }
  form .go {
    width: 100%;
  }
  .practice {
    margin-top: 18px;
    padding: 13px 15px;
    border-radius: 12px;
    background: var(--go-pale);
    color: var(--ink);
    font-size: 15px;
  }
  .practice b {
    font-weight: 600;
    white-space: nowrap;
  }
  .practice button {
    display: block;
    margin-top: 6px;
    font-weight: 650;
    text-decoration: underline;
    text-decoration-thickness: 1.5px;
    text-underline-offset: 4px;
  }
  .look {
    width: 100%;
    margin-top: 10px;
    min-height: 50px;
  }
</style>
