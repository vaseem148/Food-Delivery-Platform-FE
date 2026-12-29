<script lang="ts">
  import { onMount } from 'svelte';
  import Mark from '../ui/Mark.svelte';
  import type { Account } from '../web/account.svelte.ts';
  import Others from '../web/Others.svelte';
  import SignIn from '../web/SignIn.svelte';

  const { account }: { account: Account } = $props();

  // What comes out of the kitchens tonight. Every few seconds one plate is another one.
  const plates = [
    'biryani', 'margherita', 'dosa', 'nigiri', 'kunafa', 'cheeseburger', 'pho', 'greencurry', 'tacos', 'shakshuka', 'gyoza', 'butterchicken',
    'padthai', 'falafel', 'karak', 'tiramisu',
  ]; // prettier-ignore
  const PLACES = 7;
  let shown = $state(plates.slice(0, PLACES));
  onMount(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let [next, place] = [PLACES, 0];
    const beat = setInterval(() => {
      const photo = new Image();
      photo.src = `/food/${plates[next % plates.length]}.webp`;
      const [name, at] = [plates[next % plates.length], place];
      photo.onload = () => (shown[at] = name);
      [next, place] = [next + 1, (place + 3) % PLACES];
    }, 3800);
    return () => clearInterval(beat);
  });
</script>

<div class="front scroll">
  <main>
    <p class="logo"><Mark size={30} />Luqma <span>for restaurants</span></p>
    <SignIn
      {account}
      title="The kitchen says when."
      line="New orders ring here. You say how long it takes, and customer and rider believe you."
      joins={false}
      by="Restaurant ID"
    >
      <p class="how">
        Luqma opens your restaurant and gives you an ID and a first password. Behind them are your orders, your menu and your
        numbers, and nobody else's.
      </p>
    </SignIn>
    <Others here="restaurant" />
  </main>
  <div class="plates" aria-hidden="true">
    {#each shown as name, i (i)}
      <figure>
        {#key name}<img src="/food/{name}.webp" alt="" loading="lazy" />{/key}
      </figure>
    {/each}
  </div>
</div>

<style>
  .front {
    display: grid;
    grid-template-rows: 26vh minmax(min-content, 1fr);
    height: 100%;
    background: var(--paper);
  }
  main {
    display: flex;
    flex-direction: column;
    grid-row: 2;
    align-items: center;
    padding: 28px 20px 24px;
  }
  .logo {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    max-width: 400px;
    padding-bottom: 26px;
    font: 600 26px var(--show);
    letter-spacing: -0.03em;
  }
  .logo span {
    padding-top: 5px;
    color: var(--soft);
    font: 16px var(--text);
    letter-spacing: 0;
  }
  main > :global(nav) {
    width: 100%;
    max-width: 400px;
  }
  .how {
    padding-top: 18px;
    color: var(--soft);
    font-size: 15px;
  }
  .plates {
    display: grid;
    overflow: hidden;
    grid-row: 1;
    grid-template-columns: repeat(3, 1fr);
    grid-template-rows: minmax(0, 1fr);
    gap: 3px;
  }
  figure {
    position: relative;
    overflow: hidden;
    background: #d5e1e7;
  }
  figure:nth-child(n + 4) {
    display: none;
  }
  img {
    position: absolute;
    width: 100%;
    height: 100%;
    animation: come 0.9s ease-out;
    object-fit: cover;
  }
  @keyframes come {
    from {
      opacity: 0;
      scale: 1.05;
    }
  }
  @media (min-width: 1000px) {
    .front {
      grid-template: minmax(max-content, 1fr) / clamp(440px, 36vw, 560px) minmax(0, 1fr);
    }
    main {
      grid-row: 1;
      align-items: stretch;
      padding: 32px clamp(32px, 4.4vw, 72px);
    }
    main > :global(.in) {
      margin: auto 0;
    }
    .plates {
      position: sticky;
      top: 0;
      grid-template-columns: 1.25fr 1fr 1fr;
      grid-template-rows: 1.2fr 1fr 1.05fr;
      grid-auto-flow: dense;
      height: 100dvh;
    }
    figure:nth-child(n) {
      display: block;
    }
    figure:nth-child(1) {
      grid-row: span 2;
    }
    figure:nth-child(5) {
      grid-column: span 2;
    }
  }
</style>
