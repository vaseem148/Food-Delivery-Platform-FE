<script lang="ts">
  // The whole city with everybody who is out in it. What is chosen in the list next to it is orange here.
  import City from '../city/City.svelte';
  import { Crowd } from '../city/crowd.ts';
  import { Eye, type Shot } from '../city/director.ts';
  import { Grip } from '../city/grip.ts';
  import { floorAt, middle, type Point } from '../city/plan.ts';
  import { quickest } from '../city/route.ts';
  import type { Picture, Scene } from '../city/scene.ts';
  import { carried, cityShot, shotFor, type Band } from '../city/shots.ts';
  import type { Place } from '../lib/follow.ts';
  import { sells } from '../lib/menu.ts';
  import type { Running } from '../lib/types.ts';
  import { plural } from '../lib/words.ts';
  import Look from '../web/Look.svelte';
  import Tag, { readable, type Spot } from '../web/Tag.svelte';
  import { office as app } from './state.svelte.ts';
  import { isLate } from './words.ts';

  interface Props {
    order: Running | null;
    rider: number | null;
    /** Somebody has pointed at a rider. */
    point: (rider: number) => void;
  }
  const { order, rider, point }: Props = $props();
  const who = $derived(order ? order.rider : rider);
  const under = $derived(order !== null && ['riding', 'climbing', 'door'].includes(order.stage));

  let [wide, tall] = $state([1000, 800]);
  const small = $derived(wide < 700);
  /** There is room for the names of all restaurants. */
  const roomy = $derived(wide >= 560 && tall >= 520);
  const crowd = new Crowd();
  const grip = new Grip();
  let free = $state(false);
  let scene: Scene | null = null;
  let eye: Eye | null = null;
  let [routeName, lit, looked] = ['', '', ''];
  let place: Place | null = null;
  let spots = $state.raw<Spot[]>([]);
  /** Everybody who is out. From so high above nobody finds a scooter between the towers. */
  let marks = $state.raw<{ rider: number; x: number; y: number; angle: number; busy: boolean; hot: boolean }[]>([]);
  /** The numbers are at the top, and the name of the tower needs room below them. */
  const band = $derived<Band>([Math.min(0.46, Math.max(0.22, 136 / tall)), 0.89]);

  /** The restaurants of the open orders, and how many of them are late. */
  const kitchens = $derived.by(() => {
    const all = app.menu.map(() => ({ open: 0, late: 0 }));
    for (const one of app.view?.orders ?? [])
      if (all[one.shop]) {
        all[one.shop].open++;
        if (isLate(one, app.now)) all[one.shop].late++;
      }
    return all;
  });

  /** All restaurants, wherever a new one has opened: from the north, with the lakes on the left and the island at the back. */
  const whole = $derived.by((): Shot => {
    const { nodes, kitchens } = app.plan!;
    const places = app.menu.flatMap((shop, i) => (sells(shop) ? [nodes[kitchens[i].node]] : []));
    const free: Band = [Math.min(0.3, 128 / tall), 1 - Math.min(0.16, 70 / tall)];
    return cityShot(places.length ? places : [[-90, -100]], 3.77, free, wide / Math.max(tall, 1));
  });

  const shotNow = (time: number): Shot => {
    const plan = app.plan!;
    if (order) {
      const ahead = place?.way ?? 0;
      const at = order.stage === 'climbing' ? null : place;
      return shotFor({ plan, order, place: at, ahead, time, size: small ? 0.8 : 1.05, band, centre: 0.5 });
    }
    if (place)
      return { target: [place.at[0], place.at[1], 14], away: 700, pitch: 0.86, heading: place.way + Math.sin(time * 0.05) * 0.2 };
    return { ...whole, heading: whole.heading + Math.sin(time * 0.03) * 0.05 };
  };

  const picture = (dt: number, time: number): Picture | null => {
    const { link, plan } = app;
    if (!link || !plan) return null;
    const city = link.now;
    const hour = (city / 3_600_000) % 24;
    const trip = who === null ? undefined : link.trips.get(who);
    const is = trip && crowd.where(trip, city);
    place = is
      ? { at: is.at, way: is.angle, pace: is.pace * link.speed, done: is.done, floor: order?.stage === 'door' ? order.floor : null, guess: false }
      : null; // prettier-ignore

    // The way that the food takes. Before somebody has the bag it is the one that it will take.
    const name = !order
      ? trip && is?.pace
        ? `${who} ${trip.at[0]}`
        : ''
      : under && trip
        ? `${who} ${trip.at[0]}`
        : `for ${order.id}`;
    if (scene && name !== routeName) {
      routeName = name;
      const way = trip && (!order || under) ? crowd.wayOf(trip).points : null;
      const ahead = () => quickest(plan, plan.kitchens[order!.shop].node, plan.doors[order!.door].node);
      scene.setRoute(name ? (way ?? ahead()) : []);
    }
    const door = order ? `${order.door} ${order.floor}` : '';
    if (scene && door !== lit) [lit] = [door, scene.choose(order ? plan.doors[order.door] : undefined, order?.floor)];
    const about = `${order?.id} ${rider}`;
    // Something else is chosen: the eye flies there, wherever somebody has taken it before.
    if (about !== looked) [looked, grip.shot, free] = [about, null, false];

    const shot = grip.shot ?? shotNow(time);
    eye ??= new Eye({ ...shot, away: shot.away * 1.7, pitch: 1.05 });
    const now = eye.step(shot, dt, grip.shot ? 9 : is?.pace ? 1.9 : 1.3);
    const bag = place && order && order.stage !== 'climbing' ? carried(plan, order, place, now.away, 3) : null;
    const mine = place && !order ? carried(plan, { door: 0, stage: 'riding' }, place, now.away, 3) : bag;
    return {
      camera: now,
      hour,
      time,
      scooters: crowd.draw(link.trips.values(), city, hour > 18.5 || hour < 6, mine ? who : null, 2.8),
      done: is && (!order || under) ? is.done : 0,
      ...mine,
    };
  };

  const nameOf = (n: number) => app.view?.riders[n]?.name || 'A rider';
  const drawn = () => {
    const { plan, view } = app;
    if (!scene || !plan || !view) return;
    const next: Spot[] = [];
    const add = (text: string, more: string, p: Point, z: number, hot = false) => {
      const on = scene!.spot([p[0], p[1], z]);
      const edge = small ? 4 : 14;
      if (on && on.x > edge && on.x < wide - edge && on.y > (small ? 56 : 104) && on.y < tall - 8)
        next.push({ text, more, x: on.x, y: on.y, hot, left: on.x > wide - 170 });
    };
    if (order) {
      const door = plan.doors[order.door];
      const home = middle(plan.buildings[door.building]?.ring ?? [door.wall]);
      const shop = app.menu[order.shop];
      if (!under) add(shop.name, '', plan.nodes[plan.kitchens[order.shop].node], 0);
      const lift = order.stage === 'climbing' ? `${nameOf(order.rider ?? -1)} is in the lift` : '';
      add(door.name, lift || `Floor ${order.floor}`, home, floorAt(plan, door, order.floor), true);
      if (place && order.stage !== 'climbing' && order.stage !== 'door') add(nameOf(order.rider!), '', place.at, 8);
    } else if (place && rider !== null) add(nameOf(rider), '', place.at, 8, true);
    else if (roomy || eye!.now.away < 1500)
      app.menu.forEach((shop, i) => {
        const { open, late } = kitchens[i];
        const more = late ? `${late} late` : open ? plural(open, 'order') : '';
        if (sells(shop)) add(shop.name, more, plan.nodes[plan.kitchens[i].node], 0, late > 0);
      });
    spots = readable(next);

    const { link } = app;
    const late = new Set(view.orders.filter((one) => isLate(one, app.now)).map(({ rider }) => rider));
    marks = [...link!.trips.values()].flatMap((trip) => {
      const { at, angle } = crowd.where(trip, link!.now);
      if (trip.rider === who || !view.riders[trip.rider]?.online) return [];
      const [on, next] = [
        scene!.spot([at[0], at[1], 3]),
        scene!.spot([at[0] + Math.cos(angle) * 9, at[1] + Math.sin(angle) * 9, 3]),
      ];
      if (!on || !next || on.x < 0 || on.x > wide || on.y < 0 || on.y > tall) return [];
      const turn = Math.atan2(next.y - on.y, next.x - on.x);
      return [{ rider: trip.rider, x: on.x, y: on.y, angle: turn, busy: trip.busy, hot: late.has(trip.rider) }];
    });
  };

  const lift = (event: PointerEvent) => {
    grip.up(event);
    if (grip.walked > 6 || event.type !== 'pointerup' || !app.link) return;
    const box = (event.currentTarget as Element).getBoundingClientRect();
    const [x, y] = [event.clientX - box.left, event.clientY - box.top];
    let [best, near]: [number | null, number] = [null, 26];
    for (const trip of app.link.trips.values()) {
      const { at } = crowd.where(trip, app.link.now);
      const on = scene?.spot([at[0], at[1], 0]);
      const far = on ? Math.hypot(on.x - x, on.y - y) : Infinity;
      if (far < near) [best, near] = [trip.rider, far];
    }
    if (best !== null) point(best);
  };
  const held = (moved: boolean) => moved && (free = true);
