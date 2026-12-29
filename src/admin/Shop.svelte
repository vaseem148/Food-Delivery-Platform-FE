<script lang="ts">
  import { untrack } from 'svelte';
  import { parts, photo, stars } from '../lib/menu.ts';
  import type { Entry } from '../lib/types.ts';
  import { dirhams, money, plural } from '../lib/words.ts';
  import Icon from '../ui/Icon.svelte';
  import DishForm from '../web/DishForm.svelte';
  import type { Where } from '../web/where.svelte.ts';
  import Handover from './Handover.svelte';
  import { office as app, type Key } from './state.svelte.ts';
  import { lastHere, mood } from './words.ts';

  const { where, n, entry }: { where: Where; n: number; entry: Entry } = $props();
  const shop = $derived(entry.shop);
  const desk = $derived(app.view?.shops[n]);
  const now = $derived(mood(entry, desk));
  const menu = $derived(parts(shop));
  /** The dish that is being written. A new one has no number yet. */
  let open = $state.raw<{ d: number | null } | null>(null);

  const written = () => {
    const { name, food, place, about, cooks, share } = shop;
    return { name, food, place, about, cooks, share };
  };
  let draft = $state(untrack(written));
  const same = $derived(JSON.stringify(draft) === JSON.stringify(written()));
  let sure = $state<'' | 'off' | 'password'>('');
  let busy = $state(false);
  /** What came out, next to what it is about. */
  let said = $state<{ about: string; text: string; good: boolean } | null>(null);

  const run = async (about: string, done: string, path: string, body?: unknown) => {
    if (busy) return null;
    busy = true;
    const answer = await app.tell<Key>(path, body);
    [busy, sure] = [false, ''];
    const wrong = typeof answer === 'string' ? answer : '';
    said = { about, text: wrong || done, good: !wrong };
    return typeof answer === 'string' ? null : answer;
  };
  const save = async (event: SubmitEvent) => {
    event.preventDefault();
    if (await run('details', 'Saved. Customers see it already.', `shops/${n}`, { details: draft })) draft = written();
  };
  const renew = async () => {
    const key = await run('password', '', `shops/${n}/password`);
    if (key) app.key = key;
  };
</script>

