<script lang="ts">
  import type { Snippet } from 'svelte';
  import { fade, fly } from 'svelte/transition';

  interface Props {
    label: string;
    close: () => void;
    children: Snippet;
    /** Room for two columns, where the screen has it. */
    wide?: boolean;
  }
  const { label, close, children, wide = false }: Props = $props();
  let sheet: HTMLElement;
  $effect(() => {
    const before = document.activeElement as HTMLElement | null;
    sheet.focus({ preventScroll: true });
    return () => before?.focus?.({ preventScroll: true });
  });
  const keys = (event: KeyboardEvent) => {
    if (event.key === 'Escape') close();
    if (event.key !== 'Tab') return;
    const stops = [...sheet.querySelectorAll<HTMLElement>('button:not(:disabled), input, textarea, select, a[href]')];
    const [first, last] = [stops[0], stops.at(-1)];
    const at = document.activeElement;
    // Tab goes around in here, and not to the page behind it.
    const next = event.shiftKey ? (at === first || at === sheet ? last : null) : at === last ? first : null;
    if (!next) return;
    event.preventDefault();
    next.focus();
  };
</script>

<div class="behind" transition:fade={{ duration: 160 }} onclick={close} role="presentation"></div>
<div
  class={['sheet scroll', { wide }]}
  bind:this={sheet}
  role="dialog"
  aria-modal="true"
  aria-label={label}
  tabindex="-1"
  onkeydown={keys}
  transition:fly={{ y: 420, duration: 260, opacity: 1 }}
>
  {@render children()}
</div>

<style>
  .behind {
    position: absolute;
    z-index: 20;
    inset: 0;
    background: #0b1b2680;
  }
  .sheet {
    position: absolute;
    z-index: 21;
    inset: auto 0 0;
    max-height: 94%;
    border-radius: 20px 20px 0 0;
    background: var(--paper);
    outline: none;
  }
  /* On a tablet or a computer it stands in the middle. */
  @media (min-width: 760px) {
    .sheet {
      inset: 50% 24px auto;
      max-width: 540px;
      margin: 0 auto;
      border-radius: 20px;
      translate: 0 -50%;
    }
    .wide {
      max-width: 900px;
    }
  }
</style>
