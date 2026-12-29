<script lang="ts">
  import Count from '../ui/Count.svelte';
  import Icon from '../ui/Icon.svelte';
  import Sheet from '../ui/Sheet.svelte';
  import { photo } from '../lib/menu.ts';
  import { aed, money } from '../lib/words.ts';
  import { eating as app } from './state.svelte.ts';

  const { shop, dish, wide = false }: { shop: number; dish: number; wide?: boolean } = $props();
  const known = $derived(app.menu[shop].dishes[dish]);
  const other = $derived(app.pieces > 0 && app.basket.shop !== shop ? app.menu[app.basket.shop].name : '');
  let n = $state(1);
  let extras = $state(0);
  const add = () => {
    app.add(shop, dish, extras, n);
    app.back();
  };
</script>

<Sheet label={known.name} close={() => app.back()} {wide}>
  <div class={{ wide }}>
    <img src={photo(known)} alt="" />
    <button class="close" aria-label="Close" onclick={() => app.back()}><Icon name="close" /></button>
    <div class="in">
      <h2>{known.name}</h2>
      <p>{known.about}</p>
      {#if known.extras.length}
        <ul>
          {#each known.extras as [name, fils], i (name)}
            <li>
              <label>
                <input
                  type="checkbox"
                  data-a="extra:{i}"
                  checked={((extras >> i) & 1) === 1}
                  onchange={() => (extras ^= 1 << i)}
                />
                <span class="box"><Icon name="check" size={17} /></span>
                {name}
                <b class="num">{fils ? `+${money(fils)}` : 'free'}</b>
              </label>
            </li>
          {/each}
        </ul>
      {/if}
      {#if other}<p class="other">
          Your basket holds food from {other}. One rider goes to one kitchen, so it is emptied first.
        </p>{/if}
      <div class="row">
        <Count {n} of="How many" change={(by) => (n += by)} />
        <button class="go" data-a="add" onclick={add}>
          Add <span class="num">{aed(app.price(shop, dish, extras) * n)}</span>
        </button>
      </div>
    </div>
  </div>
</Sheet>

<style>
  img {
    width: 100%;
    height: min(250px, 36vh);
    background: var(--ice);
    object-fit: cover;
  }
  .wide {
    display: grid;
    grid-template-columns: 1.15fr 1fr;
    min-height: 460px;
  }
  .wide img {
    height: 100%;
  }
  .wide .in {
    display: flex;
    flex-direction: column;
    padding: 24px 24px 20px;
  }
  .wide h2 {
    padding-right: 48px;
    font-size: 30px;
  }
  .wide .row {
    margin-top: auto;
  }
  .close {
    position: absolute;
    top: 12px;
    right: 12px;
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border-radius: 12px;
    background: #fff;
  }
  .in {
    padding: 16px 16px max(16px, env(safe-area-inset-bottom));
  }
  h2 {
    font-size: 25px;
    letter-spacing: -0.02em;
  }
  p {
    padding-top: 3px;
    color: var(--soft);
  }
  ul {
    padding-top: 10px;
  }
  label {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 48px;
    border-top: 1px solid var(--line);
    cursor: pointer;
  }
  li b {
    margin-left: auto;
    font-weight: 500;
  }
  input {
    position: absolute;
    opacity: 0;
  }
  .box {
    display: grid;
    place-items: center;
    width: 26px;
    height: 26px;
    border: 2px solid var(--faint);
    border-radius: 7px;
    color: transparent;
  }
  input:checked + .box {
    border-color: var(--go);
    background: var(--go);
    color: var(--ink);
  }
  input:focus-visible + .box {
    outline: 3px solid var(--ink);
    outline-offset: 2px;
  }
  .other {
    margin-top: 10px;
    padding: 10px 12px;
    border-radius: 10px;
    background: var(--ice);
    font-size: 14.5px;
  }
  .row {
    display: grid;
    grid-template-columns: 132px 1fr;
    gap: 10px;
    padding-top: 16px;
  }
</style>
