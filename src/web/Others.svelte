<script lang="ts">
  // The ways to the other websites, for whoever stands in front of the wrong door.
  import type { Site } from '../lib/types.ts';
  const { here }: { here: Site } = $props();
  const doors: { site: Site; name: string }[] = [
    { site: 'order', name: 'Hungry' },
    { site: 'restaurant', name: 'Restaurant' },
    { site: 'rider', name: 'Rider' },
    { site: 'admin', name: 'Admin' },
  ];
</script>

<nav aria-label="The other websites">
  {#each doors.filter(({ site }) => site !== here) as { site, name } (site)}<a href="/{site}">{name}</a>{/each}
  <a href="/">All on one screen</a>
</nav>

<style>
  nav {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 20px;
    padding-top: 26px;
  }
  a {
    padding: 6px 0;
    color: var(--soft);
    font-size: 15px;
    text-underline-offset: 4px;
  }
  a:hover {
    color: var(--ink);
  }
</style>
