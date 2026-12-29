<script lang="ts">
  // What time it is in the shared city. Its clock runs quicker than ours, and says so.
  import { clock } from '../lib/words.ts';

  const { link }: { link: { now: number; speed: number } | null } = $props();
  const WORDS: Record<number, string> = { 2: 'twice', 5: 'five times', 10: 'ten times', 20: 'twenty times', 60: 'sixty times' };
  let now = $state(0);
  $effect(() => {
    const look = () => (now = link?.now ?? 0);
    look();
    const beat = setInterval(look, 250);
    return () => clearInterval(beat);
  });
  const speed = $derived(link?.speed ?? 1);
  const quick = $derived(speed > 1 ? `${WORDS[speed] ?? `${speed} times`} as fast` : '');
</script>

<p title={quick && `The clock of this city runs ${quick} as yours`}>
  <b class="num">{clock(now)}</b>{#if quick}<small>{quick}</small>{/if}
</p>

<style>
  p {
    line-height: 1.1;
    text-align: right;
  }
  b {
    display: block;
    font-size: 20px;
    font-weight: 600;
  }
  small {
    color: var(--soft);
    font-size: 13px;
    white-space: nowrap;
  }
  @media (max-width: 1160px) {
    small {
      display: none;
    }
  }
</style>
