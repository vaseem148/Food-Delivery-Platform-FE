import '@fontsource-variable/funnel-display/wght.css';
import '@fontsource-variable/funnel-sans/wght.css';
import './style.css';
import { mount, type Component } from 'svelte';
import { embedded } from './lib/shared.ts';

const pages: Record<string, { title: string; color: string; load: () => Promise<{ default: Component }> }> = {
  eat: { title: 'Luqma', color: '#ffffff', load: () => import('./eat/Eat.svelte') },
  kitchen: { title: 'Luqma Kitchen', color: '#e6eef2', load: () => import('./kitchen/Kitchen.svelte') },
  ride: { title: 'Luqma Rider', color: '#07131b', load: () => import('./ride/Ride.svelte') },
  // The four websites. They share one city, and everybody signs in.
  order: { title: 'Luqma', color: '#ffffff', load: () => import('./order/Order.svelte') },
  restaurant: { title: 'Luqma Restaurant', color: '#e6eef2', load: () => import('./restaurant/Restaurant.svelte') },
  rider: { title: 'Luqma Rider', color: '#07131b', load: () => import('./rider/Rider.svelte') },
  admin: { title: 'Luqma Admin', color: '#0b1b26', load: () => import('./admin/Admin.svelte') },
};
/** The icons of the app that a website is about. */
const icons: Record<string, string> = { order: 'eat', restaurant: 'kitchen', rider: 'ride', admin: 'ride' };

const name = location.pathname.split('/')[1];
const page = pages[name] ?? {
  title: 'Luqma: three apps, one order',
  color: '#dfe8ed',
  load: () => import('./stage/Stage.svelte'),
};
document.title = page.title;
document.documentElement.dataset.app = pages[name] ? name : 'stage';
document.querySelector('meta[name="theme-color"]')?.setAttribute('content', page.color);
if (pages[name]) {
  // Each app is installed on its own, under its own name.
  const manifest = Object.assign(document.createElement('link'), { rel: 'manifest', href: `/${name}.webmanifest` });
  document.head.append(manifest);
  document.querySelector('link[rel="apple-touch-icon"]')?.setAttribute('href', `/icons/${icons[name] ?? name}-192.png`);
}

// A link with another key, opened in a tab where the app already runs.
if (pages[name] && !icons[name] && !embedded)
  addEventListener('hashchange', () => location.hash.includes('k=') && location.reload());

const target = document.getElementById('app')!;
void page.load().then(({ default: App }) => mount(App, { target }));

/** The next start works without a network. */
async function keep() {
  await navigator.serviceWorker.register('/worker.js');
  const { active } = await navigator.serviceWorker.ready;
  await new Promise((done) => setTimeout(done, 2000));
  // What this page had loaded before the worker was there.
  const loaded = performance.getEntriesByType('resource').map(({ name }) => new URL(name).pathname);
  active?.postMessage(loaded.filter((path) => /^\/(assets\/|food\/|api\/photos\/|api\/(city|menu|shops)$)/.test(path)));
}
if (import.meta.env.PROD && !embedded && 'serviceWorker' in navigator) void keep();
