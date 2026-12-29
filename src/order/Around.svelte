<script lang="ts">
  import City from '../city/City.svelte';
  import { Eye, type Shot } from '../city/director.ts';
  import { floorAt, middle, type Point } from '../city/plan.ts';
  import { quickest } from '../city/route.ts';
  import type { Picture, Scene } from '../city/scene.ts';
  import { carried, shotFor, towerShot, type Band } from '../city/shots.ts';
  import { eating as app } from '../eat/state.svelte.ts';
  import { Follow, type Place } from '../lib/follow.ts';
  import Tag, { readable, type Spot } from '../web/Tag.svelte';

  /** The way from this kitchen is shown. Without one it is the order on its way, or the tower at rest. */
  const { shop }: { shop: number | null } = $props();

  const order = $derived(shop === null ? app.running : null);
  const track = $derived(order ? app.trackOf(order) : null);
  const goal = $derived(order ?? app.home);

  let [wide, tall] = $state([420, 380]);
  const band: Band = [0.24, 0.86];
  const follow = new Follow();
  let eye: Eye | null = null;
  let scene: Scene | null = null;
  let [routeName, chosen] = ['', ''];
  let place: Place | null = null;
  let spots = $state.raw<Spot[]>([]);

  const shotNow = (time: number): Shot => {
    const plan = app.plan!;
    const door = plan.doors[goal.door];
    if (shop !== null) {
      const from = { shop, door: goal.door, floor: goal.floor, stage: 'placed' as const };
      return shotFor({ plan, order: from, place: null, ahead: 0, time, size: 0.8, band, centre: 0.5 });
    }
    if (!order) {
      const height = floorAt(plan, door, goal.floor);
      return towerShot(plan, door, height, height, time, 1.5, band, 0.5);
    }
    const ahead = track ? follow.route.heading((place?.done ?? 0) + 40, 60) : 0;
    return shotFor({ plan, order, place, ahead, time, size: 0.78, band, centre: 0.5 });
  };

  const picture = (dt: number, time: number): Picture | null => {
    const { link, plan } = app;
    if (!link || !plan?.doors[goal.door]) return null;
    place = track ? follow.step(track, link.now, link.speed, dt) : null;
    const name = shop !== null ? `${shop} ${goal.door}` : track ? follow.name : '';
    if (scene && name !== routeName) {
      routeName = name;
      const way = shop !== null ? quickest(plan, plan.kitchens[shop].node, plan.doors[goal.door].node) : [];
      scene.setRoute(track ? follow.route.points : way);
    }
    const door = `${goal.door} ${goal.floor}`;
    if (scene && door !== chosen) [chosen] = [door, scene.choose(plan.doors[goal.door], goal.floor)];
    const shot = shotNow(time);
    eye ??= new Eye(shot);
    return {
      camera: eye.step(shot, dt, order?.stage === 'riding' ? 2.2 : 1.9),
      hour: (link.now / 3_600_000) % 24,
      time,
      done: place?.done ?? 0,
      ...(place && order && carried(plan, order, place, eye.now.away, 2.6)),
    };
  };

  const drawn = () => {
    const { plan } = app;
    if (!scene || !plan) return;
    const next: Spot[] = [];
    const add = (text: string, more: string, p: Point, z: number, hot = false) => {
      const at = scene!.spot([p[0], p[1], z]);
      if (at && at.x > 8 && at.x < wide - 8 && at.y > 56 && at.y < tall)
        next.push({ text, more, hot, x: at.x, y: at.y, left: at.x > wide * 0.6 });
    };
    const door = plan.doors[goal.door];
    const home = middle(plan.buildings[door.building]?.ring ?? [door.wall]);
    const from = shop ?? (order && ['placed', 'cooking', 'ready'].includes(order.stage) ? order.shop : null);
    if (from !== null) add(app.menu[from].name, '', plan.nodes[plan.kitchens[from].node], 0);
    if (!order || !['climbing', 'door'].includes(order.stage)) {
      const height = floorAt(plan, door, goal.floor);
      add(`Floor ${goal.floor}`, shop === null && !order ? `${Math.round(height)} m up` : '', home, height, true);
    }
    spots = readable(next);
  };
</script>

<div bind:clientWidth={wide} bind:clientHeight={tall}>
  {#if app.plan}
    <City
      plan={app.plan}
      {picture}
      shown={drawn}
      ready={(s) => (scene = s)}
      rate={40}
      sharp={1.5}
      shade={1024}
      label={shop === null ? 'Your tower' : `The way from ${app.menu[shop].name} to your tower`}
    />
  {/if}
  {#each spots as spot (spot.text)}<Tag {...spot} />{/each}
  <p>© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a></p>
</div>

<style>
  div {
    position: relative;
    overflow: hidden;
    min-height: 0;
    background: var(--ice);
  }
  div > p {
    position: absolute;
    right: 8px;
    bottom: 7px;
    padding: 1px 7px;
    border-radius: 6px;
    background: #ffffffe0;
    color: var(--soft);
    font-size: 12px;
  }
  a {
    color: inherit;
  }
</style>
