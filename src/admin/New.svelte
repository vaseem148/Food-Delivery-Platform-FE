<script lang="ts">
  import Icon from '../ui/Icon.svelte';
  import Towers from '../web/Towers.svelte';
  import type { Where } from '../web/where.svelte.ts';
  import { office as app, type Key } from './state.svelte.ts';
  import { idOf } from './words.ts';

  const { where }: { where: Where } = $props();
  const plan = $derived(app.plan!);
  let [name, food, about, tower] = $state(['', '', '', '']);
  let [share, cooks] = $state([18, 6]);
  // As long as nobody has written something else, the ID comes from the name, and the place from the tower.
  let own = $state<{ id: string | null; place: string | null }>({ id: null, place: null });
  let chosen = $state<{ door: number; floor: number } | null>(null);
  const id = $derived(own.id ?? idOf(name));
  const place = $derived(own.place ?? (chosen ? plan.doors[chosen.door].name : ''));
  const taken = $derived(app.entries!.some(({ shop }) => shop.id === id));

  let writing = $state(false);
  const found = $derived.by(() => {
    const words = tower.trim().toLowerCase();
    if (!writing || !words) return [];
    const all = plan.doors.map((door, i) => ({ name: door.name, i }));
    return all.filter(({ name }) => name.toLowerCase().includes(words)).slice(0, 6);
  });
  const take = (door: number) => ([chosen, writing] = [{ door, floor: 0 }, false]);
  // Somebody has clicked a tower on the map.
  $effect(() => {
    if (chosen) tower = plan.doors[chosen.door].name;
  });

  let [busy, wrong] = $state([false, '']);
  const open = async (event: SubmitEvent) => {
    event.preventDefault();
    if (busy) return;
    if (!chosen) {
      wrong = 'Which tower is it in? Click it on the map.';
      return;
    }
    [busy, wrong] = [true, ''];
    const said = await app.tell<Key>('shops', { id, name, food, place, about, cooks, share, door: chosen.door });
    busy = false;
    if (typeof said === 'string') wrong = said;
    else {
      app.key = said;
      where.go('restaurants', said.id);
    }
  };
</script>

<main>
  <form class="scroll" onsubmit={open}>
    <a class="up" href={where.to('restaurants')} onclick={where.follow}><Icon name="back" size={18} />All restaurants</a>
    <h1>A new restaurant</h1>
    <p class="line">It gets an ID and a first password, and you hand them over. The menu is up to them, or to you.</p>

    <label class="field">
      Name
      <!-- svelte-ignore a11y_autofocus -->
      <input bind:value={name} required maxlength="40" placeholder="Zaatar House" name="name" autofocus />
    </label>
    <label class="field">
      ID for signing in
      <input
        value={id}
        oninput={(event) => (own.id = event.currentTarget.value || null)}
        required
        minlength="3"
        maxlength="30"
        autocapitalize="none"
        spellcheck="false"
        placeholder="zaatar-house"
        name="id"
      />
    </label>
    {#if taken}<p class="taken">Another restaurant has this ID. Add the street, or a number.</p>{/if}
    <label class="field">
      What they cook
      <input bind:value={food} required maxlength="40" placeholder="Lebanese bakery" name="food" />
    </label>
    <div class="tower">
      <label class="field">
        Which tower it is in
        <input
          bind:value={tower}
          required
          autocomplete="off"
          placeholder="Click it on the map, or type"
          name="tower"
          oninput={() => ([writing, chosen] = [true, null])}
        />
      </label>
      {#if found.length}
        <ul>
          {#each found as one (one.i)}<li><button type="button" onclick={() => take(one.i)}>{one.name}</button></li>{/each}
        </ul>
      {/if}
    </div>
    <label class="field">
      How customers know the place
      <input
        value={place}
        oninput={(event) => (own.place = event.currentTarget.value || null)}
        required
        maxlength="40"
        placeholder="Marina Walk"
        name="place"
      />
    </label>
    <label class="field">
      One sentence for customers
      <textarea
        bind:value={about}
        rows="2"
        maxlength="140"
        placeholder="Flatbread from a stone oven, from six in the morning"
        name="about"></textarea>
    </label>
    <div class="two">
      <label class="field">
        Our share, in percent
        <input type="number" bind:value={share} required min="0" max="50" step="1" name="share" />
      </label>
      <label class="field">
        Dishes at a time
        <input type="number" bind:value={cooks} required min="1" max="20" step="1" name="cooks" />
      </label>
    </div>
    {#if wrong}<p class="wrong" role="alert">{wrong}</p>{/if}
    <button class="go" data-a="open-shop" disabled={busy || taken}>{busy ? 'One moment' : 'Open the restaurant'}</button>
  </form>
  <section aria-label="Where it is">
    <Towers
      {plan}
      now={() => app.link?.now ?? 0}
      bind:chosen
      name={name.trim() || 'The new one'}
      label="The towers of Dubai Marina. Click the one with the restaurant"
      how="Click the tower. Drag to move, scroll to come nearer, drag with the right button to turn."
    />
  </section>
</main>

<style>
  main {
    display: grid;
    grid-template-columns: clamp(360px, 33vw, 460px) minmax(0, 1fr);
    min-height: 0;
  }
  form {
    display: grid;
    align-content: start;
    gap: 13px;
    min-height: 0;
    padding: 20px 26px 34px;
    background: var(--paper);
  }
  .up {
    display: flex;
    align-items: center;
    gap: 4px;
    width: fit-content;
    min-height: 34px;
    margin-left: -5px;
    color: var(--soft);
    font-weight: 600;
    text-decoration: none;
  }
  .up:hover {
    color: var(--ink);
  }
  h1 {
    font-size: 38px;
    letter-spacing: -0.045em;
    line-height: 1;
  }
  .line {
    padding-bottom: 6px;
    color: var(--soft);
    font-size: 16.5px;
  }
  .taken,
  .wrong {
    color: var(--stop);
    font-weight: 600;
  }
  .taken {
    margin-top: -7px;
    font-size: 15px;
  }
  .tower {
    position: relative;
  }
  ul {
    position: absolute;
    z-index: 3;
    top: calc(100% + 4px);
    right: 0;
    left: 0;
    overflow: hidden;
    padding: 4px;
    border-radius: 12px;
    background: #fff;
    box-shadow: 0 14px 40px #0b1b2638;
  }
  li button {
    width: 100%;
    height: 42px;
    padding: 0 11px;
    border-radius: 9px;
  }
  li button:hover,
  li button:focus-visible {
    background: var(--ice);
  }
  .two {
    display: grid;
    grid-template-columns: 1fr 1fr;
    align-items: end;
    gap: 12px;
  }
  .go {
    margin-top: 4px;
  }
  section {
    position: relative;
    overflow: hidden;
  }
  @media (max-width: 759px) {
    main {
      grid-template: 34vh minmax(0, 1fr) / minmax(0, 1fr);
    }
    section {
      grid-row: 1;
    }
    form {
      padding: 14px 16px 30px;
    }
    h1 {
      font-size: 32px;
    }
  }
</style>
