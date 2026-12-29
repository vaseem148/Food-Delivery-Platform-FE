<script lang="ts">
  // The ID and the first password, in a form in which one can give them away. After that nobody can look them up again.
  import Icon from '../ui/Icon.svelte';
  import type { Key } from './state.svelte.ts';
  import { letter } from './words.ts';

  const { key, name, close }: { key: Key; name: string; close: () => void } = $props();
  const address = `${location.origin}/restaurant`;
  const text = $derived(letter(name, key.id, key.password, address));
  let copied = $state('');
  let whole = $state<HTMLTextAreaElement>();

  const copy = async (what: string, words: string) => {
    try {
      await navigator.clipboard.writeText(words);
      copied = what;
    } catch {
      // Without https the browser does not let us. Then it is marked, and they do it themselves.
      whole?.select();
      copied = document.execCommand('copy') ? what : 'marked';
    }
    setTimeout(() => (copied = ''), 2600);
  };
</script>

<section aria-label="The key of {name}">
  <header>
    <h2>Give this to {name}</h2>
    <button aria-label="Done" data-a="handed" onclick={close}><Icon name="close" size={20} /></button>
  </header>
  <p>You see the password only now. When they have signed in with it, they choose one of their own.</p>
  <dl>
    <div>
      <dt>ID</dt>
      <dd data-key="id">{key.id}</dd>
    </div>
    <div>
      <dt>First password</dt>
      <dd data-key="password">{key.password}</dd>
    </div>
  </dl>
  <textarea bind:this={whole} readonly rows="9" aria-label="The message for {name}" value={text}></textarea>
  <div class="ways">
    <button class="go" data-a="copy" onclick={() => copy('all', text)}>
      <Icon name={copied === 'all' ? 'check' : 'copy'} size={19} />{copied === 'all'
        ? 'Copied'
        : copied === 'marked'
          ? 'Marked, now press Ctrl C'
          : 'Copy the message'}
    </button>
    <a class="plain" href="https://wa.me/?text={encodeURIComponent(text)}" target="_blank" rel="noreferrer">
      <Icon name="send" size={18} />Send it with WhatsApp
    </a>
  </div>
</section>

<style>
  section {
    padding: 20px 22px 22px;
    border-radius: 18px;
    background: var(--go-pale);
  }
  header {
    display: flex;
    align-items: start;
    justify-content: space-between;
    gap: 10px;
  }
  h2 {
    font-size: 27px;
    letter-spacing: -0.03em;
  }
  header button {
    display: grid;
    flex: none;
    place-items: center;
    width: 40px;
    height: 40px;
    margin: -5px -9px 0 0;
    border-radius: 10px;
  }
  header button:hover {
    background: #ffd3bf;
  }
  p {
    padding: 4px 0 14px;
    color: #57483f;
  }
  dl {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 40px;
    padding-bottom: 14px;
  }
  dt {
    color: #57483f;
    font-size: 15px;
  }
  dd {
    font: 600 29px/1.15 var(--show);
    letter-spacing: -0.02em;
    overflow-wrap: anywhere;
    user-select: all;
  }
  textarea {
    display: block;
    width: 100%;
    padding: 12px 14px;
    border: 0;
    border-radius: 12px;
    background: #fff;
    color: var(--ink);
    font-size: 15px;
    line-height: 1.42;
    resize: none;
  }
  .ways {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    padding-top: 10px;
  }
  .ways > * {
    flex: 1 1 210px;
    min-height: 50px;
    white-space: nowrap;
  }
  .ways a {
    background: #fff;
    color: inherit;
    text-decoration: none;
  }
  .ways a:hover {
    background: #fff4ee;
  }
</style>
