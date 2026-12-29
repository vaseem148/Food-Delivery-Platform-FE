<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Account } from './account.svelte.ts';

  interface Props {
    account: Account;
    /** What is deleted with the account, and what stays. Without it the account is not theirs to rename or to delete. */
    gone?: string;
    /** Who helps when the password is forgotten. */
    help?: string;
    children?: Snippet;
  }
  const {
    account,
    gone = '',
    help = 'This server sends no e-mails. Nobody can send you a new password, so keep this one well.',
    children,
  }: Props = $props();
  const me = $derived(account.me!);

  let name = $derived(account.me?.name ?? '');
  let [mail, first] = $state(['', '']);
  let [old, next] = $state(['', '']);
  let [sure, password] = $state([false, '']);
  /** What came out, next to the form that it is about. */
  let said = $state<{ about: string; text: string; good: boolean } | null>(null);
  let busy = $state(false);

  const run = (about: string, done: string, doing: () => Promise<string>) => async (event: Event) => {
    event.preventDefault();
    if (busy) return;
    busy = true;
    const wrong = await doing();
    said = { about, text: wrong || done, good: !wrong };
    busy = false;
  };
  const rename = run('name', 'Saved.', () => account.change({ name }));
  const keep = run('keep', '', async () => {
    const wrong = await account.join(name, mail, first);
    if (!wrong) account.lost();
    return wrong;
  });
  const change = run('password', 'Changed. Other browsers have to sign in again.', async () => {
    const wrong = await account.change({ password: [old, next] });
    if (!wrong) [old, next] = ['', ''];
    return wrong;
  });
  const remove = run('remove', '', () => account.remove(password));
  const leave = run('leave', '', () => account.leave());
</script>

{#snippet word(about: string)}
  {#if said?.about === about && said.text}<p class={['word', { good: said.good }]} role={said.good ? 'status' : 'alert'}>
      {said.text}
    </p>{/if}
{/snippet}

<div class="page">
  <h1>{me.name}</h1>
  <p class="mail">{me.mail ?? 'You look around without an account.'}</p>
  {@render children?.()}

  {#if me.fixed}
    <section>
      {#if account.practice || gone}
        <h2>A practice account</h2>
        <p>Everybody shares it, so its name and its password stay as they are.</p>
      {:else}
        <h2>Password</h2>
        <p>{help}</p>
      {/if}
    </section>
  {:else}
    {#if account.guest}
      <section>
        <h2>Keep it</h2>
        <p>With an address and a password you can come back from any browser. Everything from now stays yours.</p>
        <form onsubmit={keep}>
          <label>Your name<input bind:value={name} required maxlength="40" autocomplete="name" /></label>
          <label>E-mail<input type="email" bind:value={mail} required maxlength="120" autocomplete="username" /></label>
          <label>
            Password, at least 8 characters
            <input type="password" bind:value={first} required minlength="8" maxlength="128" autocomplete="new-password" />
          </label>
          {@render word('keep')}
          <button class="go" disabled={busy}>Make my account</button>
        </form>
      </section>
    {:else}
      {#if gone}
        <section>
          <h2>Name</h2>
          <form onsubmit={rename}>
            <label>
              What the others call you
              <input bind:value={name} required maxlength="40" autocomplete="name" />
            </label>
            {@render word('name')}
            <button class="plain" disabled={busy || name.trim() === me.name}>Save the name</button>
          </form>
        </section>
      {/if}
      <section>
        <h2>Password</h2>
        <form onsubmit={change}>
          <label>
            The old one<input type="password" bind:value={old} required maxlength="128" autocomplete="current-password" />
          </label>
          <label>
            The new one, at least 8 characters
            <input type="password" bind:value={next} required minlength="8" maxlength="128" autocomplete="new-password" />
          </label>
          {@render word('password')}
          <button class="plain" disabled={busy}>Change the password</button>
        </form>
        <p class="note">{help}</p>
      </section>
    {/if}
    {#if gone}<section>
        <h2>Delete the account</h2>
        <p>{gone}</p>
        {#if sure}
          <form onsubmit={remove}>
            {#if me.mail}
              <label>
                Your password, to be sure
                <input type="password" bind:value={password} required maxlength="128" autocomplete="current-password" />
              </label>
            {/if}
            {@render word('remove')}
            <div class="two">
              <button class="stop" data-a="delete" disabled={busy}>Delete it for good</button>
              <button class="plain" type="button" onclick={() => (sure = false)}>Keep it</button>
            </div>
          </form>
        {:else}<button class="plain" onclick={() => (sure = true)}>Delete my account</button>{/if}
      </section>{/if}
  {/if}
  {@render word('leave')}
  <button class="go out" data-a="leave" disabled={busy} onclick={leave}>Sign out</button>
</div>

<style>
  .page {
    width: 100%;
    max-width: 560px;
  }
  h1 {
    overflow-wrap: anywhere;
    font-size: 40px;
    letter-spacing: -0.04em;
  }
  .mail {
    padding: 4px 0 18px;
    color: var(--soft);
    font-size: 17px;
  }
  section {
    padding: 18px 0 20px;
    border-top: 1px solid var(--line);
  }
  h2 {
    padding-bottom: 4px;
    font-size: 20px;
  }
  section p {
    color: var(--soft);
  }
  form {
    padding-top: 6px;
  }
  label {
    display: block;
    padding: 6px 0 8px;
    color: var(--soft);
    font-size: 15px;
  }
  input {
    display: block;
    width: 100%;
    height: 48px;
    margin-top: 4px;
    padding: 0 13px;
    border: 1.5px solid var(--faint);
    border-radius: 11px;
    background: none;
    color: var(--ink);
    font-size: 16.5px;
  }
  section > .plain,
  section > form > button {
    margin-top: 8px;
  }
  .note {
    padding-top: 12px;
    font-size: 14.5px;
  }
  .two {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 8px;
  }
  .stop {
    min-height: 46px;
    padding: 0 16px;
    border-radius: 12px;
    background: var(--stop);
    color: #fff;
    font-weight: 600;
  }
  .word {
    padding: 4px 0;
    color: var(--stop) !important;
    font-weight: 600;
  }
  .good {
    color: var(--ink) !important;
  }
  .out {
    width: 100%;
    margin-top: 6px;
    background: var(--ink);
    color: var(--paper);
  }
  .out:hover {
    background: var(--soft);
  }
</style>
