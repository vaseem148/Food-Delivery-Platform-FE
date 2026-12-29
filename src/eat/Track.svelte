<script lang="ts">
  import City from '../city/City.svelte';
  import { Eye } from '../city/director.ts';
  import type { Vec3 } from '../city/math.ts';
  import { floorAt, middle } from '../city/plan.ts';
  import type { Picture, Scene } from '../city/scene.ts';
  import { carried, shotFor, type Band } from '../city/shots.ts';
  import { Follow, type Place } from '../lib/follow.ts';
  import { metres, storey } from '../lib/words.ts';
  import Icon from '../ui/Icon.svelte';
  import Tag, { readable, type Spot } from '../web/Tag.svelte';
  import Nothing from './Nothing.svelte';
  import OrderSheet from './OrderSheet.svelte';
  import { eating as app } from './state.svelte.ts';

  /** On a wide screen the city fills the window, and the sheet lies on its left side. */
  const { wide = false }: { wide?: boolean } = $props();
  const order = $derived(app.watched);
  const track = $derived(order ? app.trackOf(order) : null);
  const over = $derived(order?.stage === 'done' || order?.stage === 'off');

  const follow = new Follow();
  let eye: Eye | null = null;
  let scene: Scene | null = null;
  let [routeName, chosen] = ['', ''];
  let place: Place | null = null;
  let [width, tall] = $state([1440, 830]);
  let spots = $state.raw<Spot[]>([]);
  const shift = $derived<[number, number]>(wide ? [440 / Math.max(width, 900), 0] : [0, 0.1]);
  const band: Band = [0.14, 0.86];

  const picture = (dt: number, time: number): Picture | null => {
    const { link, plan } = app;
    if (!order || !plan || !link) return null;
    const city = link.now;
    place = track ? follow.step(track, city, link.speed, dt) : null;
    const name = track ? follow.name : '';
    if (scene && name !== routeName) [routeName] = [name, scene.setRoute(track ? follow.route.points : [])];
    const door = `${order.door} ${order.floor}`;
    if (scene && door !== chosen) [chosen] = [door, scene.choose(plan.doors[order.door], order.floor)];
    const ahead = track ? follow.route.heading(follow.route.nearest(follow.route.at((place?.done ?? 0) + 40)), 60) : 0;
    const shot = shotFor({ plan, order, place, ahead, time, ...(wide ? { size: 1, band, centre: 0.5 } : { size: 0.78 }) });
    eye ??= new Eye(shot);
    return {
      camera: { ...eye.step(shot, dt, order.stage === 'riding' ? 2.2 : 1.4), shift },
      hour: (city / 3_600_000) % 24,
      time,
      done: place?.done ?? 0,
      ...(place && !over && carried(plan, order, place, eye.now.away, wide ? 3.4 : 2.6)),
    };
  };
  /** On a wide screen there is room for the names of what one sees. */
  const drawn = () => {
    const { plan, menu } = app;
    if (!wide || !scene || !plan || !order) return;
    const next: Spot[] = [];
    const add = (text: string, more: string, at: Vec3, hot = false) => {
      const spot = scene!.spot(at);
      if (spot && spot.x > 450 && spot.x < width - 8 && spot.y > 64 && spot.y < tall)
        next.push({ text, more, hot, x: spot.x, y: spot.y, left: spot.x > width * 0.8 });
    };
    const door = plan.doors[order.door];
    const waits = ['placed', 'cooking', 'ready'].includes(order.stage);
    if (waits) add(menu[order.shop].name, '', [...plan.nodes[plan.kitchens[order.shop].node], 0]);
    if (place && track && order.rider && (order.stage === 'riding' || waits) && track.to_door !== waits && track.left > 30)
      add(order.rider, waits ? `${metres(track.left)} to the kitchen` : metres(track.left), [...place.at, 5]);
    if (place?.floor && order.stage === 'climbing' && order.floor - place.floor > 4)
      add(storey(place.floor), `${order.rider} in the lift`, [...door.wall, floorAt(plan, door, place.floor)]);
    const home = middle(plan.buildings[door.building]?.ring ?? [door.wall]);
    if (order.stage !== 'off') add(`Floor ${order.floor}`, '', [...home, floorAt(plan, door, order.floor)], true);
    spots = readable(next);
  };
</script>

{#if order && app.plan}
  <div class={['map', { wide }]} bind:clientWidth={width} bind:clientHeight={tall}>
    <City
      plan={app.plan}
      {picture}
      shown={drawn}
      ready={(s) => (scene = s)}
      rate={wide ? 45 : 30}
      sharp={wide ? 1.5 : 1.4}
      shade={wide ? 2048 : 1024}
      label="Map: where your food is"
    />
    {#each spots as spot (spot.text)}<Tag {...spot} />{/each}
    {#if !wide}
      <button class="back" aria-label="Back" onclick={() => app.toHome()}><Icon name="back" /></button>
    {/if}
  </div>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <section class={['sheet scroll', { wide }]} aria-label="Your order" tabindex="0">
    {#if wide}
      <button class="home" onclick={() => app.toHome()}><Icon name="back" size={18} /> All kitchens</button>
    {/if}
    <OrderSheet {order} />
  </section>
{:else}
  <h1 class="hide">Your orders</h1>
  <Nothing />
{/if}

<style>
  .map {
    position: absolute;
    inset: 0 0 43%;
    background: var(--ice);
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
  .sheet {
    position: absolute;
    inset: 54% 0 0;
    padding: 18px 16px max(20px, env(safe-area-inset-bottom));
    border-radius: 20px 20px 0 0;
    background: var(--paper);
    box-shadow: 0 -8px 30px #0b1b2622;
  }
  .map.wide {
    inset: 0;
  }
  .sheet.wide {
    inset: 20px auto auto 24px;
    width: 400px;
    max-height: calc(100% - 40px);
    padding: 16px 22px 20px;
    border-radius: 18px;
    box-shadow: 0 18px 50px #0b1b2633;
  }
  .home {
    display: flex;
    align-items: center;
    gap: 4px;
    min-height: 32px;
    margin: -6px 0 6px -5px;
    color: var(--soft);
    font-size: 15px;
    font-weight: 600;
  }
  .home:hover {
    color: var(--ink);
  }
</style>
