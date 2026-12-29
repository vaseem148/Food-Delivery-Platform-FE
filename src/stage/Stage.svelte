<script lang="ts">
  import { onMount } from 'svelte';
  import { fade, fly } from 'svelte/transition';
  import City from '../city/City.svelte';
  import { Eye, type Shot } from '../city/director.ts';
  import { Grip } from '../city/grip.ts';
  import { Crowd } from '../city/crowd.ts';
  import { floorAt, middle, type Point } from '../city/plan.ts';
  import type { Picture, Scene } from '../city/scene.ts';
  import { carried, shotFor, towerShot, type Band } from '../city/shots.ts';
  import { Follow, type Place } from '../lib/follow.ts';
  import type { Pace } from '../lib/types.ts';
  import { clock, plural, storey } from '../lib/words.ts';
  import Mark from '../ui/Mark.svelte';
  import Look from '../web/Look.svelte';
  import Phone from './Phone.svelte';
  import Scan from './Scan.svelte';
  import Split from './Split.svelte';
  import { people, staging as stage, type Who } from './state.svelte.ts';
  import Trouble from './Trouble.svelte';
  import Wires from './Wires.svelte';

  onMount(() => {
    void stage.start();
    const beat = setInterval(() => (now = stage.link?.now ?? 0), 200);
    return () => clearInterval(beat);
  });
  $effect(() => stage.follow());

  // ---- where things are ------------------------------------------------------------------------------------------------------------

  let [wide, tall] = $state([1440, 900]);
  const small = $derived(wide < 1160);
  let tab = $state<'city' | Who>('city');
  const scale = $derived(Math.min(1.45, (wide * 0.6 - 50) / 1080, (tall - 140) / 700));
  const inner = $derived(Math.max(600, Math.min(780, (tall - 150) / scale - 26)));
  const phones = $derived(small ? 0 : 1080 * scale + 28 + 24);
  let trouble = $state(false);
  /** How high the table and the buttons below it are, and where they begin. */
  let low = $state(290);
  /** The table alone, and the menu that opens over it. */
  let [table, menuTall] = $state([0, 0]);
  const edge = $derived(tall - low - (small ? 70 : 14) - (trouble ? Math.max(0, menuTall - table) : 0));
  const above = $derived(small ? 134 : 146);
  /** The city is only seen between the header and the table, so this is where it has to happen. */
  const band = $derived<Band>(edge > above + 90 ? [above / tall, (edge - 14) / tall] : [0.16, 0.6]);
  let lift = -1;
  let scan = $state<Who | null>(null);

  // ---- the city ---------------------------------------------------------------------------------------------------------------------

  let now = $state(0);
  let place = $state.raw<Place | null>(null);
  let free = $state(false);
  const grip = new Grip();
  let bag: ReturnType<typeof carried> | null = null;
  const follow = new Follow();
  let eye: Eye | null = null;
  let scene: Scene | null = null;
  let [routeName, chosen] = ['', ''];
  const crowd = new Crowd();
  let tags = $state.raw<{ id: string; text: string; more: string; x: number; y: number; hot: boolean; left?: boolean }[]>([]);
  let raws = $state.raw<{ x: number; y: number; age: number }[]>([]);
  const heard: { at: Point; when: number }[] = [];

  const { mine, menu } = $derived({ mine: stage.mine, menu: stage.menu });
  const running = $derived(mine && mine.stage !== 'done' && mine.stage !== 'off');
  const track = $derived(stage.link?.track && mine && running && stage.link.track.order === mine.id ? stage.link.track : null);
  let lastRaw: Point | null = null;

  const shotNow = (time: number): Shot => {
    const plan = stage.plan!;
    const { look } = stage;
    if (look) {
      const door = plan.doors[look.door];
      return towerShot(plan, door, 0, floorAt(plan, door, look.floor), time, 1, band, 0.5 - lift / 2);
    }
    if (mine && (running || now - (mine.done ?? 0) < 240_000)) {
      const ahead = track ? follow.route.heading((place?.done ?? 0) + 40, 70) : 0;
      return shotFor({ plan, order: mine, place, ahead, time, size: 1, band, centre: 0.5 - lift / 2 });
    }
    return { target: [130, -40, 0], away: 2050, pitch: 0.6, heading: 0.95 + Math.sin(time * 0.045) * 0.55 };
  };

  const picture = (dt: number, time: number): Picture | null => {
    const { link, plan } = stage;
    if (!link || !plan) return null;
    const city = link.now;
    place = track ? follow.step(track, city, link.speed, dt) : null;
    const name = track ? follow.name : '';
    if (scene && name !== routeName) [routeName] = [name, scene.setRoute(track ? follow.route.points : [])];
    const goal = stage.look ?? (mine && mine.stage !== 'off' ? mine : null);
    const door = goal ? `${goal.door} ${goal.floor}` : '';
    if (scene && door !== chosen) {
      chosen = door;
      scene.choose(goal ? plan.doors[goal.door] : undefined, goal?.floor);
    }
    if (track?.raw && track.raw !== lastRaw) {
      lastRaw = track.raw;
      heard.push({ at: track.raw, when: time });
      if (heard.length > 14) heard.shift();
    }
    const rise = 1 - band[0] - band[1];
    if (lift === -1) lift = rise;
    else if (!free) lift += (rise - lift) * (1 - Math.exp(-dt * 1.4));
    const shot = (free && grip.shot) || shotNow(time);
    eye ??= new Eye({ ...shot, away: 5200, pitch: 0.95 });
    bag = place && mine ? carried(plan, mine, place, eye.now.away, 3) : null;
    const hour = (city / 3_600_000) % 24;
    // What is free of phones is the picture; the rest of the city goes on behind them.
    const shift: [number, number] = [-phones / wide, lift];
    return {
      camera: { ...eye.step(shot, dt, free ? 9 : mine?.stage === 'riding' ? 2 : 1.25), shift },
      hour,
      time,
      scooters: crowd.draw(link.trips.values(), city, hour > 18.5 || hour < 6, running ? stage.view?.follows : null),
      done: place?.done ?? 0,
      ...bag,
    };
  };

  const drawn = () => {
    const { plan } = stage;
    if (!scene || !plan) return;
    const next: typeof tags = [];
    const add = (id: string, text: string, more: string, p: Point, z: number, hot = false) => {
      const at = scene!.spot([p[0], p[1], z]);
      const top = (small ? 60 : 72) + (more ? 60 : 44);
      if (at && at.x > 20 && at.x < wide - phones - 20 && at.y > top && at.y < edge)
        next.push({ id, text, more, x: at.x, y: at.y, hot });
    };
    const { look } = stage;
    if (look) {
      const door = plan.doors[look.door];
      add(
        'door',
        door.name,
        `Floor ${look.floor}`,
        middle(plan.buildings[door.building]?.ring ?? [door.wall]),
        floorAt(plan, door, look.floor),
        true,
      );
    } else if (mine && mine.stage !== 'off') {
      const door = plan.doors[mine.door];
      const home = middle(plan.buildings[door.building]?.ring ?? [door.wall]);
      if (running && ['placed', 'cooking', 'ready'].includes(mine.stage))
        add('shop', menu[mine.shop].name, '', plan.nodes[plan.kitchens[mine.shop].node], 0);
      if (mine.stage !== 'climbing' && mine.stage !== 'door')
        add('door', door.name, `Floor ${mine.floor}`, home, floorAt(plan, door, mine.floor), true);
      if (place && bag && mine.rider) {
        const [x, y, z] = bag.mine.at;
        const inside = mine.stage === 'climbing' || mine.stage === 'door';
        const more = inside ? storey(track?.floor ?? 0) : place.guess ? 'no network, position estimated' : '';
        add('rider', mine.rider, more, [x, y], Math.max(6, z + 2));
      }
    }
    // At the counter the rider and the kitchen are the same spot: one of them speaks to the left.
    const [at, rider] = [next.find(({ id }) => id === 'shop'), next.find(({ id }) => id === 'rider')];
    if (at && rider && Math.abs(at.x - rider.x) < 150 && Math.abs(at.y - rider.y) < 40) at.left = true;
    tags = next;
    const time = performance.now() / 1000;
    raws =
      stage.raw && track && mine?.stage === 'riding'
        ? heard.flatMap(({ at, when }) => {
            const spot = scene!.spot([at[0], at[1], 0]);
            return spot && spot.y < edge && time - when < 5 && (small || spot.x < wide - phones)
              ? [{ x: spot.x, y: spot.y, age: (time - when) / 5 }]
              : [];
          })
        : [];
  };

  // ---- looking around ----------------------------------------------------------------------------------------------------------------

  const held = (moved: boolean) => moved && (free = true);
  const letGo = () => ([free, grip.shot] = [false, null]);
  const sites = $derived([
    { site: 'order', name: wide < 345 ? 'Order' : 'Order food' },
    { site: 'restaurant', name: 'Restaurant' },
    { site: 'rider', name: 'Rider' },
    { site: 'admin', name: 'Admin' },
  ]);

  // ---- the clock -----------------------------------------------------------------------------------------------------------------------

  const paces: { name: string; pace: Pace; says: string }[] = [
    { name: 'Story', pace: 'story', says: 'Quick while the food cooks, slow when somebody has to decide' },
    { name: '1×', pace: { times: 1 }, says: 'Real time' },
    { name: '5×', pace: { times: 5 }, says: 'Five times as fast' },
    { name: '20×', pace: { times: 20 }, says: 'Twenty times as fast' },
  ];
  const samePace = (a: Pace, b: Pace) => JSON.stringify(a) === JSON.stringify(b);
  const again = () => {
    stage.link!.wish({ again: true });
    for (const { who } of people) stage.setAuto(who, true);
    stage.tell('eat', { luqma: 'again' });
    letGo();
  };
  const shut = (event: KeyboardEvent) => {
    if (event.key === 'Escape') trouble = false;
  };
