import type { Cooking } from './state.svelte.ts';

/** A new order rings until somebody has said yes or no to it. */
export function bell(app: Cooking) {
  const calls = $derived(app.of('placed').length > 0 && !app.quiet);
  $effect(() => {
    if (!calls) return;
    app.ring();
    const again = setInterval(() => app.ring(), 5000);
    return () => clearInterval(again);
  });
}
