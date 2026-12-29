<script lang="ts">
  import Icon from '../ui/Icon.svelte';
  import { clock } from '../lib/words.ts';
  import { staging as stage, type Who } from './state.svelte.ts';

  interface Props {
    who: Who;
    name: string;
    /** How large it is drawn. Inside, the phone is always 360 wide. */
    scale: number;
    height: number;
    now: number;
    scan: () => void;
    bare?: boolean;
  }
  const { who, name, scale, height, now, scan, bare = false }: Props = $props();
  let frame: HTMLIFrameElement;
  $effect(() => {
    stage.frames[who] = frame;
  });
  const cut = $derived(stage.cut[who]);
</script>

<figure class={[who, { bare }]} style:width={bare ? undefined : `${360 * scale}px`}>
  <div class="phone" style:width={bare ? '100%' : `${360 * scale}px`} style:height={bare ? '100%' : `${(height + 26) * scale}px`}>
    <div
      class="glass"
      style:width={bare ? '100%' : '360px'}
      style:height={bare ? '100%' : `${height + 26}px`}
      style:scale={bare ? 1 : scale}
    >
      {#if !bare}
        <p class="bar"><b class="num">{clock(now)}</b><Icon name={cut ? 'nosignal' : 'signal'} size={15} /></p>
      {/if}
      <iframe bind:this={frame} title="{name}'s app" src="/{who}#k={stage.keys![who]}"></iframe>
    </div>
  </div>
  <figcaption>
    <span class="name">{name}</span>
    <button
      class="self"
      role="switch"
      aria-checked={stage.auto[who]}
      aria-label="{name}: plays by itself"
      onclick={() => stage.setAuto(who, !stage.auto[who])}
    >
      {stage.auto[who] ? 'By itself' : 'You play'}
    </button>
    <button class="scan" aria-label="Take the {name.toLowerCase()}'s app to a real phone" onclick={scan}>
      <Icon name="scan" size={19} />
    </button>
  </figcaption>
</figure>

<style>
  .phone {
    position: relative;
    overflow: hidden;
    border-radius: 26px;
    background: #fff;
    box-shadow:
      0 0 0 3px #0b1b26,
      0 24px 60px -12px #0b1b2673;
  }
  .glass {
    display: flex;
    flex-direction: column;
    transform-origin: 0 0;
  }
  .bar {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: space-between;
    height: 26px;
    padding: 5px 18px 0;
    font-size: 14px;
  }
  .bar b {
    font-weight: 600;
  }
  .kitchen .bar {
    background: #e6eef2;
  }
  .ride .bar {
    background: #07131b;
    color: #fff;
  }
  iframe {
    display: block;
    flex: 1;
    width: 100%;
    border: 0;
  }
  figcaption {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-top: 12px;
    padding: 3px 3px 3px 12px;
    border-radius: 12px;
    background: #fffffff7;
  }
  .name {
    font: 600 16px var(--show);
  }
  .self {
    margin-left: auto;
    padding: 7px 8px;
    border-radius: 9px;
    color: var(--soft);
    font-size: 14px;
    white-space: nowrap;
  }
  .self:hover {
    background: var(--ice);
  }
  .self[aria-checked='false'] {
    background: var(--go);
    color: var(--ink);
    font-weight: 600;
  }
  .scan {
    display: grid;
    place-items: center;
    width: 34px;
    height: 34px;
    border-radius: 9px;
  }
  .scan:hover {
    background: var(--ice);
  }
  .bare {
    height: 100%;
  }
  .bare .phone {
    border-radius: 0;
    box-shadow: none;
  }
  .bare figcaption {
    display: none;
  }
</style>