</script>

<svelte:window bind:innerWidth={wide} bind:innerHeight={tall} onkeydown={shut} />

<main class={{ small }}>
  {#if stage.plan && stage.link && stage.keys}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
      class={['city', { off: small && tab !== 'city' }]}
      onpointerdown={(event) => {
        grip.down(event);
        trouble = false;
      }}
      onpointermove={(event) => held(grip.move(event, eye?.now, tall))}
      onpointerup={(event) => grip.up(event)}
      onpointercancel={(event) => grip.up(event)}
      oncontextmenu={(event) => event.preventDefault()}
      onwheel={(event) => held(grip.wheel(event, eye?.now))}
    >
      <City
        plan={stage.plan}
        {picture}
        shown={drawn}
        ready={(s) => (scene = s)}
        label="Dubai Marina as a model, with every rider of the evening"
      />
      {#each raws as dot, i (i)}<i class="raw" style:translate="{dot.x}px {dot.y}px" style:opacity={1 - dot.age}></i>{/each}
      {#each tags as tag (tag.id)}
        <p class={['tag', { hot: tag.hot, left: tag.left }]} style:transform="translate({tag.x}px, {tag.y}px)">
          <span>
            <b>{tag.text}</b>{#if tag.more}<small class="num">{tag.more}</small>{/if}
          </span>
        </p>
      {/each}
    </div>

    <header>
      <Mark size={30} />
      <h1>Luqma</h1>
      <p>
        <b class="num">{clock(now)}</b>
        {now ? 'in Dubai Marina' : 'Dubai Marina'}{#if wide > 1340 && stage.view}, {plural(stage.view.cooking, 'order')} in the kitchens,
          {stage.view.riding} on the road{/if}
      </p>
    </header>

    <nav class={['sites', { off: small && tab !== 'city' }]} aria-label="The four websites">
      {#if wide >= 410}<p>{small ? 'Sign in:' : 'The websites, each with its own login'}</p>{/if}
      {#each sites as { site, name } (site)}<a href="/{site}" target="luqma-{site}">{name}</a>{/each}
    </nav>

    {#if !small && !mine}
      <p class="intro" transition:fade>
        One order, seen by three people. Each phone runs its own app with its own line to the server. They play by themselves;
        touch one and it is yours.
      </p>
    {/if}

    <div
      class={['low', { off: small && tab !== 'city' }]}
      bind:clientHeight={low}
      style:width={small ? undefined : `${Math.min(500, wide - phones - 44)}px`}
    >
      {#if free}<button class="back" in:fade={{ duration: 120 }} onclick={letGo}> Follow the order again </button>{/if}
      <section class="facts" bind:clientHeight={table}>
        {#if stage.view?.money.length}<Split moves={stage.view.money} />{:else}<Wires
            rows={small ? 3 : tall < 800 ? 4 : 5}
          />{/if}
      </section>
      <div class="tools">
        <div class="pace" role="radiogroup" aria-label="How fast the evening goes">
          {#each paces as { name, pace, says } (name)}
            <button
              role="radio"
              aria-checked={samePace(stage.link.pace, pace)}
              title={says}
              onclick={() => stage.link!.wish({ pace })}
            >
              {name}
            </button>
          {/each}
        </div>
        <button class="tool" aria-expanded={trouble} onclick={() => (trouble = !trouble)}>Make trouble</button>
      </div>
      <div class="look"><Look {grip} now={() => eye?.now} held={() => (free = true)} /></div>
      {#if trouble}
        <div class="trouble" bind:clientHeight={menuTall} transition:fly={{ y: 14, duration: 180 }}>
          <Trouble />
          <p>
            <label><input type="checkbox" bind:checked={stage.raw} /> Crosses: what the rider's phone reports</label>
            <button onclick={again}>Begin the evening again</button>
          </p>
        </div>
      {/if}
      <p class="source">
        Map © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors. Restaurants
        and orders are made up.
      </p>
    </div>

    <div class="phones" style:right={small ? undefined : '24px'}>
      {#each people as { who, name } (who)}
        <div class={{ off: small && tab !== who }}>
          <Phone {who} {name} {scale} height={inner} {now} bare={small} scan={() => (scan = who)} />
        </div>
      {/each}
    </div>

    {#if small}
      <nav class="which" aria-label="Which app">
        {#each [{ who: 'city' as const, name: 'City' }, ...people] as one (one.who)}
          <button aria-current={tab === one.who ? 'page' : undefined} onclick={() => (tab = one.who)}>
            {one.name}{#if one.who !== 'city'}<small>{stage.auto[one.who] ? 'by itself' : 'you'}</small>{:else}<small class="num">
                {clock(now)}
              </small>{/if}
          </button>
        {/each}
      </nav>
    {/if}
    {#if scan}{#key scan}<Scan who={scan} close={() => (scan = null)} />{/key}{/if}
  {:else}
    <div class="wait" aria-busy="true">
      <Mark size={52} />
      <p>{stage.trouble || 'Building the city'}</p>
    </div>
  {/if}
</main>

<style>
  main {
    --glass: #fffffff7;
    position: relative;
    height: 100%;
    overflow: hidden;
    background: #d5dfe5;
  }
  .city {
    position: absolute;
    inset: 0;
    overflow: hidden;
    cursor: grab;
    touch-action: none;
  }
  .city:active {
    cursor: grabbing;
  }
  .off {
    visibility: hidden;
  }

  header {
    position: absolute;
    top: 22px;
    left: 24px;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 9px 16px 9px 10px;
    border-radius: 14px;
    background: var(--glass);
  }
  h1 {
    font-size: 25px;
    letter-spacing: -0.03em;
  }
  header p {
    padding-left: 12px;
    border-left: 1px solid var(--line);
    color: var(--soft);
    overflow: hidden;
    font-size: 14.5px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  header b {
    color: var(--ink);
    font-size: 16px;
    font-weight: 600;
  }
  .sites {
    position: absolute;
    top: 22px;
    right: 24px;
    display: flex;
    align-items: center;
    gap: 6px;
    height: 48px;
    padding: 0 5px 0 16px;
    border-radius: 14px;
    background: var(--glass);
    font-weight: 600;
  }
  .sites p {
    padding-right: 8px;
  }
  .sites a {
    display: flex;
    align-items: center;
    height: 38px;
    padding: 0 14px;
    border-radius: 10px;
    background: var(--ink);
    color: #fff;
    text-decoration: none;
    white-space: nowrap;
  }
  .sites a:hover {
    background: var(--go);
    color: var(--ink);
  }
  .intro {
    position: absolute;
    top: 88px;
    left: 24px;
    width: min(400px, 36vw);
    padding: 12px 16px;
    border-radius: 14px;
    background: var(--glass);
    font-size: 16.5px;
  }

  .tag {
    position: absolute;
    top: 0;
    left: 0;
    pointer-events: none;
  }
  .tag span {
    position: absolute;
    bottom: 16px;
    left: 0;
    padding: 5px 10px 6px;
    border-radius: 9px 9px 9px 0;
    background: #fff;
    box-shadow: 0 4px 16px #0b1b2633;
    line-height: 1.15;
    white-space: nowrap;
  }
  .tag::before {
    position: absolute;
    bottom: 0;
    left: 0;
    width: 2px;
    height: 18px;
    background: #fff;
    content: '';
  }
  .tag b {
    display: block;
    font: 600 15px var(--show);
  }
  .tag small {
    color: var(--soft);
    font-size: 13.5px;
  }
  .left span {
    right: -2px;
    left: auto;
    border-radius: 9px 9px 0;
  }
  .hot span,
  .hot::before {
    background: var(--go);
  }
  .hot small {
    color: var(--ink);
  }
  .raw {
    position: absolute;
    top: -6px;
    left: -6px;
    width: 12px;
    height: 12px;
    rotate: 45deg;
    background:
      linear-gradient(#fff 0 0) center / 2.5px 100% no-repeat,
      linear-gradient(#fff 0 0) center / 100% 2.5px no-repeat;
    filter: drop-shadow(0 0 1px #0b1b26);
    pointer-events: none;
  }

  .low {
    position: absolute;
    bottom: 14px;
    left: 24px;
    display: grid;
    grid-template: 'back back' 'facts facts' 'tools look' 'source source' / 1fr auto;
    gap: 8px;
  }
  .facts {
    grid-area: facts;
    container-type: inline-size;
    padding: 12px 14px 10px;
    border-radius: 14px;
    background: var(--glass);
  }
  .back {
    grid-area: back;
    place-self: end start;
    padding: 9px 14px;
    border-radius: 11px;
    background: var(--ink);
    color: #fff;
    font-weight: 600;
  }
  .tools {
    display: flex;
    flex-wrap: wrap;
    grid-area: tools;
    gap: 8px;
  }
  .pace {
    display: flex;
    overflow: hidden;
    border-radius: 11px;
    background: var(--glass);
  }
  .pace button {
    min-width: 44px;
    height: 42px;
    padding: 0 12px;
    font-weight: 600;
    text-align: center;
  }
  .pace [aria-checked='true'] {
    background: var(--ink);
    color: #fff;
  }
  .pace button:focus-visible {
    outline-offset: -4px;
  }
  .tool {
    height: 42px;
    padding: 0 16px;
    border-radius: 11px;
    background: var(--glass);
    font-weight: 600;
  }
  .tool[aria-expanded='true'] {
    background: var(--go);
  }
  .look {
    grid-area: look;
    align-self: start;
  }
  .trouble {
    position: absolute;
    z-index: 4;
    inset: auto 0 0;
    container-type: inline-size;
    grid-area: facts;
    overflow-y: auto;
    max-height: calc(100dvh - 110px);
    border-radius: 14px;
    background: #fff;
    box-shadow: 0 18px 50px #0b1b2640;
  }
  .trouble > p {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 10px 14px;
    background: var(--ice);
    font-size: 14px;
  }
  .trouble label {
    display: flex;
    align-items: center;
    gap: 7px;
  }
  .trouble input {
    width: 17px;
    height: 17px;
    accent-color: var(--ink);
  }
  .trouble p button {
    padding: 4px 0;
    font-weight: 600;
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .source {
    grid-area: source;
    width: fit-content;
    padding: 2px 8px;
    border-radius: 6px;
    background: var(--glass);
    color: #243b49;
    font-size: 12.5px;
  }
  .source a {
    color: inherit;
  }

  .phones {
    position: absolute;
    top: calc(50% + 28px);
    display: flex;
    gap: 14px;
    transform: translateY(-50%);
  }

  .wait {
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 16px;
    height: 100%;
    background: var(--ice);
    color: var(--soft);
  }

  /* On a phone there is one app at a time. */
  .small header {
    top: max(10px, env(safe-area-inset-top));
    left: 10px;
    max-width: calc(100% - 20px);
  }
  .small .low {
    right: 10px;
    bottom: calc(70px + env(safe-area-inset-bottom));
    left: 10px;
    grid-template-areas: 'back look' 'facts facts' 'tools tools' 'source source';
  }
  .small .trouble {
    max-height: calc(100dvh - 216px);
  }
  /* One below the other, where the screen is high enough. */
  .small .look {
    width: 42px;
  }
  @media (max-height: 520px) {
    .small .look {
      width: auto;
    }
  }
  .small .source {
    font-size: 12px;
  }
  .small .phones {
    inset: 0 0 calc(60px + env(safe-area-inset-bottom));
    display: block;
    transform: none;
    pointer-events: none;
  }
  .small .phones > div {
    position: absolute;
    inset: 0;
    pointer-events: auto;
  }
  .small .phones > .off {
    pointer-events: none;
  }
  .small .sites {
    top: calc(max(10px, env(safe-area-inset-top)) + 58px);
    right: auto;
    left: 10px;
    height: 44px;
    padding: 0 4px 0 12px;
    font-size: 15px;
  }
  .small .sites p {
    padding-right: 2px;
  }
  .small .sites a {
    height: 36px;
    padding: 0 10px;
  }
  /* There is only room for the four names. */
  .small .sites:not(:has(p)) {
    gap: 4px;
    padding: 0 4px;
  }
  .which {
    position: absolute;
    inset: auto 0 0;
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    padding-bottom: env(safe-area-inset-bottom);
    background: var(--ink);
    color: #b9c9d3;
  }
  .which button {
    height: 60px;
    border-top: 3px solid transparent;
    font: 600 clamp(13px, 4vw, 15px) var(--show);
    text-align: center;
  }
  .which small {
    display: block;
    color: #93a7b3;
    font: 13px var(--text);
  }
  .which [aria-current] {
    border-top-color: var(--go);
    color: #fff;
  }
</style>
