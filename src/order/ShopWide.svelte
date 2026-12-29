<script lang="ts">
  import { eating as app } from '../eat/state.svelte.ts';
  import { dishes, parts, photo, stars } from '../lib/menu.ts';
  import { aed, metres, money, plural } from '../lib/words.ts';
  import Icon from '../ui/Icon.svelte';

  const shop = $derived(app.menu[app.shop]);
  const now = $derived(app.view!.shops[app.shop]);
  const near = $derived(app.view!.near[app.shop]);
  const first = $derived(dishes(shop).slice(0, 3));
</script>

<button class="back" onclick={() => app.toHome()}><Icon name="back" size={18} /> All kitchens</button>
<div class={['photos', `of${first.length}`]} aria-hidden="true">
  {#each first as { dish, d } (d)}<img src={photo(dish)} alt="" />{/each}
</div>
<header>
  <div>
    <h1>{shop.name}</h1>
    <p>{shop.about}</p>
    {#if !now.open}<p class="shut">{shop.name} takes no orders just now.</p>{/if}
  </div>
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
    <div>
      <dt>{plural(now.rated, 'rating')}</dt>
      <dd class="num">{stars(now)}</dd>
    </div>
  </dl>
</header>
{#each parts(shop) as { part, dishes: some } (part)}
  <section>
    <h2>{part}</h2>
    <ul>
      {#each some as { dish, d } (d)}
        {const sold = $derived(!now.open || now.sold.includes(d))}
        <li>
          <button
            class={{ sold }}
            disabled={sold}
            data-a="dish:{app.shop}:{d}"
            onclick={() => app.go('shop', { dish: { shop: app.shop, dish: d } })}
          >
            <img src={photo(dish, true)} alt="" width="148" height="112" loading="lazy" />
            <span>
              <b>{dish.name}</b>
              <small>{dish.about}</small>
              <i class="num">{sold && now.open ? 'Sold out today' : money(dish.price)}</i>
            </span>
          </button>
        </li>
      {/each}
    </ul>
  </section>
{/each}

<style>
  .back {
    display: flex;
    align-items: center;
    gap: 4px;
    min-height: 32px;
    margin: -12px 0 10px -5px;
    color: var(--soft);
    font-weight: 600;
  }
  .back:hover {
    color: var(--ink);
  }
  .photos {
    display: grid;
    grid-template-columns: 2.1fr 1fr 1fr;
    gap: 3px;
    height: clamp(180px, 27cqw, 290px);
  }
  /* A menu that has only begun. */
  .of1 {
    grid-template-columns: 1fr;
  }
  .of2 {
    grid-template-columns: 1.4fr 1fr;
  }
  .photos img {
    width: 100%;
    height: 100%;
    min-height: 0;
    border-radius: 2px;
    background: var(--ice);
    object-fit: cover;
  }
  .photos img:first-child {
    border-radius: 14px 2px 2px 14px;
  }
  .photos img:last-child {
    border-radius: 2px 14px 14px 2px;
  }
  .photos img:only-child {
    border-radius: 14px;
  }
  header {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: end;
    gap: 16px 40px;
    padding: 24px 0 8px;
  }
  h1 {
    font-size: clamp(38px, 5.6cqw, 58px);
    letter-spacing: -0.045em;
    line-height: 0.98;
  }
  header p {
    max-width: 52ch;
    padding-top: 9px;
    color: var(--soft);
    font-size: 17px;
  }
  .shut {
    color: var(--go-deep) !important;
    font-weight: 600;
  }
  dl {
    display: grid;
    grid-template-columns: repeat(4, auto);
    gap: 0 26px;
  }
  dt {
    color: var(--soft);
    font-size: 14px;
    white-space: nowrap;
  }
  dd {
    font-size: 20px;
    font-weight: 600;
    white-space: nowrap;
  }
  section {
    display: grid;
    grid-template-columns: 116px minmax(0, 1fr);
    gap: 18px;
    margin-top: 20px;
    padding-top: 18px;
    border-top: 1px solid var(--line);
  }
  h2 {
    font-size: 19px;
  }
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 330px), 1fr));
    gap: 18px 26px;
  }
  li button {
    display: grid;
    grid-template-columns: 148px 1fr;
    gap: 15px;
    width: 100%;
  }
  li img {
    height: 112px;
    border-radius: 10px;
    background: var(--ice);
    object-fit: cover;
  }
  li button:hover img {
    filter: brightness(1.07);
  }
  li b,
  li small,
  li i {
    display: block;
  }
  li b {
    font-size: 17.5px;
    font-weight: 600;
    line-height: 1.2;
  }
  li button:hover b {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  li small {
    padding: 3px 0 5px;
    color: var(--soft);
    font-size: 15px;
    line-height: 1.3;
  }
  li i {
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
  @container (max-width: 860px) {
    header {
      grid-template-columns: 1fr;
    }
    dl {
      justify-content: start;
    }
    section {
      grid-template-columns: 1fr;
      gap: 12px;
    }
  }
</style>
