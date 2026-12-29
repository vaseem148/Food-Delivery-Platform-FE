// The backend, cloned next to this folder: under the name of its repository, or under the short one.
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

export const here = resolve(import.meta.dirname, '..');
export const backend = [process.env.LUQMA_API, '../Food-Delivery-Platform-BE', '../luqma-api']
  .filter(Boolean)
  .map((path) => resolve(here, path))
  .find(existsSync);

const built = ['luqma.exe', 'luqma'].map((name) => backend && join(backend, 'target/release', name));
export const program = [process.env.LUQMA, ...built]
  .filter(Boolean)
  .map((path) => resolve(here, path))
  .find(existsSync);
