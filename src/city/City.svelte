<script lang="ts">
  import { onMount } from 'svelte';
  import type { Plan } from './plan.ts';
  import { Scene, type Picture } from './scene.ts';
  import { Sharpness } from './sharpness.ts';

  interface Props {
    plan: Plan;
    /** Asked before every picture. Null leaves the last one as it is. */
    picture: (dt: number, time: number) => Picture | null;
    ready?: (scene: Scene) => void;
    shown?: () => void;
    /** Pictures a second, at most. */
    rate?: number;
    /** Points of the canvas for one of the screen, at most. */
    sharp?: number;
    shade?: number;
    label: string;
  }
  const { plan, picture, ready, shown, rate = 60, sharp = 1.5, shade = 2048, label }: Props = $props();

  let own: HTMLCanvasElement;
  let failed = $state('');

  onMount(() => {
    const canvas = own;
    let scene: Scene;
    try {
      scene = new Scene(canvas, plan, { shade });
    } catch (error) {
      console.error(error);
      failed = 'This browser cannot draw the city. Everything else goes on without it.';
      return;
    }
    ready?.(scene);
    let [frame, last, wait, over] = [0, 0, 1, false];
    const points = new Sharpness(Math.min(devicePixelRatio, sharp), 1000 / rate);
    let seen = true;
    const size = () => {
      const [w, h] = [canvas.clientWidth, canvas.clientHeight].map((side) => Math.max(1, Math.round(side * points.scale)));
      if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
    };
    const draw = (t: number) => {
      if (over) return;
      frame = requestAnimationFrame(draw);
      const gap = t - last;
      // The first call after a picture says how long that one has kept the browser busy. Where it is long, the rest of the
      // page gets its turn before the next one.
      wait ||= gap > 100 ? Math.min(gap * 1.6, 3000) : 1000 / rate - 3;
      if (!seen || gap < wait) return;
      [last, wait] = [t, 0];
      const next = picture(Math.min(gap / 1000, 0.25), t / 1000);
      if (!next) return;
      size();
      scene.draw(next);
      shown?.();
      points.took(gap);
    };
    const watch = new IntersectionObserver(([entry]) => (seen = entry.isIntersecting));
    watch.observe(canvas);
    const lost = (event: Event) => {
      event.preventDefault();
      failed = 'The city has to be drawn again. Please load the page once more.';
    };
    canvas.addEventListener('webglcontextlost', lost);
    frame = requestAnimationFrame(draw);
    return () => {
      over = true;
      cancelAnimationFrame(frame);
      watch.disconnect();
      canvas.removeEventListener('webglcontextlost', lost);
      scene.gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  });
</script>

<div role="img" aria-label={label}><canvas bind:this={own}></canvas></div>
{#if failed}<p>{failed}</p>{/if}

<style>
  div,
  canvas {
    width: 100%;
    height: 100%;
  }
  p {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    padding: 24px;
    background: var(--ice);
    color: var(--soft);
    text-align: center;
  }
</style>
