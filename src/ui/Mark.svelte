<script lang="ts">
  // A square with one bite taken out of it.
  const { size = 28 }: { size?: number } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
  <path
    fill="#ff5a1f"
    d="M8 0h10.2a5.2 5.2 0 0 0 2.6 6.1 5.4 5.4 0 0 0 5 5.2A5.2 5.2 0 0 0 32 13.8V24a8 8 0 0 1-8 8H8a8 8 0 0 1-8-8V8a8 8 0 0 1 8-8z"
  />
</svg>
