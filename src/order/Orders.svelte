<script lang="ts">
  import Nothing from '../eat/Nothing.svelte';
  import OrderSheet from '../eat/OrderSheet.svelte';
  import { eating as app } from '../eat/state.svelte.ts';
  import { photo } from '../lib/menu.ts';
  import { aed, clock } from '../lib/words.ts';
  import { byDay, dayName, dayOf } from '../web/days.ts';
  import { plain } from '../web/where.svelte.ts';

  const today = $derived(dayOf(app.link?.now ?? 0));
  const days = $derived(byDay(app.orders, ({ placed }) => placed));
  const shown = $derived(app.watched);
  const go = (event: MouseEvent, order: number) => {
    if (!plain(event)) return;
    event.preventDefault();
    app.go('track', { order });
  };
</script>

{#if shown}
  {const kitchen = $derived(app.menu[shown.shop])}
  <div class="orders">
    <nav class="scroll" aria-label="Your orders">
      <h1>Your orders</h1>
      {#each days as { day, rows } (day)}
        <h2>{dayName(day, today)}</h2>
        <ul>
          {#each rows as order (order.id)}
            {const shop = $derived(app.menu[order.shop])}
            <li>
              <a
                href={app.path({ page: 'track', shop: 0, dish: null, order: order.id })}
                aria-current={order.id === shown.id ? 'true' : undefined}
                onclick={(event) => go(event, order.id)}
              >
                <img src={photo(shop.dishes[order.lines[0].dish], true)} alt="" width="56" height="56" loading="lazy" />
                <span>
                  <b>{shop.name}</b>
                  <small>{order.lines.map(({ n, dish }) => `${n > 1 ? `${n} ` : ''}${shop.dishes[dish].name}`).join(', ')}</small>
                </span>
                <span class="num">
                  {order.off ? 'Closed' : aed(order.total)}
                  <small>{clock(order.done ?? order.placed)}</small>
                </span>
              </a>
            </li>
          {/each}
        </ul>
      {/each}
    </nav>
    <main class="scroll">
      {#key shown.id}<div class="sheet"><OrderSheet order={shown} /></div>{/key}
      <ul class="plates" aria-hidden="true">
        {#each shown.lines.filter(({ plate }) => plate !== 'gone') as line, i (i)}
          <li>
            <img src={photo(kitchen.dishes[line.dish])} alt="" />
            <b>{line.n > 1 ? `${line.n} × ` : ''}{kitchen.dishes[line.dish].name}</b>
          </li>
        {/each}
      </ul>
    </main>
  </div>
{:else}
  <main class="none">
    <h1 class="hide">Your orders</h1>
    <Nothing />
  </main>
{/if}

<style>
  .orders {
    display: grid;
    grid-template-columns: clamp(340px, 31vw, 440px) minmax(0, 1fr);
    min-height: 0;
  }
  nav {
    padding: 26px 0 40px;
    border-right: 1px solid var(--line);
  }
  nav h1 {
    padding: 0 28px 4px;
    font-size: 32px;
    letter-spacing: -0.03em;
  }
  nav h2 {
    position: sticky;
    z-index: 1;
    top: -26px;
    padding: 16px 28px 6px;
    background: var(--paper);
    color: var(--soft);
    font: 600 15px var(--text);
    letter-spacing: 0;
  }
  a {
    display: grid;
    grid-template-columns: 56px minmax(0, 1fr) auto;
    align-items: center;
    gap: 13px;
    padding: 9px 28px;
    color: inherit;
    text-decoration: none;
  }
  a:hover {
    background: #f6fafb;
  }
  a[aria-current] {
    background: var(--ice);
    box-shadow: inset 4px 0 0 var(--go);
  }
  nav img {
    height: 56px;
    border-radius: 8px;
    background: var(--ice);
    object-fit: cover;
  }
  nav b,
  small {
    display: block;
  }
  nav b {
    font-weight: 600;
  }
  small {
    overflow: hidden;
    color: var(--soft);
    font: 14px/1.3 var(--text);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  nav .num {
    font-weight: 600;
    text-align: right;
  }
  main {
    display: grid;
    grid-template-columns: minmax(0, 420px) minmax(0, 1fr);
    align-content: start;
    gap: 44px;
    padding: 30px 44px 50px;
  }
  .plates {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 230px), 1fr));
    align-content: start;
    gap: 18px 12px;
  }
  .plates img {
    width: 100%;
    aspect-ratio: 4 / 3;
    border-radius: 12px;
    background: var(--ice);
    object-fit: cover;
  }
  .plates b {
    display: block;
    padding-top: 8px;
    font-weight: 600;
  }
  .none {
    display: block;
    padding: 24px 20px;
  }
  @media (max-width: 1180px) {
    main {
      grid-template-columns: minmax(0, 460px);
    }
    .plates {
      display: none;
    }
  }
</style>
