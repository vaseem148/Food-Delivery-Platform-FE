<script lang="ts">
  import type { Sum } from '../lib/types.ts';
  import { dirhams, plural } from '../lib/words.ts';
  import { csv } from '../restaurant/sums.ts';
  import Icon from '../ui/Icon.svelte';
  import Bars from '../web/Bars.svelte';
  import { dayName, dayOf, weekday } from '../web/days.ts';
  import Splash from '../web/Splash.svelte';
  import type { Where } from '../web/where.svelte.ts';
  import { office as app } from './state.svelte.ts';
  import { byShop, inTime, total } from './sums.ts';

  const { where }: { where: Where } = $props();
  let books = $state.raw<{ now: number; first: number; sums: Sum[] } | null>(null);
  $effect(() => {
    const look = async () => {
      const said = await app.account!.call<NonNullable<typeof books>>('books');
      if (typeof said !== 'string') books = said;
    };
    void look();
    const beat = setInterval(look, 30_000);
    return () => clearInterval(beat);
  });

  let wide = $state(1100);
  let days = $state(7);
  const today = $derived(books ? dayOf(books.now) : 0);
  /** So many days there are at all. */
  const old = $derived(books ? today - books.first + 1 : 1);
  const spans = $derived(
    [
      { days: 1, name: 'Today' },
      { days: 7, name: '7 days' },
      { days: 14, name: '14 days' },
    ].filter((_, i, all) => !i || old > all[i - 1].days),
  );
  const some = $derived((books?.sums ?? []).filter(({ day }) => day > today - days));
  const all = $derived(total(some));
  const rows = $derived(byShop(some));
  const nameOf = (shop: number) => app.menu[shop]?.name ?? '';

  const bars = $derived.by(() => {
    if (!books) return [];
    const count = Math.min(old, wide < 620 && days < 14 ? 7 : 14);
    return Array.from({ length: count }, (_, i) => today - count + 1 + i).map((day) => {
      const sum = total(books!.sums.filter((one) => one.day === day));
      return {
        label: weekday(day).slice(0, wide < 620 ? 2 : 3),
        name: dayName(day, today),
        value: Math.round(sum.ours / 100),
        says: `AED ${dirhams(sum.ours)} for us`,
        more: plural(sum.orders, 'order'),
        now: day === today,
        pale: days > 1 && day <= today - days,
      };
    });
  });

  const download = () => {
    const head = ['Restaurant', 'ID', 'Orders', 'Called off', 'Late', 'Food', 'For the restaurant', 'For Luqma'];
    const text = csv([
      head,
      ...rows.map(({ shop, orders, off, late, food, earned, ours }) => [
        nameOf(shop), app.menu[shop]?.id ?? '', orders, off, late, food / 100, earned / 100, ours / 100,
      ]), // prettier-ignore
    ]);
    // Without these three bytes a spreadsheet takes the letters for older ones.
    const url = URL.createObjectURL(new Blob(['\ufeff', text], { type: 'text/csv' }));
    Object.assign(document.createElement('a'), { href: url, download: `luqma-${days}-days-until-${today}.csv` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
</script>

{#if !books}<Splash />
{:else}
  <main class="scroll" bind:clientWidth={wide}>
    <div class="page">
      <div class="spans" role="radiogroup" aria-label="Which days">
        {#each spans as one (one.days)}
          <button role="radio" aria-checked={days === one.days} onclick={() => (days = one.days)}>{one.name}</button>
        {/each}
      </div>
      <h1>
        {days === 1 ? 'Today Luqma has kept' : `In ${days} days Luqma has kept`} <span>AED {dirhams(all.ours)}</span>
      </h1>
      <p class="line">
        {plural(all.orders, 'order')} brought AED {dirhams(all.food)} for food. The restaurants get AED {dirhams(all.earned)} of it,
        and the riders are paid already.
        {#if inTime(all) !== null}{inTime(all)} percent came when they were promised.{/if}
      </p>
      <section aria-labelledby="days">
        <h2 id="days">Day by day, in dirhams</h2>
        <div class="bars">
          <Bars {bars} label="What Luqma has kept, day by day" height={200} write={(n) => n.toLocaleString('en')} />
        </div>
      </section>
      <section aria-labelledby="each">
        <div class="head">
          <h2 id="each">Every restaurant</h2>
          <button class="plain" onclick={download}>Save as a spreadsheet</button>
        </div>
        <table>
          <thead>
            <tr>
              <th scope="col">Restaurant</th>
              <th scope="col">Orders</th>
              <th scope="col">In time</th>
              <th scope="col" class="more">Called off</th>
              <th scope="col" class="more">Food</th>
              <th scope="col" class="them">For them</th>
              <th scope="col">For us</th>
            </tr>
          </thead>
          <tbody>
            {#each rows as row (row.shop)}
              {const good = $derived(inTime(row))}
              <tr>
                <th scope="row">
                  <a href={where.to('restaurants', app.menu[row.shop]?.id ?? '')} onclick={where.follow}>{nameOf(row.shop)}</a>
                </th>
                <td class="num">{row.orders}</td>
                <td class={['num', { bad: good !== null && good < 70 }]}>{good === null ? '–' : `${good} %`}</td>
                <td class="num more">{row.off || '–'}</td>
                <td class="num more">{dirhams(row.food)}</td>
                <td class="num them">{dirhams(row.earned)}</td>
                <td class="num ours">{dirhams(row.ours)}</td>
              </tr>
            {:else}
              <tr><td colspan="7" class="none">Nothing has been handed over yet. <Icon name="clock" size={18} /></td></tr>
            {/each}
          </tbody>
        </table>
      </section>
    </div>
  </main>
{/if}

<style>
  main {
    min-height: 0;
    container-type: inline-size;
  }
  .page {
    max-width: 1180px;
    padding: 24px 30px 60px;
  }
  .spans {
    display: flex;
    gap: 2px;
    width: fit-content;
    margin-left: -3px;
    padding: 3px;
    border-radius: 12px;
    background: #e6eef2;
  }
  .spans button {
    height: 38px;
    padding: 0 15px;
    border-radius: 9px;
    font-weight: 600;
  }
  .spans [aria-checked='true'] {
    background: var(--ink);
    color: #fff;
  }
  h1 {
    max-width: 18ch;
    padding-top: 24px;
    font-size: clamp(34px, 6cqw, 62px);
    letter-spacing: -0.045em;
    line-height: 1;
  }
  h1 span {
    white-space: nowrap;
  }
  .line {
    max-width: 72ch;
    padding: 14px 0 30px;
    color: var(--soft);
    font-size: 17.5px;
  }
  h2 {
    font-size: 21px;
  }
  .bars {
    display: flex;
    padding-bottom: 34px;
  }
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 16px;
    padding-bottom: 8px;
  }
  table {
    width: 100%;
    border-collapse: collapse;
  }
  th,
  td {
    height: 47px;
    padding: 0 0 0 18px;
    border-top: 1px solid var(--line);
    text-align: right;
    white-space: nowrap;
  }
  thead th {
    height: 36px;
    border: 0;
    color: var(--soft);
    font-size: 14.5px;
    font-weight: 400;
  }
  th:first-child {
    padding-left: 0;
    text-align: left;
  }
  tbody th {
    font: 600 17.5px/1.2 var(--show);
  }
  a {
    display: block;
    padding: 13px 0;
    color: inherit;
    text-decoration: none;
  }
  a:hover {
    text-decoration: underline;
    text-underline-offset: 4px;
  }
  td.num {
    font-size: 17px;
  }
  .ours {
    font-weight: 600;
  }
  .bad {
    color: var(--go-deep);
    font-weight: 600;
  }
  .none {
    color: var(--soft);
    text-align: left;
  }
  .none :global(svg) {
    display: inline;
    vertical-align: -4px;
  }
  /* A phone shows what matters most. Everything is in the spreadsheet. */
  @container (max-width: 700px) {
    .more {
      display: none;
    }
  }
  @container (max-width: 460px) {
    .them {
      display: none;
    }
    th,
    td {
      padding-left: 12px;
    }
    th {
      white-space: normal;
    }
  }
  @media (max-width: 759px) {
    .page {
      padding: 16px 16px 40px;
    }
  }
</style>
