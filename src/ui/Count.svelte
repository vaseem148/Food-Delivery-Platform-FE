<script lang="ts">
  import Icon from './Icon.svelte';
  interface Props {
    n: number;
    of: string;
    change: (by: number) => void;
    least?: number;
    most?: number;
    small?: boolean;
    unit?: string;
  }
  const { n, of, change, least = 1, most = 9, small = false, unit = '' }: Props = $props();
</script>

<div class={{ small }} role="group" aria-label={of}>
  <button aria-label="Less" disabled={n <= least} onclick={() => change(-1)}><Icon name="minus" size={small ? 18 : 22} /></button>
  <output class="num">
    {n}{#if unit}<small>{unit}</small>{/if}
  </output>
  <button aria-label="More" disabled={n >= most} onclick={() => change(1)}><Icon name="plus" size={small ? 18 : 22} /></button>
</div>

<style>
  div {
    display: flex;
    align-items: center;
    height: 54px;
    border: 1.5px solid var(--line);
    border-radius: 12px;
  }
  button {
    display: grid;
    place-items: center;
    width: 46px;
    height: 100%;
  }
  button:hover:not(:disabled) {
    color: var(--go-deep);
  }
  button:disabled {
    color: #a9b8c1;
  }
  output {
    flex: 1;
    min-width: 26px;
    font-size: 19px;
    font-weight: 600;
    text-align: center;
  }
  small {
    padding-left: 4px;
    color: var(--soft);
    font: 15px var(--text);
  }
  .small {
    height: 44px;
  }
  .small button {
    width: 40px;
  }
  .small output {
    min-width: 18px;
    font-size: 16px;
  }
</style>
