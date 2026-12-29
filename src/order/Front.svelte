<script lang="ts">
  import { onMount } from 'svelte';
  import City from '../city/City.svelte';
  import { Eye } from '../city/director.ts';
  import { floorAt, middle, type Plan } from '../city/plan.ts';
  import type { Picture, Scene } from '../city/scene.ts';
  import { towerShot } from '../city/shots.ts';
  import { shared } from '../lib/shared.ts';
  import Mark from '../ui/Mark.svelte';
  import type { Account } from '../web/account.svelte.ts';
  import Others from '../web/Others.svelte';
  import SignIn from '../web/SignIn.svelte';
  import Tag, { type Spot } from '../web/Tag.svelte';

  const { account }: { account: Account } = $props();

  // It is evening, and every few seconds somebody else is hungry.
  const lights: [string, number][] = [
    ['Cayan Tower', 61],
    ['Princess Tower', 88],
    ['Ocean Heights', 72],
    ['23 Marina', 81],
    ['DAMAC Heights', 70],
    ['Le Reve Tower', 44],
  ];
  let plan = $state.raw<Plan | null>(null);
  let spot = $state.raw<Spot | null>(null);
  let wide = $state(960);
  let at = 0;
  let eye: Eye | null = null;
  let scene: Scene | null = null;
  let lit = -1;
  onMount(() => {
    void shared().plan.then((all) => (plan = all));
    const next = setInterval(() => (at = (at + 1) % lights.length), 7500);
    return () => clearInterval(next);
  });

  const now = (all: Plan) => {
    const [name, floor] = lights[at];
    const door = all.doors.find((one) => one.name === name) ?? all.doors[0];
    return { door, floor: Math.min(floor, door.floors) };
  };
  const picture = (dt: number, time: number): Picture | null => {
    if (!plan) return null;
    const { door, floor } = now(plan);
    if (scene && lit !== at) [lit] = [at, scene.choose(door, floor)];
    const shot = towerShot(plan, door, 0, floorAt(plan, door, floor), time * 1.5, 1.2, [0.14, 0.9], 0.5);
    eye ??= new Eye({ ...shot, away: shot.away * 1.5 });
    return { camera: eye.step(shot, dt, 0.8), hour: 19.4, time };
  };
  const drawn = () => {
    if (!plan || !scene) return;
    const { door, floor } = now(plan);
    const height = floorAt(plan, door, floor);
    const p = middle(plan.buildings[door.building]?.ring ?? [door.wall]);
    const on = scene.spot([p[0], p[1], height]);
    spot =
      on && on.x > 0 && on.x < wide && on.y > 70
        ? { text: `Floor ${floor}`, more: door.name, x: on.x, y: on.y, hot: true, left: on.x > wide * 0.62 }
        : null;
  };
</script>

<div class="front">
  <main class="scroll">
    <p class="logo"><Mark size={30} />Luqma</p>
    <SignIn
      {account}
      title="Dinner, all the way up."
      line="The kitchens of Dubai Marina bring food to your floor, and you see on which one it is."
      look="Look around without an account"
    />
    <Others here="order" />
  </main>
  <section class="city" aria-label="Dubai Marina" bind:clientWidth={wide}>
    {#if plan}
      <City {plan} {picture} shown={drawn} ready={(s) => (scene = s)} rate={45} label="Towers of Dubai Marina in the evening" />
      {#if spot}<Tag {...spot} />{/if}
    {/if}
    <p class="source">
      Map © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors. The restaurants
      are made up.
    </p>
  </section>
</div>

<style>
  .front {
    display: grid;
    grid-template: 34% minmax(0, 1fr) / minmax(0, 1fr);
    height: 100%;
    background: var(--paper);
  }
  main {
    display: flex;
    flex-direction: column;
    grid-row: 2;
    align-items: center;
    padding: 24px 20px 30px;
  }
  .logo {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    max-width: 400px;
    padding-bottom: 20px;
    font: 600 26px var(--show);
    letter-spacing: -0.03em;
  }
  .city {
    position: relative;
    overflow: hidden;
    grid-row: 1;
    background: #1c2f3b;
  }
  .source {
    position: absolute;
    right: 10px;
    bottom: 8px;
    max-width: calc(100% - 20px);
    padding: 2px 8px;
    border-radius: 6px;
    background: #ffffffeb;
    color: #243b49;
    font-size: 12.5px;
  }
  .source a {
    color: inherit;
  }
  @media (min-width: 1000px) {
    .front {
      grid-template: minmax(0, 1fr) / clamp(440px, 36vw, 560px) minmax(0, 1fr);
    }
    main {
      grid-row: 1;
      align-items: stretch;
      padding: 32px clamp(32px, 4.4vw, 72px);
    }
    main > :global(.in) {
      margin: auto 0;
    }
  }
</style>