</script>

<div class="map" bind:clientWidth={wide} bind:clientHeight={tall}>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    class="city"
    onpointerdown={(event) => grip.down(event)}
    onpointermove={(event) => held(grip.move(event, eye?.now, tall))}
    onpointerup={lift}
    onpointercancel={lift}
    oncontextmenu={(event) => event.preventDefault()}
    onwheel={(event) => held(grip.wheel(event, eye?.now))}
  >
    <City
      plan={app.plan!}
      {picture}
      shown={drawn}
      ready={(s) => (scene = s)}
      rate={45}
      label="Dubai Marina with every rider who is out. Click one to follow them"
    />
    {#each marks as { rider: n, x, y, angle, busy, hot } (n)}
      <i class={['mark', { busy, hot }]} style:transform="translate({x}px, {y}px) rotate({busy ? angle : 0}rad)"></i>
    {/each}
    {#each spots as spot, i (i)}<Tag {...spot} />{/each}
  </div>
  {#if free}<button class="back" onclick={() => ([free, grip.shot] = [false, null])}>
      {order || rider !== null ? 'Follow again' : 'The whole city'}
    </button>{/if}
  <div class="look"><Look {grip} now={() => eye?.now} held={() => (free = true)} /></div>
</div>

<style>
  .map {
    position: absolute;
    overflow: hidden;
    inset: 0;
    background: #dfe8ed;
  }
  .city {
    position: absolute;
    inset: 0;
    cursor: grab;
    touch-action: none;
  }
  .city:active {
    cursor: grabbing;
  }
  /* An arrow for somebody with an order, and a small square for somebody who waits. */
  i {
    position: absolute;
    top: -5px;
    left: -5px;
    width: 10px;
    height: 10px;
    border: 2px solid var(--ink);
    border-radius: 3px;
    background: #fff;
    pointer-events: none;
  }
  .busy {
    top: -9px;
    left: -9px;
    width: 18px;
    height: 18px;
    border: 0;
    background: var(--ink);
    clip-path: polygon(8% 12%, 100% 50%, 8% 88%, 28% 50%);
  }
  .hot {
    background: #d8410b;
  }
  .look {
    position: absolute;
    right: 16px;
    bottom: 16px;
  }
  .back {
    position: absolute;
    right: 152px;
    bottom: 16px;
    height: 42px;
    padding: 0 16px;
    border-radius: 11px;
    background: var(--ink);
    color: #fff;
    font-weight: 600;
  }
  @media (max-width: 759px) {
    .look {
      right: 10px;
      bottom: 10px;
    }
    .back {
      right: 146px;
      bottom: 10px;
    }
  }
</style>
