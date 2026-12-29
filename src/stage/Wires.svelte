<script lang="ts">
  import { fly } from 'svelte/transition';
  import { factName, type Fact, type Wire } from '../lib/types.ts';
  import { clock } from '../lib/words.ts';
  import { people, staging as stage } from './state.svelte.ts';

  const { rows = 5 }: { rows?: number } = $props();
  const wires = $derived(
    (stage.link?.wires ?? [])
      .filter((wire) => wire.order === stage.mine?.id)
      .slice(-rows)
      .reverse(),
  );
  const say = (fact: Fact): string => {
    if (typeof fact === 'object') {
      if ('accepted' in fact) return `Kitchen says yes, ${fact.accepted.minutes} min`;
      if ('late' in fact) return `Kitchen needs ${fact.late.minutes} min more`;
    }
    const names: Record<string, string> = {
      placed: 'Ordered', missing: 'A dish is sold out', swapped: 'Another dish instead', dropped: 'Without that dish', passed: 'Rider says no', rider: 'Rider takes it',
      rider_there: 'Rider at the counter', ready: 'Food is ready', picked: 'Rider has the bag', tower: 'Rider in the tower', door: 'Rider at the door', done: 'Handed over', off: 'Order closed',
    }; // prettier-ignore
    return names[factName(fact)];
  };
  const told = (wire: Wire, who: string) => {
    if (wire.from === who) return 'did it';
    const ms = wire.shown.find(([role]) => role === who)?.[1];
    if (ms === undefined) return '–';
    return ms < 1000 ? `${Math.max(1, Math.round(ms))} ms` : `${(ms / 1000).toFixed(1)} s`;
  };
</script>

<table>
  <caption>Who was told what, and how fast it was on their screen</caption>
  <thead>
    <tr>
      <th scope="col" class="time">Time</th><th scope="col">Order {stage.mine?.id ?? ''}</th>{#each people as one (one.who)}<th
          scope="col"
        >
          {one.name}
        </th>{/each}
    </tr>
  </thead>
  <tbody>
    {#each wires as wire (wire.n)}
      <tr in:fly={{ y: -10, duration: 200 }}>
        <td class="num time">{clock(wire.at)}</td>
        <th scope="row">{say(wire.fact)}</th>
        {#each people as one (one.who)}
          {const text = $derived(told(wire, one.who))}
          <td class={['num', { did: text === 'did it', not: text === '–' }]}>{text}</td>
        {/each}
      </tr>
    {:else}
      <tr><td colspan="5" class="none">The first order is about to be made.</td></tr>
    {/each}
  </tbody>
</table>

<style>
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 14px;
  }
  caption {
    padding-bottom: 7px;
    font: 600 15.5px/1.25 var(--show);
    text-align: left;
  }
  th,
  td {
    padding: 4px 6px 4px 0;
    font-weight: 400;
    text-align: left;
    white-space: nowrap;
  }
  thead th {
    color: var(--soft);
    font-size: 13px;
  }
  tbody th {
    width: 99%;
    font-weight: 600;
  }
  tbody tr {
    border-top: 1px solid #0b1b261c;
  }
  .did {
    color: var(--go-deep);
    font-weight: 600;
  }
  .not {
    color: var(--faint);
  }
  th:nth-child(n + 3),
  td:nth-child(n + 3) {
    padding-right: 0;
    padding-left: 8px;
    text-align: right;
  }
  /* On a phone, how fast it was matters more than when. */
  @container (max-width: 420px) {
    .time {
      display: none;
    }
    tbody th {
      white-space: normal;
    }
    th:nth-child(n + 3),
    td:nth-child(n + 3) {
      padding-left: 7px;
    }
  }
  .none {
    padding: 10px 0;
    color: var(--soft);
    text-align: left !important;
  }
</style>
