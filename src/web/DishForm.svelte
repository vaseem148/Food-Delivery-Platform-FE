<script lang="ts">
  // One dish of a menu, for the restaurant itself and for the admin.
  import { onMount, untrack } from 'svelte';
  import { parts, photo } from '../lib/menu.ts';
  import { shared } from '../lib/shared.ts';
  import type { Dish, Shop } from '../lib/types.ts';
  import { money } from '../lib/words.ts';
  import Icon from '../ui/Icon.svelte';
  import Sheet from '../ui/Sheet.svelte';
  import type { Account } from './account.svelte.ts';
  import { draftOf, drop, fils, save, upload } from './dishes.ts';

  interface Props {
    account: Account;
    n: number;
    shop: Shop;
    /** Its number on the menu. Nothing for a new one. */
    d: number | null;
    share: number;
    close: () => void;
  }
  const { account, n, shop, d, share, close }: Props = $props();

  const headings = $derived(parts(shop).map(({ part }) => part));
  const first = untrack(() => draftOf(d === null ? null : shop.dishes[d], headings[0] ?? ''));
  let draft = $state(structuredClone(first));
  let [busy, wrong] = $state(['', '']);
  /** What was asked for and needs a second word. */
  let sure = $state<'' | 'drop' | 'leave'>('');

  // ---- photos ----------------------------------------------------------------------------------------------------------

  let choosing = $state(false);
  let library = $state.raw<Dish[]>([]);
  let sought = $state('');
  onMount(() => void shared().menu.then(({ shops }) => (library = shops.flatMap(({ dishes }) => dishes))));
  /** What fits the name of the dish is in front. */
  const photos = $derived.by(() => {
    const words = (sought || draft.name)
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((word) => word.length > 2);
    const fits = ({ name, about }: Dish) => {
      const text = `${name} ${about}`.toLowerCase();
      return words.reduce((sum, word) => sum + Number(text.includes(word)) + Number(name.toLowerCase().includes(word)), 0);
    };
    const all = library.map((dish) => ({ dish, fits: fits(dish) }));
    const some = sought.trim() ? all.filter(({ fits }) => fits) : all;
    return some.sort((a, b) => b.fits - a.fits).map(({ dish }) => dish);
  });
  const shown = $derived(photo({ id: '', photo: draft.photo } as Dish));
  const bring = async (files: FileList | null) => {
    if (!files?.length) return;
    [busy, wrong] = ['photo', ''];
    const said = await upload(account, files[0]);
    busy = '';
    if (typeof said === 'string') wrong = said;
    else [draft.photo, choosing] = [said.photo, false];
  };

  // ---- saving ----------------------------------------------------------------------------------------------------------

  const costs = $derived(fils(draft.price));
  const theirs = $derived(costs === null ? 0 : costs - Math.round((costs * share) / 100));
  const same = $derived(JSON.stringify(draft) === JSON.stringify(first));
  const leave = () => {
    if (same || sure === 'leave') close();
    else sure = 'leave';
  };
  const run = async (what: string, doing: () => Promise<string>) => {
    if (busy) return;
    [busy, wrong] = [what, ''];
    wrong = await doing();
    busy = '';
    if (!wrong) close();
  };
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    void run('save', () => save(account, n, d, draft));
  };
</script>

