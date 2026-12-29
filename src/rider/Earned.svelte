<script lang="ts">
  import { riding as app } from '../ride/state.svelte.ts';
  import { aed, clock, metres, money, plural } from '../lib/words.ts';
  import Bars from '../web/Bars.svelte';
  import { byDay, dayName, dayOf, weekday } from '../web/days.ts';
  import Splash from '../web/Splash.svelte';

  const books = $derived((app.books ?? []).toSorted((a, b) => b.done - a.done));
  const today = $derived(dayOf(app.now));
  const days = $derived(byDay(books, ({ done }) => done));
  const sum = (rides: typeof books) => rides.reduce((all, { pay, tip }) => all + pay + tip, 0);
  /** The week until today, with the days on which nobody rode. */
  const week = $derived(
    Array.from({ length: 7 }, (_, i) => {
      const day = today - 6 + i;
      const rides = books.filter(({ done }) => dayOf(done) === day);
      return {
        label: day === today ? 'Today' : weekday(day).slice(0, 3),
        value: sum(rides) / 100,
        says: aed(sum(rides)),
        more: plural(rides.length, 'ride'),
        now: day === today,
      };
    }),
  );
  const now = $derived(books.filter(({ done }) => dayOf(done) === today));
</script>

{#if !app.books}<Splash />
{:else}
  <h1>{aed(sum(now))} <span>today</span></h1>
  <p class="line">
    {#if now.length}
      {plural(now.length, 'ride')}, {metres(now.reduce((all, one) => all + one.metres, 0))} with food,
      {money(now.reduce((all, { tip }) => all + tip, 0))} of it from tips.
    {:else}No ride has ended today yet.{/if}
  </p>
  <section>
    <h2>The last seven days</h2>
    <Bars
      label="Earned on each of the last seven days, in dirhams"
      bars={week}
      height={150}
      write={(v) => String(Math.round(v))}
    />
  </section>
  {#each days as { day, rows } (day)}
    <h2 class="day">{dayName(day, today)}<span class="num">{aed(sum(rows))}</span></h2>
    <ul>
      {#each rows as ride (ride.id)}
        <li>
          <b class="num">{clock(ride.done)}</b>
          <p>
            {app.menu[ride.shop].name} to {app.plan?.doors[ride.door].name}<small>
              {ride.floor ? `Floor ${ride.floor}, ` : ''}{metres(ride.metres)}{ride.picked === null
                ? ''
                : `, ${plural(Math.max(1, Math.round((ride.done - ride.picked) / 60_000)), 'minute')} with the bag`}
            </small>
          </p>
          <p class="num pay">
            {money(ride.pay + ride.tip)}{#if ride.tip}<small>tip {money(ride.tip)}</small>{/if}
          </p>
        </li>
      {/each}
    </ul>
  {:else}
    <p class="none">Go on duty, and your first ride is not far away.</p>
  {/each}
{/if}

<style>
  h1 {
    font-size: clamp(44px, 11vw, 72px);
    letter-spacing: -0.05em;
    line-height: 0.95;
  }
  h1 span {
    color: var(--soft);
  }
  .line {
    padding: 12px 0 24px;
    color: var(--soft);
    font-size: 17.5px;
  }
  section {
    padding: 16px 18px 12px;
    border-radius: 16px;
    background: var(--paper);
  }
  h2 {
    font-size: 19px;
  }
  .day {
    display: flex;
    justify-content: space-between;
    padding: 28px 0 8px;
    border-bottom: 1px solid var(--line);
  }
  li {
    display: grid;
    grid-template-columns: 58px minmax(0, 1fr) auto;
    gap: 12px;
    padding: 11px 0;
    border-bottom: 1px solid var(--line);
    font-size: 17px;
    line-height: 1.3;
  }
  li b {
    color: var(--soft);
    font-weight: 500;
  }
  small {
    display: block;
    color: var(--soft);
    font: 15px var(--text);
  }
  .pay {
    font-weight: 600;
    text-align: right;
  }
  .none {
    padding: 24px 0;
    color: var(--soft);
    font-size: 17px;
  }
</style>
