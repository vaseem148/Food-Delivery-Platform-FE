<script lang="ts" module>
  import { apart, type Name } from './apart.ts';

  /** A name on a stick, at a place of the picture. */
  export interface Spot extends Omit<Name, 'up'> {
    text: string;
    more: string;
    hot?: boolean;
    up?: number;
  }
  /** Several of them, so that all can be read. */
  export const readable = (spots: Spot[]): Spot[] =>
    apart(
      spots.map((spot) => ({ ...spot, up: 16 })),
      ({ text, more }) => [Math.max(text.length * 8.8, more.length * 7.2) + 24, more ? 50 : 34],
    );
</script>

<script lang="ts">
  const { text, more, x, y, hot = false, left = false, up = 16 }: Spot = $props();
</script>

<p class={['tag', { hot, left }]} style:transform="translate({x}px, {y}px)" style:--up="{up}px">
  <span>
    <b>{text}</b>{#if more}<small class="num">{more}</small>{/if}
  </span>
</p>

<style>
  p {
    position: absolute;
    top: 0;
    left: 0;
    pointer-events: none;
  }
  p::before {
    position: absolute;
    bottom: 0;
    left: 0;
    width: 2px;
    height: calc(var(--up) + 2px);
    background: #fff;
    content: '';
  }
  span {
    position: absolute;
    bottom: var(--up);
    left: 0;
    padding: 5px 10px 6px;
    border-radius: 9px 9px 9px 0;
    background: #fff;
    box-shadow: 0 4px 16px #0b1b2633;
    color: var(--ink);
    line-height: 1.15;
    white-space: nowrap;
  }
  b {
    display: block;
    font: 600 15px var(--show);
  }
  small {
    color: var(--soft);
    font-size: 13.5px;
  }
  .left span {
    right: -2px;
    left: auto;
    border-radius: 9px 9px 0;
  }
  .hot::before,
  .hot span {
    background: #ff5a1f;
  }
  .hot small {
    color: var(--ink);
  }
</style>
