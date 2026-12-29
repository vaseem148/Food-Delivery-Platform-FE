<script lang="ts">
  import Icon from '../ui/Icon.svelte';
  import { dishes, parts, photo, stars } from '../lib/menu.ts';
  import { aed, metres, money, plural } from '../lib/words.ts';
  import { eating as app } from './state.svelte.ts';

  const shop = $derived(app.menu[app.shop]);
  const now = $derived(app.view?.shops[app.shop]);
  const near = $derived(app.view?.near[app.shop]);
  const first = $derived(dishes(shop)[0]?.dish);
</script>

<div class="scroll">
  <div class="top">
    {#if first}<img src={photo(first)} alt="" />{/if}
    <button class="back" aria-label="Back" onclick={() => app.back()}><Icon name="back" /></button>
  </div>
  <header>
    <h1>{shop.name}</h1>
    <p>{shop.about}</p>
    {#if now && !now.open}<p class="shut">{shop.name} takes no orders just now.</p>{/if}
    <dl>
      {#if near}
        <div>
          <dt>At your door in</dt>
          <dd class="num">{near.minutes[0]}–{near.minutes[1]} min</dd>
        </div>
        <div>
          <dt>Delivery</dt>
          <dd class="num">{aed(near.fee)}</dd>
        </div>
        <div>
          <dt>Away</dt>
          <dd class="num">{metres(near.metres)}</dd>
        </div>
      {/if}
      {#if now}<div>
          <dt>{plural(now.rated, 'rating')}</dt>
          <dd class="num">{stars(now)}</dd>
        </div>{/if}
    </dl>
  </header>
  {#each parts(shop) as { part, dishes: some } (part)}
    <h2>{part}</h2>
    <ul>
      {#each some as { dish, d } (d)}
        {const sold = $derived(now && (!now.open || now.sold.includes(d)))}
        <li>
          <button
            class={{ sold }}
            disabled={sold}
            data-a="dish:{app.shop}:{d}"
            onclick={() => app.go('shop', { dish: { shop: app.shop, dish: d } })}
          >
            <span>
              <b>{dish.name}</b>
              <small>{dish.about}</small>
              <i class="num">{sold && now?.open ? 'Sold out today' : money(dish.price)}</i>
            </span>
            <img src={photo(dish, true)} alt="" width="104" height="84" loading="lazy" />
          </button>
        </li>
      {/each}
    </ul>
  {/each}
</div>

<style>
  .scroll {
    flex: 1;
    padding-bottom: 90px;
  }
  .top {
    position: relative;
  }
  .top img {
    width: 100%;
    height: min(208px, 40vh);
    background: var(--ice);
    object-fit: cover;
  }
  .back {
    position: absolute;
    top: max(12px, env(safe-area-inset-top));
    left: 12px;
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border-radius: 12px;
    background: #fff;
  }
  header {
    padding: 16px 14px 4px;
  }
  h1 {
    font-size: 28px;
    letter-spacing: -0.02em;
  }
  header p {
    padding-top: 4px;
    color: var(--soft);
  }
  .shut {
    color: var(--go-deep);
    font-weight: 600;
  }
  dl {
    display: flex;
    justify-content: space-between;
    gap: 10px;
    margin-top: 14px;
    padding: 11px 0;
    border-block: 1px solid var(--line);
  }
  dt {
    color: var(--soft);
    font-size: 13px;
  }
  dd {
    font-size: 16.5px;
    font-weight: 600;
    white-space: nowrap;
  }
  h2 {
    padding: 20px 14px 2px;
    font-size: 19px;
  }
  li + li {
    border-top: 1px solid var(--line);
  }
  ul {
    padding: 0 14px;
  }
  li button {
    display: grid;
    grid-template-columns: 1fr 104px;
    gap: 14px;
    align-items: center;
    width: 100%;
    padding: 11px 0;
  }
  li img {
    height: 84px;
    border-radius: 8px;
    background: var(--ice);
    object-fit: cover;
  }
  b,
  small,
  i {
    display: block;
  }
  b {
    font-size: 16.5px;
    font-weight: 600;
  }
  small {
    color: var(--soft);
    font-size: 14.5px;
    line-height: 1.3;
  }
  i {
    padding-top: 4px;
    font-style: normal;
    font-weight: 600;
  }
  .sold {
    color: var(--soft);
  }
  .sold img {
    filter: grayscale(1);
    opacity: 0.45;
  }
</style>
