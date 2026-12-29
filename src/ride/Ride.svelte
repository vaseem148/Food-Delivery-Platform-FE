<script lang="ts">
  import { onMount, type Snippet } from 'svelte';
  import { fade, fly } from 'svelte/transition';
  import City from '../city/City.svelte';
  import { Eye, type Shot } from '../city/director.ts';
  import { floorAt, type Point } from '../city/plan.ts';
  import { quickest } from '../city/route.ts';
  import type { Picture, Scene } from '../city/scene.ts';
  import { carried, clearPitch, drift, towerShot, wayShot, type Band } from '../city/shots.ts';
  import { Follow, Way, type Place } from '../lib/follow.ts';
  import { ring } from '../lib/ring.ts';
  import { embedded } from '../lib/shared.ts';
  import { aed, clock, metres, minutesLeft, money, plural, rest, storey } from '../lib/words.ts';
  import Icon from '../ui/Icon.svelte';
  import Mark from '../ui/Mark.svelte';
  import type { Account } from '../web/account.svelte.ts';
  import { apart, type Name } from '../web/apart.ts';
  import { riding as app } from './state.svelte.ts';
  import { turnsOf, type Turn } from './turns.ts';

  /** On the website there is an account, and between two rides the ways to the other pages. */
  const { account = null, foot }: { account?: Account | null; foot?: Snippet } = $props();

  // In a holder the phone often lies on its side. Then the map is next to the panel.
  const lying = matchMedia('(orientation: landscape)');

  onMount(() => {
    if (!app.link) void app.start(account);
    if (embedded) void import('../auto/ride.ts').then(({ begin }) => begin(app));
    // Without a map there is still a distance.
    const beat = setInterval(() => !scene && (done = track ? track.long - track.left : 0), 500);
    return () => clearInterval(beat);
  });

  const { view, job, offer, track } = $derived({ view: app.view, job: app.job, offer: app.offer, track: app.track });
  const shop = $derived(app.menu[(job ?? offer)?.shop ?? 0]);
  const door = $derived(app.plan?.doors[(job ?? offer)?.door ?? 0]);
  const toDoor = $derived(job && !['cooking', 'ready'].includes(job.stage));
  const inTower = $derived(job?.stage === 'climbing' || job?.stage === 'door');

  // ---- the map ---------------------------------------------------------------------------------------------------------------------

  const follow = new Follow();
  let eye: Eye | null = null;
  let scene: Scene | null = null;
  let [routeName, chosen] = ['', ''];
  let turns = $state.raw<Turn[]>([]);
  let done = $state(0);
  let marks = $state.raw<(Name & { text: string; to: boolean })[]>([]);
  // How high the screen is, the map, what lies on the map at its top, and the panel.
  let [tall, high, wide, bar, low] = $state([844, 664, 390, 92, 205]);
  let lift = 0;
  /** The way of an offer: `empty` metres to the kitchen, drawn in grey, and what comes after it in orange. */
  let whole: { points: Point[]; empty: number; framed: string; shot: Shot | null } | null = null;

  /** The part of the map that one can see. */
  const free = (): Band => {
    const top = (bar + 28) / high;
    const bottom = (lying.matches ? high - 28 : Math.min(high, tall - low) - 28) / high;
    return bottom - top > 0.12 ? [top, bottom] : [0.16, 0.6];
  };

  const shotOf = (place: Place | null, time: number): Shot => {
    const plan = app.plan!;
    if (door && inTower) {
      const [here, there] = [place?.floor ?? 0, job!.floor].map((floor) => floorAt(plan, door, floor));
      return towerShot(plan, door, here, there, time, 0.8, free(), 0.5 - lift / 2);
    }
    if (place && job) {
      const ahead = follow.route.at(place.done + 45);
      const heading = follow.route.heading(place.done + 14, 26);
      const pitch = clearPitch(plan, place.at, heading, 300, 0.78);
      return { target: [ahead[0], ahead[1], 0], drift: drift(place), away: 300, pitch, heading };
    }
    if (offer && whole && door) {
      const [top, bottom] = free();
      const framed = [top, bottom, wide].join();
      if (whole.framed !== framed || !whole.shot) {
        const [x, y] = plan.nodes[plan.kitchens[offer.shop].node];
        const up = Math.atan2(door.wall[1] - y, door.wall[0] - x);
        // The names stand above their places.
        const shot = wayShot(whole.points, up, [top + 34 / high, bottom], wide / high);
        whole = { ...whole, framed, shot };
      }
      return whole.shot!;
    }
    return { target: [160, -60, 0], away: 1900, pitch: 0.95, heading: 0.9 + Math.sin(time * 0.03) * 0.5 };
  };
  const picture = (dt: number, time: number): Picture | null => {
    const { plan, link } = app;
    if (!plan || !link) return null;
    const place = track ? follow.step(track, link.now, link.speed, dt) : null;
    const name = track ? follow.name : offer && !job ? `offer ${offer.order}` : '';
    if (scene && name !== routeName) {
      routeName = name;
      turns = track ? turnsOf(plan, follow.route) : [];
      let points = track ? follow.route.points : [];
      if (offer && !job) {
        const kitchen = plan.kitchens[offer.shop].node;
        const there = quickest(plan, offer.node, kitchen);
        points = [...there, ...quickest(plan, kitchen, plan.doors[offer.door].node)];
        whole = { points: [...points, plan.doors[offer.door].wall], empty: new Way(there.flat()).long, framed: '', shot: null };
      }
      scene.setRoute(points);
    }
    const at = job ?? offer;
    const goal = at ? `${at.door} ${job?.floor ?? 0}` : '';
    if (scene && goal !== chosen) {
      chosen = goal;
      scene.choose(at ? plan.doors[at.door] : undefined, job?.floor);
    }
    done = place?.done ?? 0;
    const [top, bottom] = free();
    const middle = 1 - top - bottom;
    lift += ((inTower || offer ? middle : lying.matches ? 0 : -0.02) - lift) * (1 - Math.exp(-dt * 3));
    const shot = shotOf(place, time);
    eye ??= new Eye(shot);
    return {
      camera: {
        ...eye.step(shot, dt, job && !inTower ? 2.6 : 1.5),
        shift: [0, lift],
      },
      hour: 21,
      time,
      done: offer && !job ? (whole?.empty ?? 0) : done,
      ...(place && job && carried(plan, job, place, eye.now.away, 1.7)),
    };
  };
  // The places of an offer, on the map.
  const drawn = () => {
    const next: typeof marks = [];
    const long = (text: string) => text.length * 8 + 18;
    const add = (text: string, [x, y]: Point, to = false) => {
      const at = scene?.spot([x, y, 0]);
      if (at) next.push({ text, to, x: at.x, y: at.y, left: at.x + long(text) > wide, up: 9 });
    };
    if (offer && !job && app.plan && door) {
      if (whole && whole.empty > 260) add('You', whole.points[0]);
      add(shop.name, app.plan.nodes[app.plan.kitchens[offer.shop].node]);
      add(door.name, door.wall, true);
    } else if (!marks.length) return;
    marks = apart(next, ({ text }) => [long(text), 29]);
  };

  // ---- what to say ------------------------------------------------------------------------------------------------------------------

  const next = $derived.by(() => {
    if (!job || !track || inTower) return null;
    if (!toDoor && job.there) return null;
    const turn = turns.find((one) => one.at > done - 4);
    const left = track.long - done;
    if (!turn || turn.at > track.long - 25) return { icon: 'arrive' as const, far: left, text: toDoor ? door!.name : shop.name };
    return { icon: turn.icon, far: Math.max(0, turn.at - done), text: turn.street || 'the side street' };
  });
  // The city of the websites goes on at eleven, as soon as the last bag of the evening is home.
  const hour = $derived((app.now % 86_400_000) / 3_600_000);
  const late = $derived(Boolean(account) && (hour >= 23 || hour < 11));
  let paid = $state('');
  let last: { pay: number; stage: string; at: number } | null = null;
  $effect(() => {
    const at = app.link?.now ?? 0;
    if (job) last = { pay: job.pay + job.tip, stage: job.stage, at };
    else if (last) {
      // When it is earlier than before, the evening has begun again.
      if (at < last.at) app.wrong = '';
      else if (last.stage === 'door') {
        paid = aed(last.pay);
        setTimeout(() => (paid = ''), 6000);
      } else app.wrong = 'This order was called off. The next one comes soon.';
      last = null;
    }
  });
  const asked = $derived(job ? null : (offer?.order ?? null));
  $effect(() => {
    if (asked !== null) ring([659, 880, 1175], [180, 90, 180]);
  });
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'back'];
  const typed = (event: KeyboardEvent) => {
    if (job?.stage !== 'door') return;
    if (/^\d$/.test(event.key)) void app.type(event.key);
    if (event.key === 'Backspace') void app.type('back');
  };
