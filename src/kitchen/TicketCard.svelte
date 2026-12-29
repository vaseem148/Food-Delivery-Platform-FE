<script lang="ts">
  import { missing, type Ticket } from '../lib/types.ts';
  import { clock, minutesLeft, rest } from '../lib/words.ts';
  import Count from '../ui/Count.svelte';
  import Icon from '../ui/Icon.svelte';
  import { cooking as app } from './state.svelte.ts';

  const { ticket }: { ticket: Ticket } = $props();
  const shop = $derived(app.shop!);
  const minutes = $derived(app.minutes[ticket.id] ?? ticket.suggest ?? 15);
  const asking = $derived(ticket.lines.some((line) => missing(line.plate)));
  const cooked = $derived(ticket.lines.every((line, i) => ticket.done[i] || line.plate !== 'wanted'));
  const left = $derived((ticket.plan ?? app.now) - app.now);
  const late = $derived(ticket.stage === 'cooking' && left < 0);
  const order = $derived(ticket.id);
</script>

<article class={{ mine: ticket.mine }} aria-label="Order {ticket.id}, {ticket.name}">
  {#if ticket.stage === 'placed'}
    <i
      class="drain"
      style:transform="scaleX({Math.max(0, Math.min(1, (ticket.answer - app.now) / (ticket.answer - ticket.placed)))})"
    ></i>
  {/if}
  <header>
    <h3 class="num">{ticket.id}</h3>
    <p>
      {ticket.name}{#if ticket.mine}<em>{app.account ? 'from the website' : 'from the phone next door'}</em>{/if}
    </p>
    {#if ticket.stage === 'placed'}
      <b class="num">{rest(app.left(ticket.answer))}</b>
    {:else if ticket.stage === 'cooking'}
      <b class={['num', { late }]}>{late ? `${minutesLeft(-left)} min late` : `${minutesLeft(left)} min`}</b>
    {:else}
      <b class="num">{clock(ticket.ready ?? app.now)}</b>
    {/if}
  </header>

  <ul>
    {#each ticket.lines as line, i (i)}
      {const dish = $derived(shop.dishes[line.dish])}
      {const gone = $derived(missing(line.plate))}
      {const open = $derived(app.touched?.order === order && app.touched.line === i)}
      <li class={{ done: ticket.done[i], out: line.plate === 'gone' }}>
        <button
          disabled={ticket.stage === 'ready' || line.plate !== 'wanted'}
          aria-expanded={open}
          data-a="line:{order}:{i}"
          onclick={() => (app.touched = open ? null : { order, line: i })}
        >
          <span class="n num">{line.n}</span>
          <span class="what">
            {dish.name}
            {#each dish.extras.filter((_, e) => (line.extras >> e) & 1) as [name] (name)}<small>{name}</small>{/each}
            {#if gone}<small class="asks">Sold out. {ticket.name} is choosing, {rest(app.left(gone.until))}</small>{/if}
          </span>
          {#if ticket.done[i] && line.plate === 'wanted'}<Icon name="check" size={20} />{/if}
        </button>
        {#if open}
          <button
            class="plain"
            data-a="missing:{order}:{i}"
            onclick={() => ((app.touched = null), app.act('missing', { order, line: i }))}
          >
            We have run out of {dish.name}
          </button>
        {/if}
      </li>
    {/each}
  </ul>
  {#if ticket.note}<p class="note"><Icon name="note" size={18} />{ticket.note}</p>{/if}

  {#if ticket.stage === 'placed'}
    <div class="row">
      <Count
        n={minutes}
        of="Minutes until it is ready"
        unit="min"
        least={1}
        most={90}
        change={(by) => (app.minutes[order] = minutes + by)}
      />
      <button class="go" data-a="accept:{order}" onclick={() => app.act('accept', { order, minutes })}>Accept</button>
    </div>
    <button class="no" onclick={() => app.act('refuse', { order })}>We cannot cook this now</button>
  {:else if ticket.stage === 'cooking'}
    <div class="row">
      <button class="plain" data-a="late:{order}" onclick={() => app.act('late', { order, minutes: 5 })}>5 min more</button>
      <button
        class={cooked && !asking ? 'go' : 'plain'}
        data-a="ready:{order}"
        disabled={asking}
        onclick={() => app.act('ready', { order })}
      >
        Ready
      </button>
    </div>
  {/if}
  {#if ticket.stage !== 'placed'}
    <p class="rider">
      <Icon name="route" size={19} />
      {#if !ticket.rider}{ticket.stage === 'ready' ? 'Asking the riders' : 'Rider comes when it is nearly done'}
      {:else if ticket.rider.there}<b>{ticket.rider.name} is at the counter</b>
      {:else}{ticket.rider.name}, here about {clock(ticket.rider.at ?? app.now)}{/if}
    </p>
  {/if}
</article>

<style>
  article {
    position: relative;
    overflow: hidden;
    padding: 12px;
    border-radius: 12px;
    background: #fff;
    box-shadow: 0 1px 2px #0b1b2626;
  }
  .mine {
    box-shadow:
      inset 5px 0 0 var(--go),
      0 1px 2px #0b1b2626;
    padding-left: 16px;
  }
  .drain {
    position: absolute;
    inset: 0 0 auto;
    height: 5px;
    background: var(--go);
    transform-origin: left;
  }
  header {
    display: flex;
    align-items: baseline;
    gap: 9px;
  }
  h3 {
    font-size: 23px;
    letter-spacing: -0.02em;
  }
  header p {
    flex: 1;
    min-width: 0;
    color: var(--soft);
  }
  em {
    display: block;
    color: var(--go-deep);
    font-size: 13.5px;
    font-style: normal;
  }
  header b {
    font-size: 18px;
    white-space: nowrap;
  }
  .late {
    color: var(--stop);
  }
  ul {
    margin-top: 6px;
  }
  li {
    border-top: 1px solid var(--line);
  }
  li > button:first-child {
    display: grid;
    grid-template-columns: 26px 1fr auto;
    align-items: baseline;
    width: 100%;
    padding: 7px 0;
  }
  .n {
    font-size: 19px;
    font-weight: 650;
  }
  .what {
    font-size: 17px;
    font-weight: 600;
    line-height: 1.25;
  }
  .what small {
    display: block;
    color: var(--soft);
    font-size: 14.5px;
    font-weight: 400;
  }
  .what .asks {
    color: var(--go-deep);
    font-weight: 600;
  }
  .done .what,
  .done .n {
    color: var(--soft);
  }
  .done :global(svg) {
    align-self: center;
    color: var(--ink);
  }
  .out {
    opacity: 0.6;
    text-decoration: line-through;
  }
  li .plain {
    width: 100%;
    margin-bottom: 8px;
    font-size: 15px;
  }
  .note {
    display: flex;
    gap: 8px;
    margin: 4px 0 2px;
    padding: 8px 10px;
    border-radius: 9px;
    background: var(--go-pale);
    font-size: 15.5px;
  }
  .note :global(svg) {
    flex: none;
    margin-top: 2px;
  }
  .row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    padding-top: 8px;
  }
  .row .go,
  .row .plain {
    min-height: 54px;
    font-size: 17px;
  }
  .row .plain:disabled {
    color: var(--faint);
  }
  .no {
    width: 100%;
    min-height: 40px;
    margin-bottom: -6px;
    color: var(--soft);
    font-size: 15px;
    text-align: center;
  }
  .no:hover {
    color: var(--stop);
  }
  .rider {
    display: flex;
    align-items: center;
    gap: 8px;
    padding-top: 10px;
    color: var(--soft);
    font-size: 15px;
  }
  .rider b {
    color: var(--ink);
  }
</style>
