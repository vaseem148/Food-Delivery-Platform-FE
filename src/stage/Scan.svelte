<script lang="ts">
  import { encode } from 'uqr';
  import Icon from '../ui/Icon.svelte';
  import { people, staging as stage, type Who } from './state.svelte.ts';

  const { who, close }: { who: Who; close: () => void } = $props();
  const person = $derived(people.find((one) => one.who === who)!);
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  let base = $state(local ? '' : location.origin);
  let none = $state(false);
  let dialog: HTMLDialogElement;
  $effect(() => {
    dialog.showModal();
    if (local)
      void fetch('/api/address')
        .then((answer) => answer.json())
        .then(({ at }: { at: string | null }) => {
          base = at ?? '';
          none = !at;
        })
        .catch(() => {
          none = true;
        });
  });
  const alone = () => {
    stage.setAuto(who, false);
    dialog.close();
  };
  const link = $derived(base && `${base}/${who}#k=${stage.keys![who]}`);
  const code = $derived(link ? encode(link, { border: 0 }) : null);
  const path = $derived(code?.data.flatMap((row, y) => row.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : ''))).join('') ?? '');
</script>

<dialog bind:this={dialog} onclose={close} onclick={(event) => event.target === dialog && dialog.close()} aria-labelledby="scan">
  <button class="close" aria-label="Close" onclick={() => dialog.close()}><Icon name="close" /></button>
  <h2 id="scan">Hold the {person.name.toLowerCase()}'s app yourself</h2>
  {#if code}
    <svg viewBox="0 0 {code.size} {code.size}" role="img" aria-label="QR code with the address of the app">
      <path d={path} fill="#0b1b26" />
    </svg>
    <p>
      Scan it with a phone. It joins this city, and everything you press there happens here.
      {#if local}Phone and computer have to be in the same Wi-Fi, and the firewall has to let port {new URL(base).port} in.{/if}
    </p>
    <a href="/{who}#k={stage.keys![who]}" target="_blank" onclick={alone}>
      <Icon name="alone" size={19} />Or open it in a tab of its own
    </a>
  {:else}
    <p>{none ? 'This computer has no address that a phone could reach.' : 'One moment.'}</p>
    <a href="/{who}#k={stage.keys![who]}" target="_blank"><Icon name="alone" size={19} />Open it in a tab of its own</a>
  {/if}
</dialog>

<style>
  dialog {
    width: min(380px, calc(100vw - 32px));
    padding: 24px;
    border: 0;
    border-radius: 20px;
    color: var(--ink);
  }
  dialog::backdrop {
    background: #0b1b2699;
  }
  h2 {
    padding-right: 44px;
    font-size: 22px;
  }
  .close {
    position: absolute;
    top: 14px;
    right: 14px;
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
  }
  svg[role] {
    width: 100%;
    margin: 20px 0 16px;
  }
  p {
    color: var(--soft);
    font-size: 15px;
  }
  a {
    display: flex;
    align-items: center;
    gap: 8px;
    padding-top: 14px;
    color: var(--ink);
    font-weight: 600;
  }
</style>
