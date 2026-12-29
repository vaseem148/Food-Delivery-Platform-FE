<script lang="ts">
  import { onMount } from 'svelte';
  import City from '../city/City.svelte';
  import type { Plan } from '../city/plan.ts';
  import type { Picture } from '../city/scene.ts';
  import { shared } from '../lib/shared.ts';
  import Mark from '../ui/Mark.svelte';
  import type { Account } from '../web/account.svelte.ts';
  import Others from '../web/Others.svelte';
  import SignIn from '../web/SignIn.svelte';

  const { account }: { account: Account } = $props();
  let plan = $state.raw<Plan | null>(null);
  onMount(() => void shared().plan.then((all) => (plan = all)));
  // From high above, once around the city in seven minutes. It is always the hour before dinner.
  const picture = (_: number, time: number): Picture => ({
    camera: { target: [150, -90, 0], away: 1750, pitch: 0.5, heading: 0.7 + time * 0.015 },
    hour: 18.1,
    time,
  });
</script>

<div class="front">
  <main class="scroll">
    <p class="logo"><Mark size={30} />Luqma <span>Admin</span></p>
    <SignIn
      {account}
      title="Keep the evening moving."
      line="Open restaurants and hand out their IDs. See every order and every rider while it happens."
      joins={false}
    />
    <Others here="admin" />
  </main>
  <section aria-label="Dubai Marina">
    {#if plan}<City {plan} {picture} rate={30} label="All of Dubai Marina from above, shortly before dark" />{/if}
    <p>
      Map © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors
    </p>
  </section>
</div>

<style>
  .front {
    display: grid;
    grid-template: 30% minmax(0, 1fr) / minmax(0, 1fr);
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
    padding-bottom: 22px;
    font: 600 26px var(--show);
    letter-spacing: -0.03em;
  }
  .logo span {
    padding-top: 5px;
    color: var(--soft);
    font: 16px var(--text);
    letter-spacing: 0;
  }
  section {
    position: relative;
    overflow: hidden;
    grid-row: 1;
    background: #93a7b2;
  }
  section p {
    position: absolute;
    right: 10px;
    bottom: 8px;
    padding: 2px 8px;
    border-radius: 6px;
    background: #ffffffeb;
    color: #243b49;
    font-size: 12.5px;
  }
  section a {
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
