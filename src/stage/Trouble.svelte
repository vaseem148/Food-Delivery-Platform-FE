<script lang="ts">
  import { staging as stage } from './state.svelte.ts';

  const mine = $derived(stage.mine);
  const stageOf = $derived(mine?.stage);
  const riders = $derived(mine?.rider ?? null);
  const ask = (what: string, args: Record<string, unknown> = {}) => stage.link!.ask(what, { order: mine?.id, ...args });
  const cooking = $derived(stageOf === 'cooking');
  const sold = $derived(mine?.lines.findIndex((line) => line.plate === 'wanted') ?? -1);
</script>

<ul>
  <li>
    <button role="switch" aria-checked={stage.cut.ride} onclick={() => stage.setCut('ride', !stage.cut.ride)}>
      <b>Take the rider's network away</b><small>The app keeps every position and every tap, and sends them later.</small><i></i>
    </button>
  </li>
  <li>
    <button role="switch" aria-checked={stage.link?.bad} onclick={() => stage.link!.wish({ bad: !stage.link!.bad })}>
      <b>Let the towers hide the satellites</b><small>
        Positions are 18 m wrong instead of 7, and one in three is missing.
      </small><i></i>
    </button>
  </li>
  <li>
    <button role="switch" aria-checked={stage.cut.eat} onclick={() => stage.setCut('eat', !stage.cut.eat)}>
      <b>Put the customer in a lift</b><small>Their phone loses the line, and finds the truth when it is back.</small><i></i>
    </button>
  </li>
  <li>
    <button disabled={!cooking || sold < 0} onclick={() => ask('missing', { line: sold })}>
      <b>Run out of a dish</b><small>
        {cooking ? 'The kitchen notices it with the pan in its hand.' : 'Only while the kitchen cooks.'}
      </small>
    </button>
  </li>
  <li>
    <button disabled={!cooking} onclick={() => ask('late', { minutes: 5 })}>
      <b>Make the kitchen five minutes late</b><small>
        {cooking ? 'Watch the arrival time.' : 'Only while the kitchen cooks.'}
      </small>
    </button>
  </li>
  <li>
    <button
      disabled={!!riders || !mine}
      onclick={() => {
        stage.tell('ride', { luqma: 'pass' });
        stage.saysNo = true;
        setTimeout(() => (stage.saysNo = false), 2500);
      }}
    >
      <b>Let the rider say no</b><small>
        {stage.saysNo ? 'The rider will refuse the next offer.' : 'The order goes to somebody else.'}
      </small>
    </button>
  </li>
</ul>

<style>
  li + li {
    border-top: 1px solid var(--line);
  }
  button {
    display: grid;
    grid-template-columns: 1fr auto;
    column-gap: 14px;
    width: 100%;
    padding: 10px 14px;
  }
  button:hover:not(:disabled) {
    background: var(--ice);
  }
  b {
    font-weight: 600;
  }
  small {
    grid-row: 2;
    color: var(--soft);
    font-size: 14px;
    line-height: 1.3;
    text-wrap: pretty;
  }
  button:disabled b {
    color: var(--soft);
  }
  i {
    position: relative;
    grid-row: 1 / 3;
    grid-column: 2;
    align-self: center;
    width: 44px;
    height: 26px;
    border-radius: 8px;
    background: #b7c6cf;
  }
  i::after {
    position: absolute;
    top: 3px;
    left: 3px;
    width: 20px;
    height: 20px;
    border-radius: 5.5px;
    background: #fff;
    content: '';
    transition: transform 0.15s;
  }
  [aria-checked='true'] i {
    background: var(--go);
  }
  [aria-checked='true'] i::after {
    transform: translateX(18px);
  }
  /* In a low window the city needs the room. */
  @media (min-width: 1160px) and (max-height: 859px) {
    button {
      align-items: baseline;
    }
    [role='switch'] small {
      display: none;
    }
    @container (min-width: 490px) {
      small {
        grid-row: 1;
        grid-column: 2;
      }
    }
  }
</style>
