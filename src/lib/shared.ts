// The map and the menu, each of them loaded when somebody needs it. On the page that shows all three apps that is once for all.
import { unpack, type Plan, type PlanFile } from '../city/plan.ts';
import type { Menu } from './menu.ts';
import type { Role, Shop } from './types.ts';

const get = async <T>(path: string): Promise<T> => {
  for (let tries = 0; ; tries++) {
    try {
      const answer = await fetch(path);
      if (answer.ok) return (await answer.json()) as T;
    } catch {
      // No network yet.
    }
    await new Promise((done) => setTimeout(done, Math.min(5000, 400 * 2 ** tries)));
  }
};

class Shared {
  private city?: Promise<Plan>;
  private twelve?: Promise<Menu>;
  private listed?: Promise<Menu>;
  get plan() {
    return (this.city ??= get<PlanFile>('/api/city').then(unpack));
  }
  /** The twelve restaurants of a practice city, which never change. */
  get menu() {
    return (this.twelve ??= get<Shop[]>('/api/menu').then((shops) => ({ version: '', shops })));
  }
  /** Those of the websites. What has changed since then comes over the line. */
  get shops() {
    return (this.listed ??= get<Menu>('/api/shops'));
  }
}
type Host = Window & { luqma?: Shared };

function host(): Host {
  try {
    if (window.parent !== window && window.parent.location.origin === location.origin) return window.parent as Host;
  } catch {
    // Somebody else's page.
  }
  return window;
}

export const shared = () => (host().luqma ??= new Shared());

export const embedded = window.parent !== window;

export type Keys = Partial<Record<Role, string>>;

/** Asks for the keys that belong to this one, or for a new city. */
export async function open(key?: string): Promise<Keys | string> {
  try {
    const answer = await fetch('/api/open', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(key ? { key } : {}),
    });
    const said = (await answer.json()) as Keys & { text?: string };
    if (answer.ok) return said;
    if (answer.status === 404) return open();
    return said.text ?? 'The server does not answer as it should.';
  } catch {
    return 'There is no line to the server.';
  }
}

const read = (name: string): string | null => {
  try {
    return localStorage.getItem(name);
  } catch {
    return null;
  }
};
const write = (name: string, value: string | null) => {
  try {
    if (value === null) localStorage.removeItem(name);
    else localStorage.setItem(name, value);
  } catch {
    // Then the next visit begins in a new city.
  }
};

/** The key for one app: from the address, from the last visit, or a new one. */
export async function keyFor(role: Role): Promise<string | { text: string }> {
  const given = /[#&]k=([a-z0-9]+)/.exec(location.hash)?.[1];
  if (given) {
    if (!embedded) {
      write(`luqma.${role}`, given);
      history.replaceState(null, '', location.pathname + location.search);
    }
    return given;
  }
  const known = read(`luqma.${role}`);
  if (known) return known;
  const all = await open();
  if (typeof all === 'string') return { text: all };
  for (const [one, key] of Object.entries(all)) if (!read(`luqma.${one}`)) write(`luqma.${one}`, key);
  return all[role] ?? { text: 'The server did not send a key.' };
}
export async function allKeys(): Promise<Required<Keys> | { text: string }> {
  const all = await open(read('luqma.screen') ?? undefined);
  if (typeof all === 'string') return { text: all };
  for (const [role, key] of Object.entries(all)) write(`luqma.${role}`, key);
  return all as Required<Keys>;
}
export const forget = (...roles: Role[]) => roles.forEach((role) => write(`luqma.${role}`, null));
export { read, write };