<Sheet label={d === null ? 'A new dish' : first.name} close={leave} wide>
  <form onsubmit={submit}>
    <div class="photo">
      <img src={shown} alt="" />
      <div class="ways">
        <button type="button" class="plain" aria-expanded={choosing} data-a="photos" onclick={() => (choosing = !choosing)}>
          Choose from ours
        </button>
        <label class="plain">
          {busy === 'photo' ? 'One moment' : 'Take your own'}
          <input
            class="hide"
            type="file"
            accept="image/*"
            onchange={(event) => {
              void bring(event.currentTarget.files);
              event.currentTarget.value = '';
            }}
          />
        </label>
      </div>
      {#if choosing}
        <input class="seek" type="search" bind:value={sought} placeholder="Rice, wrap, cake" aria-label="Search the photos" />
        <ul class="scroll">
          {#each photos as one (one.id)}
            <li>
              <button
                type="button"
                aria-label={one.name}
                aria-pressed={draft.photo === one.id}
                data-a="photo:{one.id}"
                onclick={() => ([draft.photo, choosing] = [one.id, false])}
              >
                <img src={photo(one, true)} alt="" loading="lazy" width="92" height="92" />
              </button>
            </li>
          {:else}<li class="none">None of our photos shows that.</li>{/each}
        </ul>
      {:else if draft.photo}
        <button type="button" class="off" onclick={() => (draft.photo = '')}>Without a photo</button>
      {:else}<p class="hint">People order twice as often what they can see. A phone and daylight are enough.</p>{/if}
    </div>

    <div class="what">
      <div class="head">
        <h2>{d === null ? 'A new dish' : first.name}</h2>
        <button type="button" class="close" aria-label="Close" onclick={leave}><Icon name="close" /></button>
      </div>
      <label class="field">What is it called<input bind:value={draft.name} required maxlength="48" name="dish" /></label>
      <label class="field">
        Under which heading
        <input bind:value={draft.part} required maxlength="30" list="headings" placeholder="Starters" name="part" />
      </label>
      <datalist id="headings">
        {#each headings as part (part)}<option value={part}></option>{/each}
      </datalist>
      <label class="field">
        One line about it
        <input bind:value={draft.about} maxlength="120" placeholder="What is in it, and what comes with it" name="about" />
      </label>
      <div class="two">
        <label class="field">
          Price in AED, with VAT
          <input bind:value={draft.price} required inputmode="decimal" maxlength="9" placeholder="24" name="price" />
        </label>
        <label class="field">
          Minutes on the stove
          <input bind:value={draft.minutes} required inputmode="numeric" maxlength="4" name="minutes" />
        </label>
      </div>
      {#if costs}<p class="hint">
          {shop.name} gets <b class="num">AED {money(theirs)}</b> of it, Luqma <b class="num">{money(costs - theirs)}</b>.
        </p>{/if}

      <fieldset>
        <legend>What can be added</legend>
        {#each draft.extras as extra, i (i)}
          <div class="extra">
            <input bind:value={extra.name} maxlength="40" placeholder="Extra cheese" aria-label="Extra {i + 1}" />
            <input bind:value={extra.price} maxlength="7" inputmode="decimal" placeholder="Free" aria-label="Its price" />
            <button type="button" aria-label="Without this extra" onclick={() => draft.extras.splice(i, 1)}>
              <Icon name="close" size={18} />
            </button>
          </div>
        {/each}
        {#if draft.extras.length < 7}
          <button type="button" class="more" data-a="extra" onclick={() => draft.extras.push({ name: '', price: '' })}>
            <Icon name="plus" size={17} />{draft.extras.length ? 'One more' : 'Add an extra'}
          </button>
        {/if}
      </fieldset>

      {#if wrong}<p class="wrong" role="alert">{wrong}</p>{/if}
      {#if sure === 'leave'}
        <div class="sure" role="alertdialog" aria-label="Close without saving?">
          <p>Nothing of this is saved yet.</p>
          <button type="button" class="plain" onclick={close}>Close it anyway</button>
          <button type="button" class="plain" onclick={() => (sure = '')}>Go on writing</button>
        </div>
      {:else if sure === 'drop'}
        <div class="sure" role="alertdialog" aria-label="Take it off the menu?">
          <p>Nobody can order it any more. Old orders keep it.</p>
          <button type="button" class="plain" data-a="drop-sure" onclick={() => run('drop', () => drop(account, n, d!))}>
            Take it off
          </button>
          <button type="button" class="plain" onclick={() => (sure = '')}>Keep it</button>
        </div>
      {:else}
        <div class="row">
          {#if d !== null}<button type="button" class="plain" data-a="drop" onclick={() => (sure = 'drop')}>
              Take it off the menu
            </button>{/if}
          <button class="go" data-a="save" disabled={Boolean(busy) || (d !== null && same)}>
            {busy === 'save' ? 'One moment' : d === null ? 'Put it on the menu' : 'Save'}
          </button>
        </div>
      {/if}
    </div>
  </form>
</Sheet>

<style>
  form {
    display: grid;
  }
  .photo {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding-bottom: 8px;
    background: #f1f6f8;
  }
  .photo > img {
    width: 100%;
    aspect-ratio: 4 / 3;
    max-height: 300px;
    background: var(--ice);
    object-fit: cover;
  }
  .ways {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    padding: 0 14px;
  }
  .ways .plain {
    background: #fff;
    cursor: pointer;
  }
  .ways .plain:hover,
  .ways [aria-expanded='true'] {
    background: #dfe9ee;
  }
  .ways label:focus-within {
    outline: 3px solid var(--ink);
    outline-offset: 2px;
  }
  .seek {
    height: 42px;
    margin: 0 14px;
    padding: 0 12px;
    border: 0;
    border-radius: 10px;
    background: #fff;
  }
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(76px, 1fr));
    gap: 4px;
    height: 250px;
    padding: 0 14px;
    align-content: start;
  }
  li button {
    display: block;
    width: 100%;
  }
  li img {
    width: 100%;
    height: auto;
    aspect-ratio: 1;
    border-radius: 7px;
    background: #dfe9ee;
    object-fit: cover;
  }
  li button:hover img,
  li [aria-pressed='true'] img {
    box-shadow: 0 0 0 3px var(--go);
  }
  .none {
    grid-column: 1 / -1;
    color: var(--soft);
  }
  .off {
    align-self: start;
    min-height: 36px;
    padding: 0 14px;
    color: var(--soft);
    font-size: 15px;
    text-decoration: underline;
    text-underline-offset: 4px;
  }
  .photo .hint {
    padding: 2px 14px 6px;
  }
  .hint {
    color: var(--soft);
    font-size: 15px;
  }
  .hint b {
    color: var(--ink);
    font-weight: 600;
  }

  .what {
    display: grid;
    align-content: start;
    gap: 13px;
    padding: 16px 16px max(18px, env(safe-area-inset-bottom));
  }
  .head {
    display: flex;
    align-items: start;
    justify-content: space-between;
    gap: 10px;
  }
  h2 {
    padding-top: 6px;
    overflow-wrap: anywhere;
    font-size: 27px;
    letter-spacing: -0.03em;
  }
  .close {
    display: grid;
    flex: none;
    place-items: center;
    width: 44px;
    height: 44px;
    margin: -2px -8px 0 0;
    border-radius: 11px;
  }
  .close:hover {
    background: var(--ice);
  }
  .two {
    display: grid;
    grid-template-columns: 1fr 1fr;
    align-items: end;
    gap: 12px;
  }
  fieldset {
    margin: 0;
    padding: 0;
    border: 0;
  }
  legend {
    padding: 0;
    color: var(--soft);
    font-size: 15px;
  }
  .extra {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 84px 38px;
    gap: 6px;
    padding-top: 6px;
  }
  .extra input {
    width: 100%;
    height: 42px;
    padding: 0 11px;
    border: 1.5px solid var(--faint);
    border-radius: 10px;
  }
  .extra button {
    display: grid;
    place-items: center;
    border-radius: 10px;
    color: var(--soft);
  }
  .extra button:hover {
    background: var(--ice);
    color: var(--ink);
  }
  .more {
    display: flex;
    align-items: center;
    gap: 7px;
    min-height: 42px;
    font-weight: 600;
  }
  .more:hover {
    color: var(--go-deep);
  }
  .wrong {
    color: var(--stop);
    font-weight: 600;
  }
  .row {
    display: grid;
    grid-auto-columns: 1fr;
    grid-auto-flow: column;
    gap: 8px;
    padding-top: 4px;
  }
  .row .plain,
  .row .go {
    min-height: 50px;
    text-align: center;
  }
  .sure {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    padding: 12px;
    border-radius: 13px;
    background: var(--go-pale);
  }
  .sure p {
    grid-column: 1 / -1;
    font-weight: 600;
  }
  .sure .plain {
    background: #fff;
  }
  @media (min-width: 760px) {
    form {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr);
      min-height: 100%;
    }
    .photo > img {
      max-height: none;
    }
    .what {
      padding: 20px 24px 24px;
    }
  }
</style>
