<script lang="ts">
  // Everything there is to say about one order: when it comes, what has to be decided, what it costs and what happened.
  import { photo } from '../lib/menu.ts';
  import { missing, type MyOrder } from '../lib/types.ts';
  import { aed, clock, money, rest, span } from '../lib/words.ts';
  import { dayName, dayOf } from '../web/days.ts';
  import Climb from '../ui/Climb.svelte';
  import Icon from '../ui/Icon.svelte';
  import { again, eating as app } from './state.svelte.ts';
  import { sentence, told } from './say.ts';

  const { order }: { order: MyOrder } = $props();
  const shop = $derived(app.menu[order.shop]);
  const track = $derived(app.trackOf(order));
  const say = $derived(sentence(order, shop.name, track));
  const over = $derived(order.stage === 'done' || order.stage === 'off');
  const asked = $derived(over ? -1 : order.lines.findIndex((line) => missing(line.plate)));
  const floors = $derived(app.plan?.doors[order.door]?.floors ?? 1);
  /** Stars are given while one still tastes it. */
  const fresh = $derived(app.view?.orders.some(({ id }) => id === order.id));

  let now = $state(0);
  let wrong = $state('');
  $effect(() => {
    const beat = setInterval(() => (now = app.link?.now ?? 0), 250);
    return () => clearInterval(beat);
  });
  const street = $derived.by(() => {
    if (['climbing', 'door', 'done'].includes(order.stage)) return 1;
    return order.stage === 'riding' && track?.to_door ? track.seen.done / Math.max(track.long, 1) : 0;
  });
  const up = $derived.by(() => {
    if (order.stage === 'door' || order.stage === 'done') return 1;
    return order.stage === 'climbing' && track?.floor ? Math.min(1, track.floor / order.floor) : 0;
  });

  const act = async (what: string, args: Record<string, unknown>) => {
    const answer = await app.link!.ask(what, { order: order.id, ...args });
    wrong = answer.ok ? '' : (answer.text ?? '');
  };
  const oncemore = () => {
    app.basket = { ...app.basket, ...again(order) };
    app.keepBasket();
    app.go('basket');
  };
  const digits = $derived(String(order.code).padStart(4, '0').split(''));
  const day = $derived(now && dayOf(now) !== dayOf(order.placed) ? dayName(dayOf(order.placed), dayOf(now)) : '');
</script>

