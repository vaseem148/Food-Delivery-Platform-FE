<script lang="ts" module>
  export interface Bar {
    label: string;
    /** The label in full, for whoever wants to know exactly. */
    name?: string;
    value: number;
    /** What the bar says when somebody points at it. */
    says: string;
    more?: string;
    now?: boolean;
    /** It is only there to compare with. */
    pale?: boolean;
  }
  /** 0, 5, 10: at most four lines, at numbers that one can read. */
  export function marks(most: number): number[] {
    if (most <= 0) return [0];
    const rough = most / 3;
    const ten = 10 ** Math.floor(Math.log10(rough));
    const step = Math.max(1, [1, 2, 5, 10].map((n) => n * ten).find((n) => n >= rough) ?? rough);
    return Array.from({ length: Math.ceil(most / step) + 1 }, (_, i) => i * step);
  }
</script>

<script lang="ts">
  interface Props {
    bars: Bar[];
    label: string;
    height?: number;
    write?: (value: number) => string;
  }
  const { bars, label, height = 190, write = String }: Props = $props();
  const lines = $derived(marks(Math.max(0, ...bars.map(({ value }) => value))));
  const top = $derived(lines.at(-1) || 1);
  const best = $derived(bars.reduce((best, bar, i) => (bar.value > (bars[best]?.value ?? 0) ? i : best), 0));
  let over = $state<number | null>(null);
</script>

<figure aria-label={label}>
  <div class="plot" aria-hidden="true">
    {#each lines as line (line)}
      <i class="line" style:bottom="{(line / top) * 100}%"><span class="num">{write(line)}</span></i>
    {/each}
  </div>
  <ol style:min-height="{height}px" onpointerleave={() => (over = null)}>
    {#each bars as bar, i (i)}
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <li
        class={{ now: bar.now, pale: bar.pale, dim: over !== null && over !== i }}
        tabindex="0"
        aria-label="{bar.name ?? bar.label}: {bar.says}{bar.more ? `, ${bar.more}` : ''}"
        onpointerenter={() => (over = i)}
        onfocus={() => (over = i)}
        onblur={() => (over = null)}
      >
        <b style:height="{(bar.value / top) * 100}%">
          {#if i === best && bar.value > 0 && over === null}<span class="num">{write(bar.value)}</span>{/if}
        </b>
        {#if over === i}
          <p class={['tip', { left: i > bars.length * 0.6 }]} style:bottom="{(bar.value / top) * 100}%">
            <b>{bar.says}</b>{#if bar.more}<span>{bar.more}</span>{/if}<span>{bar.name ?? bar.label}</span>
          </p>
        {/if}
        <small class="num">{bar.label}</small>
      </li>
    {/each}
  </ol>
</figure>

<style>
  figure {
    --bar: #3f6b82;
    position: relative;
    display: flex;
    flex: 1;
    padding: 30px 0 26px 38px;
  }
  .plot {
    position: absolute;
    inset: 30px 0 26px;
  }
  .line {
    position: absolute;
    right: 0;
    left: 38px;
    border-top: 1px solid var(--line);
  }
  .line span {
    position: absolute;
    top: -10px;
    right: calc(100% + 8px);
    color: var(--soft);
    font-size: 13.5px;
    font-style: normal;
  }
  ol {
    position: relative;
    display: flex;
    flex: 1;
    gap: 2px;
  }
  li {
    position: relative;
    display: flex;
    flex: 1;
    align-items: flex-end;
    justify-content: center;
    outline-offset: -2px;
  }
  li > b {
    position: relative;
    width: min(100%, 46px);
    min-height: 0;
    border-radius: 4px 4px 0 0;
    background: var(--bar);
    transition: opacity 0.12s;
  }
  .pale > b {
    background: #b5c8d3;
  }
  .now > b {
    background: var(--go);
  }
  .dim > b {
    opacity: 0.45;
  }
  li > b span {
    position: absolute;
    bottom: calc(100% + 2px);
    left: 50%;
    font-size: 15px;
    font-weight: 600;
    translate: -50%;
  }
  small {
    position: absolute;
    top: calc(100% + 5px);
    color: var(--soft);
    font-size: 13.5px;
  }
  .tip {
    position: absolute;
    z-index: 3;
    left: 50%;
    margin-bottom: 8px;
    padding: 8px 12px;
    border-radius: 9px;
    background: var(--ink);
    color: var(--paper);
    font-size: 14px;
    pointer-events: none;
    white-space: nowrap;
  }
  .tip.left {
    right: 50%;
    left: auto;
  }
  .tip b,
  .tip span {
    display: block;
  }
  .tip b {
    font-size: 15.5px;
    font-weight: 600;
  }
  .tip span {
    opacity: 0.8;
  }
  :global([data-app='rider']) figure {
    --bar: #7fa9bf;
  }
</style>
