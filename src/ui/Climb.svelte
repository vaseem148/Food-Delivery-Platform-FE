<script lang="ts">
  // The way of the food as it really is: along the street, and then up.
  interface Props {
    /** How much of the street is done, from 0 to 1. */
    street: number;
    /** How much of the climb. */
    up: number;
    floor: number;
    floors: number;
    /** Nobody knows exactly. */
    guess?: boolean;
    still?: boolean;
  }
  const { street, up, floor, floors, guess = false, still = false }: Props = $props();
  const [left, base, ground, top] = [8, 262, 86, 8];
  const share = $derived(Math.max(0.3, Math.min(1, floor / Math.max(floors, 1))));
  const high = $derived(ground - (ground - top - 4) * share);
  const x = $derived(left + (base - left) * street);
  const y = $derived(ground - (ground - high) * up);
</script>

<svg
  viewBox="0 0 320 96"
  role="img"
  aria-label="{Math.round(street * 100)} percent of the way, {Math.round(up * 100)} percent of the climb"
>
  <path d="M{base + 7} {ground}V{top}h38V{ground}" fill="var(--ice)" stroke="var(--line)" stroke-width="1.5" />
  {#each Array.from({ length: 11 }, (_, i) => i) as i (i)}
    <path d="M{base + 13} {ground - 7 - i * 6.6}h26" stroke="var(--line)" stroke-width="2" />
  {/each}
  <path d="M{base + 7} {high}h38" stroke="var(--go)" stroke-width="4" />
  <path
    d="M{left} {ground}H{base}V{high}"
    fill="none"
    stroke="var(--line)"
    stroke-width="4"
    stroke-linecap="round"
    stroke-linejoin="round"
  />
  <path
    d="M{left} {ground}H{x}{up > 0 ? `V${y}` : ''}"
    fill="none"
    stroke="var(--ink)"
    stroke-width="4"
    stroke-linecap="round"
    stroke-linejoin="round"
    stroke-dasharray={guess ? '2 8' : undefined}
  />
  <rect
    class={{ beat: !still }}
    x={x - 8}
    y={y - 8}
    width="16"
    height="16"
    rx="4.5"
    fill="var(--go)"
    stroke="#fff"
    stroke-width="2.5"
  />
</svg>

<style>
  svg {
    width: 100%;
    height: auto;
    overflow: visible;
  }
  .beat {
    transform-box: fill-box;
    transform-origin: center;
    animation: beat 1.6s ease-in-out infinite;
  }
  @keyframes beat {
    50% {
      transform: scale(1.14);
    }
  }
</style>