<header aria-live="polite">
  {#if order.stage === 'done'}
    <p class="num big">{clock(order.done!)}</p>
    <p class="arrives">
      {day}{day && order.promise ? ', ' : ''}{#if order.promise}you were told {span(order.promise)}{/if}
    </p>
  {:else if order.eta && order.stage !== 'off'}
    <p class="num big">{span(order.eta)}</p>
    <p class="arrives">at your door</p>
  {/if}
  <h1>{say.title}</h1>
  {#if say.more}<p class="more">{say.more}</p>{/if}
</header>

{#if asked >= 0}
  {const line = $derived(order.lines[asked])}
  {const gone = $derived(missing(line.plate)!)}
  {const other = $derived(gone.instead === null ? null : shop.dishes[gone.instead])}
  <div class="ask">
    <h2>{shop.dishes[line.dish].name} is sold out</h2>
    <p>{other ? `${shop.name} would cook this instead. It does not cost more.` : 'There is nothing like it on the menu.'}</p>
    {#if other}
      <div class="other">
        <img src={photo(other, true)} alt="" width="72" height="60" /><span>
          <b>{other.name}</b><small>{other.about}</small>
        </span>
      </div>
      <button class="go" data-a="swap" onclick={() => act('choose', { line: asked, swap: true })}>Take it instead</button>
    {/if}
    <button class="plain" data-a="drop" onclick={() => act('choose', { line: asked, swap: false })}>
      Leave it out <small>{rest((gone.until - now) / app.haste)}</small>
    </button>
  </div>
{/if}

{#if order.stage === 'door'}
  <p class="code num" aria-label="Your code: {order.code}">
    {#each digits as digit, i (i)}<span>{digit}</span>{/each}
  </p>
{:else if order.stage !== 'off'}
  <div class="climb">
    <Climb {street} {up} floor={order.floor} {floors} guess={track?.seen.guess} still={order.stage === 'done'} />
    <p><span>{shop.name}</span><span>Floor {order.floor}</span></p>
  </div>
{/if}

{#if order.stage === 'done'}
  {#if fresh || order.stars}<div class="rate">
      <h2>{order.stars ? 'Thank you.' : `How was ${shop.name}?`}</h2>
      <div role="radiogroup" aria-label="Stars">
        {#each [1, 2, 3, 4, 5] as n (n)}
          <button
            role="radio"
            aria-checked={order.stars === n}
            aria-label="{n} of 5"
            data-a="star:{n}"
            disabled={order.stars !== null}
            class={{ lit: (order.stars ?? 0) >= n }}
            onclick={() => act('rate', { stars: n })}
          >
            <Icon name="star" size={30} fill={(order.stars ?? 0) >= n} />
          </button>
        {/each}
      </div>
    </div>{/if}
  <button class="plain wide" onclick={oncemore}><Icon name="again" size={19} /> The same again</button>
{/if}
{#if order.stage === 'placed'}
  <button class="plain wide" onclick={() => act('cancel', {})}>Take the order back</button>
{/if}
{#if wrong}<p class="wrong" role="alert">{wrong}</p>{/if}

<h2>Order {order.id}</h2>
<ul class="lines">
  {#each order.lines as line, i (i)}
    <li class={{ out: line.plate === 'gone' }}>
      <span>{line.n} × {shop.dishes[line.dish].name}</span><span class="num">{money(line.price * line.n)}</span>
    </li>
  {/each}
  <li class="soft">
    <span>Delivery, service{order.tip ? ', tip' : ''}</span><span class="num">
      {money(order.delivery + order.service + order.tip)}
    </span>
  </li>
  <li class="sum">
    <span>{order.stage === 'done' ? 'Paid' : 'To pay at the door'}</span><span class="num">
      {order.off ? 'nothing' : aed(order.total)}
    </span>
  </li>
</ul>
<h2>What happened</h2>
<ol>
  {#each [...order.log].reverse() as [at, fact], i (i)}
    <li><span class="num">{clock(at)}</span>{told(fact, order, shop)}</li>
  {/each}
</ol>
<p class="source">Map: © OpenStreetMap contributors</p>

<style>
  .big {
    font-size: 36px;
    font-weight: 600;
    letter-spacing: -0.035em;
    line-height: 1;
  }
  .arrives {
    padding: 2px 0 10px;
    color: var(--soft);
    font-size: 14.5px;
  }
  h1 {
    font-size: 20px;
  }
  .more {
    padding-top: 2px;
    color: var(--soft);
  }
  h2 {
    padding: 20px 0 6px;
    font-size: 16.5px;
  }
  .climb {
    padding: 14px 0 0;
  }
  .climb p {
    display: flex;
    justify-content: space-between;
    padding-top: 6px;
    font-size: 14px;
    font-weight: 600;
  }
  .code {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;
    padding: 14px 0 4px;
  }
  .code span {
    padding: 8px 0;
    border-radius: 12px;
    background: var(--ink);
    color: #fff;
    font-size: 44px;
    font-weight: 600;
    line-height: 1.1;
    text-align: center;
  }
  .ask {
    margin-top: 14px;
    padding: 0 14px 14px;
    border: 2px solid var(--go);
    border-radius: 14px;
  }
  .ask h2 {
    padding-top: 12px;
  }
  .ask p {
    color: var(--soft);
    font-size: 15px;
  }
  .ask button {
    width: 100%;
    margin-top: 8px;
  }
  .ask .plain small {
    color: var(--soft);
    font-weight: 400;
  }
  .other {
    display: grid;
    grid-template-columns: 72px 1fr;
    align-items: center;
    gap: 12px;
    padding: 10px 0 2px;
  }
  .other img {
    height: 60px;
    border-radius: 8px;
    object-fit: cover;
  }
  .other b,
  .other small {
    display: block;
  }
  .other small {
    color: var(--soft);
  }
  .rate div {
    display: flex;
    margin-left: -8px;
  }
  .rate button {
    display: grid;
    place-items: center;
    width: 48px;
    height: 48px;
    color: var(--faint);
  }
  .rate .lit {
    color: var(--go);
  }
  .wide {
    width: 100%;
    margin-top: 12px;
  }
  .lines li,
  .lines li span:first-child {
    display: flex;
    justify-content: space-between;
    gap: 12px;
  }
  .lines li {
    padding: 3px 0;
  }
  .out {
    color: var(--soft);
    text-decoration: line-through;
  }
  .soft {
    color: var(--soft);
  }
  .sum {
    margin-top: 6px;
    padding-top: 8px !important;
    border-top: 1px solid var(--line);
    font-weight: 650;
  }
  ol li {
    display: grid;
    grid-template-columns: 52px 1fr;
    padding: 3px 0;
  }
  ol .num {
    color: var(--soft);
  }
  .source {
    padding-top: 18px;
    color: var(--soft);
    font-size: 13px;
  }
  .wrong {
    padding-top: 10px;
    color: var(--stop);
    font-weight: 600;
  }
</style>
