<script lang="ts">
  // The city, to point at a tower.
  import City from '../city/City.svelte';
  import { Eye } from '../city/director.ts';
  import { Grip } from '../city/grip.ts';
  import { homesOf, towerAt } from '../city/pick.ts';
  import type { Shot } from '../city/director.ts';
  import { floorAt, type Plan, type Point } from '../city/plan.ts';
  import type { Picture, Scene } from '../city/scene.ts';
  import { openSide, towerShot, type Band } from '../city/shots.ts';
  import { plural } from '../lib/words.ts';
  import Look from './Look.svelte';
  import Tag, { type Spot } from './Tag.svelte';

  interface Props {
    plan: Plan;
    /** The time of the city, for its light. */
    now: () => number;
    chosen: { door: number; floor: number } | null;
    /** What the tag says instead of the name of the tower. It stands at the street then, and not at a floor. */
    name?: string;
    /** So many points on the left are behind something else. */
    panel?: number;
    label: string;
    how: string;
  }
  let { plan, now, chosen = $bindable(), name = '', panel = 0, label, how }: Props = $props();

  let [wide, tall] = $state([1440, 830]);
  let spot = $state.raw<Spot | null>(null);
  /** The tower under the mouse. */
  let under = $state.raw<{ door: number; x: number; y: number } | null>(null);
  const homes = $derived(homesOf(plan));
  const street = $derived(name !== '');

  const grip = new Grip();
  let scene: Scene | null = null;
  let eye: Eye | null = null;
  let [lit, looked] = ['', -1];
  const band: Band = [0.16, 0.88];
  const whole = { target: [130, -40, 0] as [number, number, number], away: 2300, pitch: 0.62, heading: 0.95 };

  const picture = (dt: number, time: number): Picture | null => {
    const door = chosen && plan.doors[chosen.door];
    const lights = chosen ? `${chosen.door} ${chosen.floor}` : '';
    if (scene && lights !== lit) [lit] = [lights, scene.choose(door ?? undefined, chosen?.floor)];
    // Another tower: the eye flies there, wherever somebody has taken it before.
    if (chosen && chosen.door !== looked) [looked, grip.shot] = [chosen.door, null];
    const tower = (): Shot => {
      if (!street) return towerShot(plan, door!, 0, floorAt(plan, door!, chosen!.floor), time, 1.2, band, 0.5);
      // Down at its entrance the towers next to it are in the way.
      const heading = openSide(plan, door!, 20, 820, 0.86) + Math.sin(time * 0.06) * 0.12;
      return { target: [door!.wall[0], door!.wall[1], 40], away: 820, pitch: 0.86, heading };
    };
    const shot = grip.shot ?? (door ? tower() : { ...whole, heading: whole.heading + Math.sin(time * 0.05) * 0.4 });
    eye ??= new Eye({ ...shot, away: shot.away * (door ? 1.9 : 1.25), pitch: 0.7 });
    return {
      camera: { ...eye.step(shot, dt, grip.shot ? 9 : 1.7), shift: [panel / wide, 0] },
      hour: (now() / 3_600_000) % 24,
      time,
    };
  };
  const drawn = () => {
    const door = chosen && plan.doors[chosen.door];
    if (!scene || !door) {
      spot = null;
      return;
    }
    const { at } = homes[chosen!.door];
    const height = street ? 0 : floorAt(plan, door, chosen!.floor);
    const on = street ? scene.spot([...door.wall, 4]) : scene.spot([at[0], at[1], height]);
    const seen = on && on.x > panel && on.x < wide - 10 && on.y > 60 && on.y < tall - 10;
    const more = street ? door.name : `Floor ${chosen!.floor}, ${Math.round(height)} m up`;
    spot = seen ? { text: name || door.name, more, x: on.x, y: on.y, hot: true, left: on.x > wide - 240 } : null;
  };

  const here = (event: PointerEvent): Point => {
    const box = (event.currentTarget as Element).getBoundingClientRect();
    return [event.clientX - box.left, event.clientY - box.top];
  };
  const move = (event: PointerEvent) => {
    if (grip.move(event, eye?.now, tall)) {
      under = null;
      return;
    }
    const [x, y] = here(event);
    const door = event.pointerType === 'mouse' ? towerAt(scene, homes, [x, y], tall) : null;
    under = door === null || door === chosen?.door ? null : { door, x, y };
  };
  const lift = (event: PointerEvent) => {
    grip.up(event);
    if (grip.walked > 6 || event.type !== 'pointerup') return;
    const door = towerAt(scene, homes, here(event), tall);
    if (door !== null) chosen = { door, floor: street ? 0 : (chosen?.floor ?? 0) };
    under = null;
  };
</script>

<div class="map" bind:clientWidth={wide} bind:clientHeight={tall} style:--panel="{panel}px">
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    class={['city', { on: under }]}
    onpointerdown={(event) => grip.down(event)}
    onpointermove={move}
    onpointerup={lift}
    onpointercancel={lift}
    onpointerleave={() => (under = null)}
    oncontextmenu={(event) => event.preventDefault()}
    onwheel={(event) => grip.wheel(event, eye?.now)}
  >
    <City {plan} {picture} shown={drawn} ready={(s) => (scene = s)} {label} />
    {#if spot}<Tag {...spot} />{/if}
    {#if under}
      <p class="under" style:transform="translate({under.x}px, {under.y}px)">
        <span><b>{plan.doors[under.door].name}</b> {plural(plan.doors[under.door].floors, 'floor')}</span>
      </p>
    {/if}
  </div>
  <p class="how">{how}</p>
  <div class="look"><Look {grip} now={() => eye?.now} /></div>
</div>

<style>
  .map {
    position: absolute;
    overflow: hidden;
    inset: 0;
    background: var(--ice);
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
  .on {
    cursor: pointer;
  }
  .under {
    position: absolute;
    top: 0;
    left: 0;
    pointer-events: none;
  }
  .under span {
    position: absolute;
    top: 18px;
    left: 12px;
    padding: 5px 10px;
    border-radius: 8px;
    background: var(--ink);
    color: #c4d3dc;
    font-size: 14px;
    white-space: nowrap;
  }
  .under b {
    color: #fff;
    font-weight: 600;
  }
  .how,
  .look {
    position: absolute;
    bottom: 20px;
  }
  .how {
    right: 160px;
    max-width: calc(100% - var(--panel) - 192px);
    padding: 9px 14px;
    border-radius: 11px;
    background: #fffffff5;
    color: #243b49;
    font-size: 14.5px;
  }
  .look {
    right: 24px;
  }
  @media (max-width: 699px) {
    .how {
      display: none;
    }
    .look {
      right: 12px;
      bottom: 12px;
    }
  }
</style>
