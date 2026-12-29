// Who is signed in on one of the four websites. The browser remembers that with a cookie which no script can read.
import type { Me, Practice, Site } from '../lib/types.ts';

type Said = { me: Me | null; practice?: Practice | null };

const soon = (tries: number) => new Promise((done) => setTimeout(done, Math.min(5000, 400 * 2 ** tries)));

export class Account {
  readonly site: Site;
  /** Undefined until the server has answered, and null for nobody. */
  me = $state.raw<Me | null | undefined>();
  /** The accounts that everybody may try, where the server has any. */
  practice = $state.raw<Practice | null>(null);
  /** The server cannot be reached. */
  away = $state(false);

  constructor(site: Site) {
    this.site = site;
  }

  /** A short name for what this browser keeps of the account. */
  get tag(): string {
    let hash = 7;
    for (const letter of this.me?.mail ?? this.me?.name ?? '') hash = (hash * 31 + letter.codePointAt(0)!) >>> 0;
    return `${this.site}.${hash.toString(36)}`;
  }
  get guest() {
    return Boolean(this.me && !this.me.mail);
  }

  async start() {
    for (let tries = 0; ; tries++) {
      const said = await this.call<Said>('me');
      this.away = typeof said === 'string';
      if (typeof said !== 'string') {
        [this.practice, this.me] = [said.practice ?? null, said.me];
        return;
      }
      await soon(tries);
    }
  }

  /** What the server says, or in words why not. */
  async call<T>(path: string, method = 'GET', body?: unknown): Promise<T | string> {
    const json = { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body ?? {}) };
    try {
      const answer = await fetch(`/api/${this.site}/${path}`, {
        method,
        ...(method === 'GET' ? {} : body instanceof Blob ? { body } : json),
      });
      const said = (await answer.json()) as T & { text?: string };
      return answer.ok ? said : (said.text ?? 'The server does not answer as it should.');
    } catch {
      return 'There is no line to the server.';
    }
  }
  /** Nothing when it has worked. */
  private async doing(path: string, method: string, body?: unknown): Promise<string> {
    const said = await this.call<Said>(path, method, body);
    if (typeof said === 'string') return said;
    this.me = said.me;
    return '';
  }

  join = (name: string, mail: string, password: string) => this.doing('join', 'POST', { name, mail, password });
  enter = (mail: string, password: string) => this.doing('enter', 'POST', { mail, password });
  look = () => this.doing('try', 'POST');
  change = (what: { name?: string; home?: [number, number, number]; password?: [string, string] }) =>
    this.doing('me', 'POST', what);

  /** Everything of this person has to leave the page as well, so it begins from the start. */
  private again = () => location.assign(`/${this.site}`);
  private going = false;
  private async out(path: string, method: string, body?: unknown): Promise<string> {
    this.going = true;
    const said = await this.call(path, method, body);
    this.going = typeof said !== 'string';
    if (typeof said === 'string') return said;
    this.again();
    return '';
  }
  leave = () => this.out('leave', 'POST');
  remove = (password: string) => this.out('me', 'DELETE', { password });
  /** The line was closed because nobody is signed in any more, or somebody else is. On the way out it can close early. */
  lost = () => (this.going ? this.again() : location.reload());

  /** Asks until there is an answer, because an empty book would be a wrong one. */
  async past<T>(): Promise<T[]> {
    for (let tries = 0; ; tries++) {
      const said = await this.call<T[]>('past');
      if (typeof said !== 'string') return said;
      await soon(tries);
    }
  }
}
