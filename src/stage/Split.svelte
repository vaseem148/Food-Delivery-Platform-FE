<script lang="ts">
  import type { Account, Move } from '../lib/types.ts';
  import { aed, money } from '../lib/words.ts';
  import { staging as stage } from './state.svelte.ts';

  const { moves }: { moves: Move[] } = $props();
  const same = (a: Account, b: Account) => JSON.stringify(a) === JSON.stringify(b);
  const parts = $derived.by(() => {
    const paid = moves.filter((move) => move.from === 'customer').reduce((sum, move) => sum + move.fils, 0);
    const shop = moves.find((move) => move.what === 'food')!.to;
    const rider = moves.find((move) => move.what === 'ride')!.to;
    const has = (account: Account) =>
      moves.reduce((sum, move) => sum + (same(move.to, account) ? move.fils : 0) - (same(move.from, account) ? move.fils : 0), 0);
    const name = typeof shop === 'object' && 'shop' in shop ? stage.menu[shop.shop].name : '';
    return {
      paid,
      list: [
        { name, fils: has(shop), color: '#0b1b26' },
        { name: `${stage.mine?.rider ?? 'Rider'}, the rider`, fils: has(rider), color: '#ff5a1f' },
        { name: 'Luqma', fils: has('luqma'), color: '#8fa5b2' },
      ],
    };
  });
</script>

<div class="split">
  <h2>Where the {aed(parts.paid)} went</h2>
  <div class="bar" aria-hidden="true">
    {#each parts.list as part (part.name)}<i style:flex-grow={Math.max(part.fils, 1)} style:background={part.color}></i>{/each}
  </div>
  <dl>
    {#each parts.list as part (part.name)}
      <div>
        <dt><i style:background={part.color}></i>{part.name}</dt>
        <dd class="num">{money(part.fils)}</dd>
      </div>
    {/each}
  </dl>
</div>

<style>
  h2 {
    font-size: 15.5px;
  }
  .bar {
    display: flex;
    gap: 2px;
    height: 14px;
    margin: 9px 0 8px;
  }
  .bar i {
    flex-basis: 0;
    border-radius: 3px;
  }
  dl {
    display: flex;
    justify-content: space-between;
    gap: 14px;
    font-size: 14px;
  }
  dt {
    display: flex;
    align-items: center;
    gap: 6px;
    color: var(--soft);
  }
  dt i {
    width: 9px;
    height: 9px;
    border-radius: 2.5px;
  }
  dd {
    padding-left: 15px;
    font-size: 16px;
    font-weight: 600;
  }
</style>
