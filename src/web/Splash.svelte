<script lang="ts">
  import Mark from '../ui/Mark.svelte';
  const { text = '' }: { text?: string } = $props();
</script>

<div aria-busy="true">
  <Mark size={44} />
  <p>{text}</p>
</div>

<style>
  div {
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 14px;
    height: 100%;
    color: var(--soft);
  }
</style>