{#snippet word(about: string)}
  {#if said?.about === about && said.text}
    <p class={['word', { good: said.good }]} role={said.good ? 'status' : 'alert'}>{said.text}</p>
  {/if}
{/snippet}

<article class="scroll" aria-label={shop.name}>
  <div class="page">
    <a class="up" href={where.to('restaurants')} onclick={where.follow}><Icon name="back" size={18} />All restaurants</a>
    <header>
      <div>
        <h1>{shop.name}</h1>
        <p>{shop.food}, {shop.place}</p>
      </div>
      <p class={['now', now.mood]}><i></i>{now.text}</p>
      {#if now.mood === 'good'}
        <a class="see" href="/order/{shop.id}" target="luqma-order">What customers see <Icon name="alone" size={17} /></a>
      {/if}
    </header>

    {#if app.key?.n === n}
      <div class="key"><Handover key={app.key} name={shop.name} close={() => (app.key = null)} /></div>
    {/if}

    <dl class="today">
      <div>
        <dd class="num">{desk?.orders ?? 0}</dd>
        <dt>orders today</dt>
      </div>
      <div>
        <dd class="num">{dirhams(desk?.taken ?? 0)}</dd>
        <dt>dirhams for them</dt>
      </div>
      <div>
        <dd class="num">{desk?.busy ?? 0}</dd>
        <dt>in the kitchen now</dt>
      </div>
      <div>
        <dd class="num">{desk ? stars(desk) : '–'}</dd>
        <dt>{desk?.rated ? plural(desk.rated, 'rating') : 'no ratings'}</dt>
      </div>
    </dl>

    <div class="two">
      <section aria-labelledby="menu">
        <div class="head">
          <h2 id="menu">Menu</h2>
          <button class="add" data-a="add-dish" onclick={() => (open = { d: null })}>
            <Icon name="plus" size={18} />Add a dish
          </button>
        </div>
        {#each menu as { part, dishes } (part)}
          <h3>{part}</h3>
          <ul>
            {#each dishes as { dish, d } (d)}
              <li>
                <button data-a="edit:{d}" onclick={() => (open = { d })}>
                  <img src={photo(dish, true)} alt="" width="62" height="50" loading="lazy" />
                  <span><b>{dish.name}</b><small>{dish.about || 'No line about it yet'}</small></span>
                  <span class="num">{money(dish.price)}</span>
                </button>
              </li>
            {/each}
          </ul>
        {:else}
          <p class="empty">
            There is nothing on it. {entry.account?.fresh
              ? 'They can fill it in when they have signed in, or you do it for them.'
              : ''}
            Customers find {shop.name} as soon as the first dish is here.
          </p>
        {/each}
      </section>

      <div class="side">
        <section class="enter" aria-labelledby="enter">
          <h2 id="enter">Signs in with</h2>
          {#if entry.account}
            <p class="id">{entry.account.id}</p>
            <p>{lastHere(entry, desk, app.asked)}.</p>
            {#if entry.account.fixed}
              <p>Everybody may try this one, so its password stays.</p>
            {:else if sure === 'password'}
              <p>The old password stops working at once, and whoever is signed in there has to sign in again.</p>
              <div class="pair">
                <button data-a="password-sure" disabled={busy} onclick={renew}>Make a new one</button>
                <button onclick={() => (sure = '')}>Leave it</button>
              </div>
            {:else}
              <button data-a="password" onclick={() => (sure = 'password')}><Icon name="key" size={18} />New password</button>
            {/if}
          {/if}
          {@render word('password')}
        </section>

        <form onsubmit={save}>
          <h2>Details</h2>
          <label class="field">Name<input bind:value={draft.name} required maxlength="40" name="name" /></label>
          <label class="field">What they cook<input bind:value={draft.food} required maxlength="40" name="food" /></label>
          <label class="field">Where it is<input bind:value={draft.place} required maxlength="40" name="place" /></label>
          <label class="field">
            One sentence for customers
            <textarea bind:value={draft.about} rows="2" maxlength="140" name="about"></textarea>
          </label>
          <div class="pair">
            <label class="field">
              Our share, in percent
              <input type="number" bind:value={draft.share} required min="0" max="50" step="1" name="share" />
            </label>
            <label class="field">
              Dishes at a time
              <input type="number" bind:value={draft.cooks} required min="1" max="20" step="1" name="cooks" />
            </label>
          </div>
          {@render word('details')}
          <button class="plain" data-a="save-details" disabled={busy || same}>Save the details</button>
        </form>

        <section>
          <h2>{shop.off ? 'It is off the list' : 'Take it off the list'}</h2>
          {#if shop.off}
            <p>Customers do not see it. Its menu, its orders and its account are still here.</p>
            <button class="plain" data-a="back-on" disabled={busy} onclick={() => run('off', '', `shops/${n}`, { off: false })}>
              Put it back on the list
            </button>
          {:else if sure === 'off'}
            <p>From this second nobody can order there. What is being cooked still goes out.</p>
            <div class="pair">
              <button class="stop" data-a="off-sure" disabled={busy} onclick={() => run('off', '', `shops/${n}`, { off: true })}>
                Take it off
              </button>
              <button class="plain" onclick={() => (sure = '')}>Leave it on</button>
            </div>
          {:else}
            <p>For a restaurant that moves, rebuilds or leaves. You can put it back at any time.</p>
            <button class="plain" data-a="off" onclick={() => (sure = 'off')}>Take it off</button>
          {/if}
          {@render word('off')}
        </section>
      </div>
    </div>
  </div>
</article>
{#if open}{#key open}
    <DishForm account={app.account!} {n} {shop} d={open.d} share={shop.share} close={() => (open = null)} />
  {/key}{/if}

<style>
  article {
    min-height: 0;
    container-type: inline-size;
  }
  .page {
    max-width: 1120px;
    padding: 22px 30px 60px;
  }
  .up {
    display: none;
    align-items: center;
    gap: 4px;
    min-height: 36px;
    margin-left: -5px;
    color: var(--soft);
    font-weight: 600;
    text-decoration: none;
  }
  header {
    display: flex;
    flex-wrap: wrap;
    align-items: end;
    gap: 8px 24px;
  }
  header div {
    flex: 1 1 280px;
  }
  h1 {
    font-size: clamp(36px, 5.4cqw, 54px);
    letter-spacing: -0.045em;
    line-height: 1;
    overflow-wrap: anywhere;
  }
  header div p {
    padding-top: 5px;
    color: var(--soft);
    font-size: 17.5px;
  }
  .now {
    display: flex;
    align-items: center;
    gap: 9px;
    min-height: 36px;
    font-weight: 600;
  }
  .now i {
    width: 11px;
    height: 11px;
    border-radius: 3px;
    background: #1f8a5f;
  }
  .quiet i {
    background: #9fb1bc;
  }
  .stop i {
    background: var(--stop);
  }
  .see {
    display: flex;
    align-items: center;
    gap: 7px;
    min-height: 36px;
    color: inherit;
    text-underline-offset: 4px;
  }
  .key {
    max-width: 760px;
    padding-top: 22px;
  }
  .today {
    display: flex;
    flex-wrap: wrap;
    gap: 12px 0;
    margin: 24px 0 26px;
    padding: 14px 0 15px;
    border-top: 1px solid var(--line);
    border-bottom: 1px solid var(--line);
  }
  .today div {
    padding: 0 30px;
    border-left: 1px solid var(--line);
  }
  .today div:first-child {
    padding-left: 0;
    border: 0;
  }
  .today dd {
    font-size: 34px;
    font-weight: 600;
    letter-spacing: -0.04em;
    line-height: 1;
  }
  .today dt {
    padding-top: 4px;
    color: var(--soft);
    font-size: 15px;
  }
  .two {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 340px;
    align-items: start;
    gap: 44px;
  }
  h2 {
    font-size: 23px;
    letter-spacing: -0.025em;
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .add {
    display: flex;
    align-items: center;
    gap: 7px;
    height: 42px;
    padding: 0 16px 0 12px;
    border-radius: 11px;
    background: var(--ink);
    color: #fff;
    font-weight: 600;
  }
  .add:hover {
    background: #1c3442;
  }
  h3 {
    padding: 16px 0 5px;
    color: var(--soft);
    font: 500 15px var(--text);
    letter-spacing: 0;
  }
  li {
    border-top: 1px solid var(--line);
  }
  li button {
    display: grid;
    grid-template-columns: 62px minmax(0, 1fr) auto;
    align-items: center;
    gap: 14px;
    width: 100%;
    padding: 8px 6px 8px 0;
  }
  li button:hover b {
    text-decoration: underline;
    text-decoration-thickness: 1.5px;
    text-underline-offset: 3px;
  }
  img {
    height: 50px;
    border-radius: 8px;
    background: var(--ice);
    object-fit: cover;
  }
  li b,
  li small {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  li b {
    font-size: 17px;
    font-weight: 600;
  }
  li small {
    color: var(--soft);
    font-size: 14.5px;
  }
  li .num {
    font-size: 18px;
    font-weight: 600;
  }
  .empty {
    max-width: 52ch;
    margin-top: 12px;
    padding: 18px 20px;
    border-radius: 14px;
    background: var(--ice);
    color: var(--soft);
  }

  .side {
    display: grid;
    gap: 30px;
  }
  .side section p {
    padding: 4px 0 10px;
    color: var(--soft);
  }
  .enter {
    --soft: #a9bcc8;
    padding: 18px 20px 20px;
    border-radius: 16px;
    background: var(--ink);
    color: #fff;
  }
  .enter h2 {
    color: var(--soft);
    font: 500 15px var(--text);
    letter-spacing: 0;
  }
  .enter .id {
    padding: 2px 0 6px;
    color: #fff;
    font: 600 27px/1.15 var(--show);
    letter-spacing: -0.03em;
    overflow-wrap: anywhere;
    user-select: all;
  }
  .enter button {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 44px;
    padding: 0 16px;
    border-radius: 11px;
    background: #1d3644;
    font-weight: 600;
  }
  .enter button:hover {
    background: #294756;
  }
  .enter :focus-visible {
    outline-color: #fff;
  }
  form {
    display: grid;
    gap: 12px;
  }
  .pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
    align-items: end;
    gap: 8px;
  }
  .side > section > .plain {
    width: 100%;
  }
  .side .stop {
    min-height: 46px;
    border-radius: 12px;
    background: var(--stop);
    color: #fff;
    font-weight: 600;
    text-align: center;
  }
  .word {
    color: var(--stop) !important;
    font-weight: 600;
  }
  .enter .word {
    padding: 10px 0 0;
    color: #ffb59b !important;
  }
  .word.good {
    color: var(--ink) !important;
  }
  @container (max-width: 860px) {
    .two {
      grid-template-columns: minmax(0, 1fr);
    }
    .side {
      order: 0;
    }
  }
  @container (max-width: 640px) {
    .today div {
      padding: 0 16px;
    }
  }
  @container (max-width: 520px) {
    .page {
      padding: 12px 16px 40px;
    }
    .today div {
      flex: 1 1 40%;
      padding: 0 0 0 16px;
    }
    .today div:nth-child(odd) {
      padding-left: 0;
      border: 0;
    }
    .today dd {
      font-size: 28px;
    }
  }
  @media (max-width: 999px) {
    .up {
      display: flex;
    }
  }
</style>
