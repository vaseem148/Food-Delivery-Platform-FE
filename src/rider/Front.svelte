<script lang="ts">
  import { onMount } from 'svelte';
  import City from '../city/City.svelte';
  import { Eye } from '../city/director.ts';
  import type { Plan } from '../city/plan.ts';
  import { quickest } from '../city/route.ts';
  import type { Picture, Scene } from '../city/scene.ts';
  import { clearPitch } from '../city/shots.ts';
  import { Way } from '../lib/follow.ts';
  import { shared } from '../lib/shared.ts';
  import Mark from '../ui/Mark.svelte';
  import type { Account } from '../web/account.svelte.ts';
  import Others from '../web/Others.svelte';
  import SignIn from '../web/SignIn.svelte';

  const { account }: { account: Account } = $props();
  let plan = $state.raw<Plan | null>(null);
  onMount(() => void shared().plan.then((all) => (plan = all)));

  // From one kitchen to a tower at the other end of the marina, and from the kitchen next to it on again.
  const rides: [number, string][] = [
    [4, 'Princess Tower'],
    [1, 'Cayan Tower'],
    [8, 'Ocean Heights'],
    [5, 'DAMAC Heights'],
  ];
  /** How far the eye looks ahead of the scooter, and from where: low behind it, or from further up between the towers. */
  const LEAD = 46;
  const views = [
    [185, 0.4],
    [155, 0.5],
    [135, 0.62],
    [128, 0.78],
    [135, 0.95],
    [145, 1.15],
  ];
  const sees = (city: Plan, at: [number, number], heading: number, away: number, pitch: number) => {
    const [flat, up] = [Math.cos(pitch) * away - LEAD, Math.sin(pitch) * away];
    return clearPitch(city, at, heading, Math.hypot(flat, up), 0) <= Math.atan2(up, flat);
  };
  let ride = -1;
  let way = new Way([]);
  let [done, wait] = [0, 0];
  let eye: Eye | null = null;
  let scene: Scene | null = null;

  const picture = (dt: number, time: number): Picture | null => {
    if (!plan || !scene) return null;
    if (ride < 0 || (done >= way.long && (wait += dt) > 2.5)) {
      ride = (ride + 1) % rides.length;
      const door = plan.doors.find(({ name }) => name === rides[ride][1]) ?? plan.doors[0];
      way = new Way(quickest(plan, plan.kitchens[rides[ride][0]].node, door.node).flat());
      [done, wait] = [0, 0];
      scene.setRoute(way.points);
      scene.choose(door, Math.round(door.floors * 0.7));
    }
    // Slower before a corner, like everybody who does not want to lose the soup.
    const bend = Math.abs(Math.sin((way.heading(done + 18, 8) - way.heading(done, 8)) / 2));
    const pace = Math.min(26, way.long - done + 2) * (1 - bend * 0.75);
    done = Math.min(way.long, done + pace * dt);
    const at = way.at(done);
    const heading = way.heading(done + 14, 26);
    const ahead = way.at(done + LEAD);
    const city = plan;
    const [away, pitch] = views.find(([far, tilt]) => sees(city, at, heading, far, tilt)) ?? views[views.length - 1];
    const drift: [number, number] = [Math.cos(heading) * pace, Math.sin(heading) * pace];
    const shot = {
      target: [ahead[0], ahead[1], 0] as [number, number, number],
      drift,
      away,
      pitch,
      heading,
    };
    eye ??= new Eye(shot);
    return {
      camera: { ...eye.step(shot, dt, 1.8), shift: [0, 0.12] },
      hour: 21.5,
      time,
      done,
      mine: { kind: 'scooter', at: [at[0], at[1], 0], angle: way.heading(done), color: [1, 0.105, 0.012], size: 2.8 },
    };
  };
</script>

<div class="front">
  <main class="scroll">
    <p class="logo"><Mark size={30} />Luqma <span>for riders</span></p>
    <SignIn
      {account}
      title="Ride when you want to."
      line="Every offer says what it pays and how far it is before you take it. The way goes up to the door, not only to the tower."
      look="Ride without an account"
    />
    <Others here="rider" />
  </main>
  <section class="city" aria-label="Dubai Marina">
    {#if plan}
      <City {plan} {picture} ready={(s) => (scene = s)} rate={45} label="A ride through Dubai Marina at night" />
    {/if}
    <p class="source">
      Map © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors
    </p>
  </section>
</div>

<style>
  .front {
    display: grid;
    grid-template: 34% minmax(0, 1fr) / minmax(0, 1fr);
    height: 100%;
    background: #0f212c;
    color: #fff;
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
  .logo span {
    padding-top: 5px;
    color: var(--soft);
    font: 16px var(--text);
    letter-spacing: 0;
  }
  .city {
    position: relative;
    overflow: hidden;
    grid-row: 1;
    background: #07131b;
  }
  .source {
    position: absolute;
    right: 10px;
    bottom: 8px;
    padding: 2px 8px;
    border-radius: 6px;
    background: #07131bdd;
    color: #c4d3dc;
    font-size: 12.5px;
  }
  .source a {
    color: inherit;
  }
  main > :global(nav) {
    width: 100%;
    max-width: 400px;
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
