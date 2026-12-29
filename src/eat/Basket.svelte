<script lang="ts">
  import Count from '../ui/Count.svelte';
  import Icon from '../ui/Icon.svelte';
  import Tower from '../ui/Tower.svelte';
  import { photo } from '../lib/menu.ts';
  import { aed, money } from '../lib/words.ts';
  import { eating as app } from './state.svelte.ts';

  /** On a wide screen the basket stands next to the kitchens, below the tower, and needs no page of its own. */
  const { side = false }: { side?: boolean } = $props();
  const SERVICE = 200;
  const shop = $derived(app.menu[app.basket.shop]);
  const near = $derived(app.view?.near[app.basket.shop]);
  const total = $derived(app.food + (near?.fee ?? 0) + SERVICE + app.basket.tip);
  let wrong = $state('');
  const send = async () => (wrong = await app.send());
</script>

{#if side}<h2 class="title">Basket</h2>
{:else}
  <header>
    <button aria-label="Back" onclick={() => app.back()}><Icon name="back" /></button>
    <h1>Basket</h1>
  </header>
{/if}

{#if shop && app.pieces}
  <div class={['scroll', { side }]}>
    <p class="from">
      {shop.name}{#if near}, at your door in <span>{near.minutes[0]}–{near.minutes[1]} minutes</span>{/if}
    </p>
    <ul>
      {#each app.basket.lines as line, i (`${line.dish} ${line.extras}`)}
        {const dish = $derived(shop.dishes[line.dish])}
        <li>
          <img src={photo(dish, true)} alt="" width="60" height="60" />
          <div>
            <b>{dish.name}</b>
            <small>
              {dish.extras
                .filter((_, e) => (line.extras >> e) & 1)
                .map(([name]) => name)
                .join(', ')}
            </small>
            <span class="num">{money(app.price(app.basket.shop, line.dish, line.extras) * line.n)}</span>
          </div>
          <Count small least={0} n={line.n} of="How many {dish.name}" change={(by) => app.change(i, by)} />
        </li>
      {/each}
    </ul>

    {#if !side}
      <button class="to" onclick={() => app.go('door')}>
        <Tower floors={app.tower?.floors ?? 1} floor={app.home.floor} />
        <span><b>{app.tower?.name}</b><small>Floor {app.home.floor}, flat {app.home.flat}, {app.home.name}</small></span>
        <Icon name="next" size={18} />
      </button>
    {/if}
    <label class="note">
      <Icon name="note" size={20} />
      <input
        bind:value={app.basket.note}
        onchange={() => app.keepBasket()}
        maxlength="140"
        placeholder="A word for the kitchen or rider"
        aria-label="A word for the kitchen or rider"
      />
    </label>

    <h2 id="tip">Tip for the rider</h2>
    <div class="tips" role="radiogroup" aria-labelledby="tip">
      {#each [0, 300, 500, 1000] as tip (tip)}
        <button
          role="radio"
          aria-checked={app.basket.tip === tip}
          data-a="tip:{tip}"
          onclick={() => ((app.basket.tip = tip), app.keepBasket())}
        >
          {tip ? money(tip) : 'None'}
        </button>
      {/each}
    </div>

    <dl>
      <div>
        <dt>Food</dt>
        <dd class="num">{money(app.food)}</dd>
      </div>
      <div>
        <dt>Delivery</dt>
        <dd class="num">{near ? money(near.fee) : ''}</dd>
      </div>
      <div>
        <dt>Service</dt>
        <dd class="num">{money(SERVICE)}</dd>
      </div>
      {#if app.basket.tip}<div>
          <dt>Tip, all of it for the rider</dt>
          <dd class="num">{money(app.basket.tip)}</dd>
        </div>{/if}
    </dl>
  </div>
  <footer>
    {#if wrong}<p role="alert">{wrong}</p>{/if}
    <button class="go" data-a="order" disabled={app.sending} onclick={send}>
      {app.sending ? 'Sending' : 'Order'} <span class="num">{aed(total)}</span>
    </button>
    <small>Nothing is charged before the food is in your hand.</small>
  </footer>
{:else if side}
  <p class="nothing">
    Nothing in it yet. Click a dish, and it lands here. One rider goes to one kitchen, so a basket holds one too.
  </p>
{:else}
  <div class="empty">
    <p>There is nothing in it yet.</p>
    <button class="plain" onclick={() => app.toHome()}>See who is cooking</button>
  </div>
{/if}

<style>
  header {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 10px 10px 6px 4px;
    padding-top: max(10px, env(safe-area-inset-top));
  }
  header button {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
  }
  h1 {
    font-size: 25px;
    letter-spacing: -0.02em;
  }
  .scroll {
    flex: 1;
    padding: 0 14px 16px;
  }
  .from {
    color: var(--soft);
  }
  .from span {
    white-space: nowrap;
  }
  ul {
    padding: 8px 0 6px;
  }
  li {
    display: grid;
    grid-template-columns: 60px 1fr auto;
    align-items: center;
    gap: 12px;
    padding: 8px 0;
  }
  li img {
    height: 60px;
    border-radius: 8px;
    background: var(--ice);
    object-fit: cover;
  }
  b,
  small {
    display: block;
  }
  b {
    font-weight: 600;
    line-height: 1.25;
  }
  small {
    color: var(--soft);
    font-size: 14px;
  }
  .to,
  .note {
    display: grid;
    grid-template-columns: 24px 1fr auto;
    align-items: center;
    gap: 12px;
    width: 100%;
    min-height: 58px;
    border-top: 1px solid var(--line);
  }
  .note {
    border-bottom: 1px solid var(--line);
  }
  .note input {
    width: 100%;
    height: 48px;
    border: 0;
    outline-offset: -2px;
    background: none;
  }
  .note input::placeholder {
    color: var(--soft);
  }
  h2 {
    padding: 18px 0 8px;
    font-size: 17px;
  }
  .tips {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    overflow: hidden;
    border: 1.5px solid var(--line);
    border-radius: 12px;
  }
  .tips button {
    height: 46px;
    font-weight: 600;
    text-align: center;
  }
  .tips button + button {
    border-left: 1.5px solid var(--line);
  }
  .tips button:focus-visible {
    outline-offset: -3px;
  }
  .tips [aria-checked='true'] {
    background: var(--ink);
    color: #fff;
  }
  dl {
    padding-top: 16px;
  }
  dl div {
    display: flex;
    justify-content: space-between;
    padding: 3px 0;
    color: var(--soft);
  }
  dd {
    color: var(--ink);
  }
  footer {
    padding: 10px 14px max(12px, env(safe-area-inset-bottom));
    border-top: 1px solid var(--line);
  }
  footer .go {
    justify-content: space-between;
    width: 100%;
  }
  footer small {
    padding-top: 8px;
    text-align: center;
    text-wrap: balance;
  }
  footer p {
    padding-bottom: 8px;
    color: var(--stop);
    font-weight: 600;
  }
  .title {
    padding: 18px 22px 2px;
    font-size: 21px;
  }
  .nothing {
    padding: 4px 22px;
    color: var(--soft);
  }
  .side {
    padding-inline: 22px;
  }
  .side + footer {
    padding-inline: 22px;
  }
  .empty {
    display: grid;
    gap: 16px;
    padding: 20px 14px;
    color: var(--soft);
  }
</style>