</script>

<svelte:window onkeydown={typed} />

<main bind:clientHeight={tall}>
  {#if view && app.plan}
    <div class="map" bind:clientHeight={high} bind:clientWidth={wide}>
      <City
        plan={app.plan}
        {picture}
        shown={drawn}
        ready={(s) => (scene = s)}
        rate={30}
        sharp={1.4}
        shade={1024}
        label="Map: the way to go"
      />
      {#each marks as { text, x, y, to, left, up } (text)}
        <p class={['mark', { to, left }]} style:transform="translate({x}px, {y}px)" style:--up="{up}px"><span>{text}</span></p>
      {/each}
    </div>

    <div class="top" bind:clientHeight={bar}>
      {#if next}
        <div class="turn" aria-live="polite">
          <Icon name={next.icon} size={50} />
          <p><b class="num">{metres(next.far)}</b><span>{next.text}</span></p>
        </div>
      {:else if inTower && job}
        <div class="turn">
          <Icon name="lift" size={50} />
          <p>
            <b class="num">{storey(job.stage === 'door' ? job.floor : (track?.floor ?? 0))}</b>
            <span>{job.stage === 'door' ? `Flat ${job.inside?.flat}` : `up to ${job.floor}, ${door?.name}`}</span>
          </p>
        </div>
      {/if}
      {#if app.link && !app.link.open}
        <p class="strip" role="status" transition:fade={{ duration: 120 }}>
          <Icon name="nosignal" size={19} />No network. {app.kept
            ? `${plural(app.kept, 'position')} kept on this phone.`
            : 'Go on, nothing gets lost.'}
        </p>
      {:else if app.told}
        <p class="strip sent" role="status" transition:fade={{ duration: 120 }}><Icon name="check" size={19} />{app.told}</p>
      {/if}
    </div>

    <div class="panel" bind:clientHeight={low}>
      {#if offer && !job}
        <div in:fly={{ y: 80, duration: 240 }}>
          <h1 class="pay num">
            {aed(offer.pay + offer.tip)}{#if offer.tip}<small>with a tip of {money(offer.tip)}</small>{/if}
          </h1>
          <ol class="legs">
            <li><b>{shop.name}</b><span class="num">{metres(offer.to_kitchen)}</span></li>
            <li><b>{door?.name}</b><span class="num">{metres(offer.to_door)}</span></li>
          </ol>
          <button
            class="go take"
            data-a="take"
            disabled={app.pressed === 'take'}
            onclick={() => app.act('take', { order: offer.order })}
          >
            <i style:transform="scaleX({Math.max(0, Math.min(1, (offer.until - app.now) / (offer.until - offer.from)))})"></i>
            <span>Take it</span><span class="num">{rest(app.left(offer.until))}</span>
          </button>
          <button class="no" data-a="pass" onclick={() => app.act('pass', { order: offer.order })}>Not this one</button>
        </div>
      {:else if job?.stage === 'door'}
        <div in:fly={{ y: 80, duration: 240 }}>
          <div class="who">
            <h1>{job.inside?.name}, flat {job.inside?.flat}</h1>
            {#if job.inside?.note}<p>{job.inside.note}</p>{/if}
          </div>
          {#if job.says}
            <p class="ask">
              {job.inside?.name} says: <b class="num says">{String(job.says).padStart(4, '0').split('').join(' ')}</b>
            </p>
          {:else}<p class="ask">Ask for the four digits</p>{/if}
          <p class="digits num" aria-label="{app.digits.length} of 4 digits">
            {#each [0, 1, 2, 3] as i (i)}<span class={{ full: app.digits[i] }}>{app.digits[i] ?? ''}</span>{/each}
          </p>
          {#if app.wrong}<p class="wrong" role="alert">{app.wrong}</p>{/if}
          <div class="pad">
            {#each keys as key (key)}
              {#if key === ''}<span></span>
              {:else}
                <button class="num" data-a="key:{key}" aria-label={key === 'back' ? 'Delete' : key} onclick={() => app.type(key)}>
                  {#if key === 'back'}<Icon name="back" size={26} />{:else}{key}{/if}
                </button>
              {/if}
            {/each}
          </div>
        </div>
      {:else if job && toDoor}
        <div>
          <div class="who">
            <h1>{door?.name}, floor {job.floor}</h1>
            <p>{job.inside?.name}, flat {job.inside?.flat}</p>
          </div>
          {#if job.inside?.note}<p class="note"><Icon name="note" size={20} />{job.inside.note}</p>{/if}
          <p class="quiet">
            {inTower
              ? 'You are in the tower. The next button comes at the door.'
              : 'Put the phone in its holder. There is nothing to press on the way.'}
          </p>
        </div>
      {:else if job}
        <div>
          <div class="who">
            <h1>{shop.name}</h1>
            <p>Order <b class="num">{job.order}</b>, {plural(job.pieces, 'dish', 'dishes')}</p>
          </div>
          {#if job.there}
            <ul>
              {#each job.lines.filter((line) => line.plate !== 'gone') as line (line.dish)}<li>
                  <b class="num">{line.n}</b>{shop.dishes[line.dish].name}
                </li>{/each}
            </ul>
            {#if job.stage === 'ready'}
              <button
                class="go"
                data-a="picked"
                disabled={app.pressed === 'picked'}
                onclick={() => app.act('picked', { order: job.order })}
              >
                {app.pressed === 'picked' ? 'Will be sent' : 'I have the bag'}
              </button>
            {:else}
              <p class="quiet">
                {job.plan && job.plan > app.now
                  ? `The kitchen says ready at ${clock(job.plan)}, in ${plural(minutesLeft(job.plan - app.now), 'minute')}.`
                  : 'It should be ready any moment.'}
              </p>
            {/if}
          {:else}
            <p class="quiet">
              {job.stage === 'ready'
                ? 'The food is packed and waits for you.'
                : 'The food is still on the stove. You will be there in time.'}
            </p>
          {/if}
        </div>
      {:else}
        <div class="idle">
          {#if paid}<p class="paid" in:fly={{ y: 20 }}><Icon name="check" size={26} /><b class="num">{paid}</b> earned</p>{/if}
          <div class="who">
            <h1>{view.online ? (view.quiet ? 'Still there?' : 'Waiting for the next ride') : 'You are off duty'}</h1>
            <p>{view.name}, {clock(app.now)}</p>
          </div>
          {#if late}<p class="quiet">It is late. The kitchens go on at eleven in the morning.</p>{/if}
          {#if view.online && view.quiet}
            <p class="quiet">Two rides went to somebody else, because nobody pressed anything here.</p>
            <button class="go here" data-a="here" onclick={() => app.act('online', { on: true })}>I am here</button>
          {/if}
          <dl>
            <div>
              <dt>Rides</dt>
              <dd class="num">{view.trips}</dd>
            </div>
            <div>
              <dt>Earned</dt>
              <dd class="num">{aed(view.earned)}</dd>
            </div>
          </dl>
          <button class="duty" role="switch" aria-checked={view.online} onclick={() => app.act('online', { on: !view.online })}>
            {view.online ? 'Go off duty' : 'Go on duty'}
          </button>
          {@render foot?.()}
        </div>
      {/if}
      {#if app.wrong && job?.stage !== 'door'}<p class="wrong" role="alert">{app.wrong}</p>{/if}
    </div>
  {:else}
    <div class="wait" aria-busy="true">
      <Mark size={44} />
      <p>{app.trouble || (app.link?.late ? 'No network. This opens as soon as it is back.' : '')}</p>
    </div>
  {/if}
</main>

<style>
  main {
    position: relative;
    height: 100%;
    overflow: hidden;
    background: #07131b;
    color: #fff;
  }
  .map {
    position: absolute;
    inset: 0 0 180px;
  }
  .mark {
    position: absolute;
    top: 0;
    left: 0;
  }
  .mark span {
    position: absolute;
    bottom: var(--up);
    left: 0;
    padding: 3px 8px;
    border-radius: 7px 7px 7px 0;
    background: #fff;
    color: #0b1b26;
    font-size: 14px;
    font-weight: 600;
    white-space: nowrap;
  }
  .left span {
    right: -2px;
    left: auto;
    border-radius: 7px 7px 0;
  }
  .mark::before {
    position: absolute;
    bottom: 0;
    left: 0;
    width: 2px;
    height: calc(var(--up) + 3px);
    background: #fff;
    content: '';
  }
  .to span,
  .to::before {
    background: var(--go);
  }
  .top {
    position: absolute;
    inset: 0 0 auto;
  }
  .turn {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 14px 16px;
    padding-top: max(14px, env(safe-area-inset-top));
    background: #07131b;
  }
  .turn p {
    min-width: 0;
  }
  .turn b,
  .turn span {
    display: block;
  }
  .turn b {
    font-size: 36px;
    font-weight: 600;
    letter-spacing: -0.03em;
    line-height: 1;
  }
  .turn span {
    overflow: hidden;
    padding-top: 3px;
    color: #c4d3dc;
    font-size: 18px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .strip {
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 9px 16px;
    background: #ffd9ca;
    color: #0b1b26;
    font-size: 15px;
    font-weight: 600;
  }
  .sent {
    background: #dbe8ee;
  }
  .panel {
    position: absolute;
    inset: auto 0 0;
    min-height: 190px;
    padding: 18px 16px max(16px, env(safe-area-inset-bottom));
    border-radius: 20px 20px 0 0;
    background: #0f212c;
  }
  .panel .go {
    width: 100%;
    min-height: 68px;
    font-size: 21px;
  }
  .pay {
    font-size: 44px;
    font-weight: 600;
    letter-spacing: -0.035em;
    line-height: 1;
  }
  .pay small {
    display: block;
    padding-top: 5px;
    color: #a9bcc8;
    font: 16px var(--text);
    letter-spacing: 0;
  }
  .legs {
    padding: 14px 0 16px;
  }
  .legs li {
    position: relative;
    display: flex;
    justify-content: space-between;
    gap: 10px;
    padding: 5px 0 5px 24px;
    font-size: 17.5px;
  }
  .legs b {
    font-weight: 600;
  }
  .legs span {
    color: #c4d3dc;
    white-space: nowrap;
  }
  .legs li::before {
    position: absolute;
    top: 11px;
    left: 2px;
    width: 12px;
    height: 12px;
    border-radius: 3.5px;
    background: #fff;
    content: '';
  }
  .legs li:last-child::before {
    background: var(--go);
  }
  .legs li:first-child::after {
    position: absolute;
    top: 26px;
    left: 7px;
    width: 2px;
    height: 17px;
    background: #54707f;
    content: '';
  }
  .take {
    position: relative;
    justify-content: space-between;
    overflow: hidden;
    padding: 0 22px;
    background: #ffb9a0;
  }
  .take:hover {
    background: #ffb9a0;
  }
  .take i {
    position: absolute;
    inset: 0;
    background: var(--go);
    transform-origin: left;
  }
  .take span {
    position: relative;
  }
  .no {
    width: 100%;
    min-height: 50px;
    margin-bottom: -8px;
    color: #c4d3dc;
    font-size: 17px;
    text-align: center;
  }
  .who h1 {
    font: 600 23px/1.15 var(--show);
  }
  .who p {
    padding-top: 2px;
    color: #a9bcc8;
    font-size: 17px;
  }
  .who b {
    color: #fff;
    font-weight: 600;
  }
  .panel ul {
    padding-top: 10px;
  }
  .panel ul li {
    display: flex;
    gap: 10px;
    padding: 2px 0;
    font-size: 17px;
  }
  .panel ul b {
    min-width: 16px;
  }
  .panel ul + .go,
  .panel ul + .quiet {
    margin-top: 14px;
  }
  .quiet {
    padding-top: 14px;
    color: #c4d3dc;
    font-size: 17px;
  }
  .note {
    display: flex;
    gap: 9px;
    margin-top: 12px;
    padding: 10px 12px;
    border-radius: 10px;
    background: #1d3644;
    font-size: 17px;
  }
  .note :global(svg) {
    flex: none;
    margin-top: 2px;
  }
  .ask {
    padding: 14px 0 8px;
    color: #a9bcc8;
    font-size: 16px;
  }
  .says {
    padding-left: 6px;
    color: #fff;
    font-size: 24px;
    font-weight: 600;
    white-space: nowrap;
  }
  .here {
    margin: 14px 0 2px;
  }
  .digits {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;
  }
  .digits span {
    height: 58px;
    border: 2px solid #3b5563;
    border-radius: 12px;
    font-size: 34px;
    font-weight: 600;
    line-height: 54px;
    text-align: center;
  }
  .digits .full {
    border-color: #fff;
  }
  .pad {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 6px;
    padding-top: 10px;
  }
  .pad button {
    display: grid;
    place-items: center;
    height: 52px;
    border-radius: 12px;
    background: #1d3644;
    font-size: 24px;
    font-weight: 600;
  }
  .pad button:hover {
    background: #294756;
  }
  .wrong {
    padding-top: 10px;
    color: #ffb59b;
    font-size: 16px;
    font-weight: 600;
  }
  dl {
    display: flex;
    gap: 34px;
    padding: 14px 0;
  }
  dt {
    color: #a9bcc8;
    font-size: 15px;
  }
  dd {
    font-size: 25px;
    font-weight: 600;
    line-height: 1.1;
  }
  .duty {
    width: 100%;
    height: 54px;
    border: 2px solid #3b5563;
    border-radius: 12px;
    font-size: 17px;
    font-weight: 600;
    text-align: center;
  }
  .duty[aria-checked='false'] {
    border-color: var(--go);
    background: var(--go);
    color: #0b1b26;
  }
  .paid {
    display: flex;
    align-items: center;
    gap: 9px;
    padding-bottom: 12px;
    color: #fff;
    font-size: 21px;
  }
  .paid :global(svg) {
    color: var(--go);
  }
  .wait {
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 14px;
    height: 100%;
    color: #a9bcc8;
  }
  @media (orientation: landscape) {
    main {
      --side: clamp(300px, 40%, 400px);
    }
    .map {
      inset: 0 0 0 var(--side);
    }
    .top {
      left: var(--side);
    }
    .panel {
      inset: 0 auto 0 0;
      overflow-y: auto;
      width: var(--side);
      padding: 20px 20px 16px max(20px, env(safe-area-inset-left));
      border-radius: 0;
    }
  }
  @media (orientation: landscape) and (max-height: 480px) {
    .panel {
      padding-block: 14px 12px;
    }
    .ask {
      padding: 7px 0 5px;
    }
    .digits span {
      height: 46px;
      font-size: 28px;
      line-height: 42px;
    }
    .pad {
      padding-top: 7px;
    }
    .pad button {
      height: 44px;
    }
  }
</style>
