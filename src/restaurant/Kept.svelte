<script lang="ts">
  // Every order of the day as a dot: when it came, and how many minutes the bag was early or late.
  import { plural } from '../lib/words.ts';
  import type { Kept } from './sums.ts';

  const { kept, hours, open }: { kept: Kept[]; hours: number[]; open: (order: number) => void } = $props();
  const [EARLY, LATE] = [-10, 15];
  const y = (late: number) => ((LATE - Math.max(EARLY, Math.min(LATE, late))) / (LATE - EARLY)) * 100;
  const x = (hour: number) => ((hour - hours[0]) / hours.length) * 100;
  const text = (late: number) =>
    late > 0 ? `${plural(late, 'minute')} late` : late < 0 ? `${plural(-late, 'minute')} early` : 'on the minute';
  let over = $state<Kept | null>(null);
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="plot" onpointerleave={() => (over = null)}>
  <i class="band" style:top="{y(2)}%" style:height="{y(-2) - y(2)}%"></i>
  {#each [15, 10, 5, 0, -5, -10] as line (line)}
    <i class={['line', { zero: line === 0 }]} style:top="{y(line)}%">
      <span class="num">{line === 0 ? 'as said' : line > 0 ? `+${line}` : `−${-line}`}</span>
    </i>
  {/each}
  {#each kept as one (one.order)}
    <button
      class={{ late: one.late > 2 }}
      style:left="{x(one.hour)}%"
      style:top="{y(one.late)}%"
      aria-label="Order {one.order}: {one.said} minutes said, {text(one.late)}"
      onpointerenter={() => (over = one)}
      onfocus={() => (over = one)}
      onblur={() => (over = null)}
      onclick={() => open(one.order)}
    ></button>
  {/each}
  {#if over}
    <p class={{ left: x(over.hour) > 62 }} style:left="{x(over.hour)}%" style:top="{y(over.late)}%">
      <b>{text(over.late)}</b><span>Order {over.order}, you said {over.said} min</span>
    </p>
  {/if}
  {#each hours as hour, i (hour)}
    {#if i % 2 === 0}<small class="num" style:left="{x(hour)}%">{hour}:00</small>{/if}
  {/each}
</div>

<style>
  .plot {
    position: relative;
    height: 230px;
    margin: 10px 10px 30px 58px;
  }
  .band {
    position: absolute;
    right: 0;
    left: 0;
    background: #e3ecf1;
  }
  .line {
    position: absolute;
    right: 0;
    left: 0;
    border-top: 1px solid var(--line);
  }
  .zero {
    border-top: 1.5px solid var(--faint);
  }
  .line span {
    position: absolute;
    top: -10px;
    right: calc(100% + 9px);
    color: var(--soft);
    font-size: 13.5px;
    font-style: normal;
    white-space: nowrap;
  }
  /* The square is larger than what one sees of it, so that a finger finds it. */
  button {
    position: absolute;
    width: 24px;
    height: 24px;
    translate: -50% -50%;
  }
  button::before {
    position: absolute;
    inset: 6.5px;
    border-radius: 3.5px;
    background: #3f6b82;
    box-shadow: 0 0 0 2px #fff;
    content: '';
  }
  button.late::before {
    rotate: 45deg;
    background: var(--go);
  }
  button:hover {
    z-index: 2;
  }
  button:hover::before {
    inset: 4px;
  }
  p {
    position: absolute;
    z-index: 3;
    margin: -58px 0 0 -10px;
    padding: 7px 12px;
    border-radius: 9px;
    background: var(--ink);
    color: #fff;
    font-size: 14px;
    pointer-events: none;
    white-space: nowrap;
  }
  p.left {
    translate: calc(-100% + 20px);
  }
  p b,
  p span {
    display: block;
  }
  p b {
    font-size: 15.5px;
    font-weight: 600;
  }
  p span {
    color: #c4d3dc;
  }
  small {
    position: absolute;
    top: calc(100% + 8px);
    color: var(--soft);
    font-size: 13.5px;
    translate: -50%;
  }
</style>
