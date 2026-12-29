<script lang="ts">
  import { eating as app } from './state.svelte.ts';
</script>

<div>
  <h2>Nothing yet</h2>
  <p>What you order is kept here: what it was, what it cost, and when it really came.</p>
  <button class="go" onclick={() => app.toHome()}>See who is cooking</button>
</div>

<style>
  div {
    max-width: 460px;
    padding: 28px 20px;
  }
  h2 {
    font-size: 38px;
    letter-spacing: -0.04em;
  }
  p {
    padding: 8px 0 20px;
    color: var(--soft);
    font-size: 17px;
  }
</style>
