<script lang="ts">
  // A tower as a drawing, with one floor lit.
  const { floors, floor, width = 18, height = 30 }: { floors: number; floor: number; width?: number; height?: number } = $props();
  const y = $derived(height - 2 - ((height - 5) * (floor - 0.5)) / Math.max(floors, 1));
</script>

<svg {width} {height} viewBox="0 0 {width} {height}" aria-hidden="true">
  <rect x="1" y="1" width={width - 2} height={height - 2} rx="2" fill="var(--ice)" stroke="var(--faint)" stroke-width="1.5" />
  <rect x="1" y={y - 1.75} width={width - 2} height="3.5" fill="#ff5a1f" />
</svg>
