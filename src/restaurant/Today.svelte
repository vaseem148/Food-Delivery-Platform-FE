<script lang="ts">
  import { cooking as app } from '../kitchen/state.svelte.ts';
  import { photo } from '../lib/menu.ts';
  import { aed, plural } from '../lib/words.ts';
  import Bars from '../web/Bars.svelte';
  import { dayName, dayOf } from '../web/days.ts';
  import Splash from '../web/Splash.svelte';
  import type { Where } from '../web/where.svelte.ts';
  import Kept from './Kept.svelte';
  import { sums } from './sums.ts';

  const { where }: { where: Where } = $props();
  const today = $derived(dayOf(app.now));
  const days = $derived([...new Set((app.books ?? []).map(({ placed }) => dayOf(placed)))].sort((a, b) => b - a).slice(0, 7));
  let asked = $state<number | null>(null);
  const day = $derived(asked !== null && days.includes(asked) ? asked : (days[0] ?? today));
  const it = $derived(sums(app.books ?? [], day, app.shop!));
  const hour = $derived(day === today ? Math.floor((app.now % 86_400_000) / 3_600_000) : -1);
  const best = $derived(Math.max(1, ...it.dishes.map(({ n }) => n)));
  const whole = (fils: number) => aed(Math.round(fils / 100) * 100);
</script>

{#if !app.books}<Splash />
{:else}
  <main class="scroll">
    <div class="page">
      <div class="days" role="radiogroup" aria-label="Day">
        {#each days as one (one)}
          <button role="radio" aria-checked={one === day} onclick={() => (asked = one)}>{dayName(one, today)}</button>
        {/each}
      </div>

      <h1>
        {#if it.sold.length}{plural(it.sold.length, 'order')} brought you <span>{whole(it.taken)}</span>{:else}No order has gone
          out yet{/if}
      </h1>
      <p class="line">
        {#if it.kept.length}{it.inTime} of {plural(it.kept.length, 'bag')} were packed when you had said.{/if}
        {#if it.stars !== null}{plural(it.rated, 'customer')} gave {it.stars.toFixed(1)} stars.{/if}
        {#if it.off}{it.off === 1 ? 'One order was' : `${it.off} orders were`} called off.{/if}
        {#if it.sold.length}Our share of {app.view!.share} percent is taken off already.{/if}
      </p>

      <div class="two">
        <section>
          <h2>When they ordered</h2>
          <Bars
            label="Orders by the hour"
            bars={it.hours.map(({ hour: h, n, food }) => ({
              label: String(h),
              value: n,
              says: plural(n, 'order'),
              more: n ? `${whole(food)} of food` : undefined,
              now: h === hour,
            }))}
          />
        </section>
        <section>
          <h2>What they ate</h2>
          <ol class="dishes">
            {#each it.dishes as { dish, i, n, fils } (i)}
              <li>
                <img src={photo(dish, true)} alt="" width="48" height="38" />
                <span>{dish.name}</span>
                <b class="num">{n}</b>
                <small class="num">{whole(fils)}</small>
                <i style:width="{(n / best) * 100}%"></i>
              </li>
            {/each}
          </ol>
        </section>
      </div>
      <section>
        <h2>What you said, and when the bag was ready</h2>
        <p class="about">
          One mark is one order. In the band it was on time, give or take two minutes; what is orange was later, and a rider stood
          at your counter. Click it to see the order.
        </p>
        <Kept kept={it.kept} hours={it.hours.map(({ hour }) => hour)} open={(order) => where.go('history', order)} />
      </section>
    </div>
  </main>
{/if}

<style>
  main {
    flex: 1;
    min-height: 0;
    background: #f6fafb;
    container-type: inline-size;
  }
  .page {
    max-width: 1180px;
    margin: 0 auto;
    padding: 24px 26px 60px;
  }
  .days {
    display: flex;
    flex-wrap: wrap;
    gap: 2px;
    width: fit-content;
    margin-left: -3px;
    padding: 3px;
    border-radius: 12px;
    background: #e6eef2;
  }
  .days button {
    height: 38px;
    padding: 0 14px;
    border-radius: 9px;
    font-weight: 600;
  }
  .days [aria-checked='true'] {
    background: var(--ink);
    color: #fff;
  }
  h1 {
    max-width: 22ch;
    padding-top: 26px;
    font-size: clamp(34px, 6cqw, 62px);
    letter-spacing: -0.045em;
    line-height: 1;
  }
  h1 span {
    white-space: nowrap;
  }
  .line {
    max-width: 74ch;
    padding: 14px 0 26px;
    color: var(--soft);
    font-size: 17.5px;
  }
  .two {
    display: grid;
    grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
    gap: 14px;
    margin-bottom: 14px;
  }
  .two section {
    display: flex;
    flex-direction: column;
  }
  section {
    padding: 18px 20px 16px;
    border-radius: 16px;
    background: #fff;
  }
  h2 {
    font-size: 19px;
  }
  .about {
    max-width: 78ch;
    padding: 4px 0 16px;
    color: var(--soft);
  }
  .dishes {
    padding-top: 10px;
  }
  .dishes li {
    position: relative;
    display: grid;
    grid-template-columns: 48px minmax(0, 1fr) auto 84px;
    align-items: center;
    gap: 12px;
    padding: 6px 0 11px;
  }
  .dishes img {
    height: 38px;
    border-radius: 6px;
    background: var(--ice);
    object-fit: cover;
  }
  .dishes span {
    overflow: hidden;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .dishes b {
    font-size: 19px;
    font-weight: 600;
  }
  .dishes small {
    color: var(--soft);
    font-size: 14.5px;
    text-align: right;
  }
  .dishes i {
    position: absolute;
    bottom: 3px;
    left: 60px;
    max-width: calc(100% - 60px);
    height: 4px;
    border-radius: 0 2px 2px 0;
    background: #3f6b82;
  }
  @container (max-width: 860px) {
    .two {
      grid-template-columns: minmax(0, 1fr);
    }
    .page {
      padding: 14px 12px 40px;
    }
    section {
      padding: 16px 14px 12px;
    }
  }
</style>
