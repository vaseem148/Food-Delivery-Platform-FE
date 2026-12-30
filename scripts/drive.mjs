// Lives through evenings with real browsers, against a server of its own.
//
//   pnpm build
//   pnpm drive phones [folder]    three people with a phone each. The server is killed twice on the way
//   pnpm drive stage [folder]     the page with all three plays an order by itself, and then somebody touches a phone
//   pnpm drive trouble [folder]   no network, a dish that is sold out, a rider who says no
//   pnpm drive pages [folder]     every page of the apps in nine sizes, with axe
//   pnpm drive weight             what a phone has to load, how soon it shows something, and a start without a network
//   pnpm drive accounts [folder]  two people sign up, a kitchen signs in, and an order goes through all of them
//   pnpm drive opening [folder]   the admin opens a restaurant: its ID, its own password, its first dish and first order
//   pnpm drive order [folder]     every page of the customer's website in nine sizes, with axe
//   pnpm drive restaurant [folder], pnpm drive rider [folder] and pnpm drive admin [folder]   the same for the other three
//
// The server is the backend next door, built with --release, and serves `dist`. With a folder it leaves pictures there.
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { here, program } from './backend.mjs';
import { launch } from './browser.mjs';

const [, , what = 'phones', folder] = process.argv;
const all = ['phones', 'stage', 'trouble', 'pages', 'weight', 'accounts', 'order', 'restaurant', 'rider', 'opening', 'admin'];
const PORT = Number(process.env.PORT ?? 4281 + all.indexOf(what));
const web = `http://localhost:${PORT}`;
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

let bad = 0;
const check = (good, text) => {
  if (!good) bad++;
  console.log(`${good ? 'ok  ' : 'FAIL'} ${text}`);
  // On GitHub this puts the text on the page of the run, where one can read it without opening the log.
  if (!good && process.env.GITHUB_ACTIONS) console.log(`::error::${what}: ${text.replaceAll('\n', '%0A')}`);
};
setTimeout(() => (check(false, 'this takes too long'), process.exit(1)), process.env.CI ? 1_500_000 : 300_000).unref();
if (folder) await mkdir(folder, { recursive: true });

// ---- the server ----------------------------------------------------------------------------------------------------

if (!program) throw new Error('Build the server first: cargo build --release in the backend, or say where it is in LUQMA.');
const state = await mkdtemp(join(tmpdir(), 'luqma-drive-'));
let server;
async function start() {
  server = spawn(program, {
    env: {
      ...process.env,
      PORT,
      STATE: state,
      WEB_DIR: join(here, 'dist'),
      RUST_LOG: 'warn',
      // The clock of the shared city is ten times as fast as ours. Here nobody wants to wait for the food even so long.
      ...(['accounts', 'opening'].includes(what) && !process.env.CI && { SPEED: 30 }),
    },
    stdio: 'inherit',
  });
  for (let i = 0; !(await fetch(`${web}/api/health`).catch(() => null))?.ok; i++) {
    if (i > 200) throw new Error('The server does not start.');
    await pause(100);
  }
}
/** Without a word, as when somebody pulls the plug. */
async function kill() {
  const gone = new Promise((r) => server.once('exit', r));
  server.kill('SIGKILL');
  await gone;
}
await start();

/** A new practice city, and its four keys. */
const open = async () => {
  const answer = await fetch(`${web}/api/open`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{}',
  });
  return answer.json();
};
/** The big screen without its page: it knows everything about the city, and can turn the clock. */
class Watcher {
  wires = new Map();
  constructor(key) {
    this.key = key;
    this.call();
  }
  call() {
    this.socket = new WebSocket(`${web.replace('http', 'ws')}/api/live`);
    // Node does not always say that a line is closed which never was open.
    let gone = false;
    const again = () => {
      if (!gone && !this.over) setTimeout(() => this.call(), 300);
      gone = true;
    };
    this.socket.onopen = () => this.say({ key: this.key });
    this.socket.onmessage = ({ data }) => {
      const said = JSON.parse(data);
      if (said.k === 'view') this.view = said.view;
      if (said.k === 'clock') this.now = said.now;
      if (said.k === 'wire') for (const wire of said.wires) this.wires.set(`${wire.order} ${wire.n}`, wire);
    };
    this.socket.onclose = again;
    this.socket.onerror = again;
  }
  say(what) {
    this.socket.send(JSON.stringify(what));
  }
  async until(hope, test) {
    for (const begin = Date.now(); !(this.view && test(this.view)); await pause(50))
      if (Date.now() - begin > 45_000) throw new Error(`The city does not come to this: ${hope}`);
  }
}

// ---- people in front of screens --------------------------------------------------------------------------------------

const browser = await launch({
  args: [
    '--hide-scrollbars',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
  ],
});
const phone = { width: 390, height: 844, touch: true };

/** What somebody can do with one page, or with one of the phones on the big screen. */
function person(name, page, frame = page) {
  const me = {
    page,
    frame,
    /** Waits for something, and leaves a picture when it does not happen. */
    async until(hope, test, ...about) {
      if (page === frame) await page.bringToFront();
      await frame.waitForFunction(test, { polling: 60 }, ...about).catch(async (error) => {
        const file = join(folder ?? tmpdir(), `luqma-${what}-${name.replace(/\W+/g, '-')}.png`);
        await page.screenshot({ path: file });
        throw new Error(`${name} waits for ${hope}. See ${file}. ${error.message}`);
      });
    },
    /** Presses the button that says this, or the one with this name in the code. */
    async press(text) {
      const find = (text) => {
        const all = [...document.querySelectorAll('button, a, label, [role="switch"]')].filter((e) => e.checkVisibility());
        const says = (e) => [e.dataset.a, e.getAttribute('aria-label'), e.innerText.trim().replace(/\s+/g, ' ')];
        const fits = all.filter((e) => !e.disabled && says(e).some((s) => s?.startsWith(text)));
        return fits.find((e) => says(e).includes(text)) ?? fits[0];
      };
      await me.until(`“${text}”`, new Function('text', `return Boolean((${find})(text))`), text);
      await frame.evaluate(new Function('text', `(${find})(text)?.click()`), text);
    },
    sees: (text, part = 'body') =>
      me.until(
        `“${text}” in ${part}`,
        (t, p) => [...document.querySelectorAll(p)].some((e) => e.innerText.replace(/\s+/g, ' ').includes(t)),
        text,
        part,
      ),
    text: (part) => frame.$eval(part, (e) => e.innerText.replace(/\s+/g, ' ').trim()),
    async type(label, text) {
      const field = `[aria-label="${label}"]`;
      await me.until(`the field “${label}”`, (field) => document.querySelector(field), field);
      await frame.focus(field);
      await frame.$eval(field, (e) => e.select?.());
      await page.keyboard.type(text);
    },
    async picture(name) {
      if (folder) await page.screenshot({ path: join(folder, `${name}.png`) });
    },
  };
  return me;
}

async function look(name, path, { width = 1440, height = 900, touch = false, context } = {}) {
  const own = context ?? (await browser.createBrowserContext());
  const page = await own.newPage();
  page.setDefaultTimeout(process.env.CI ? 240_000 : 45_000);
  await page.setViewport({ width, height, isMobile: touch, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1 });
  page.on('pageerror', (e) => check(false, `${name}: ${e.stack ?? e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/net::ERR|Failed to load|WebSocket connection/.test(m.text()))
      check(false, `${name}: ${m.text()}`);
  });
  await page.goto(web + path, { waitUntil: 'load' });
  return { ...person(name, page), context: own };
}
/** The phones on the big screen. */
async function phonesOf(page) {
  const of = async (who) => {
    const element = await page.waitForSelector(`iframe[src^="/${who}"]`);
    const frame = await element.contentFrame();
    await frame.waitForSelector('main');
    return person(who, page, frame);
  };
  return { eat: await of('eat'), kitchen: await of('kitchen'), ride: await of('ride') };
}
const fils = (text) => Math.round(Number(text.replace(/[^\d.]/g, '')) * 100);

// ---- three people with a phone each ------------------------------------------------------------------------------------

async function phones() {
  const keys = await open();
  const city = new Watcher(keys.screen);
  const [eat, kitchen, ride] = await Promise.all([
    look('customer', `/eat#k=${keys.eat}`, phone),
    look('kitchen', `/kitchen#k=${keys.kitchen}`, { width: 1180, height: 820, touch: true }),
    look('rider', `/ride#k=${keys.ride}`, phone),
  ]);
  await eat.sees('Closest kitchens first');
  await kitchen.sees('Smash & Salt');
  await ride.sees('Waiting for the next ride');
  // Browsers are silent until somebody has touched the page.
  for (const [one, x, y] of [
    [kitchen, 640, 36],
    [ride, 190, 300],
  ]) {
    await one.page.bringToFront();
    await one.page.evaluate(() => {
      const real = AudioContext.prototype.createOscillator;
      window.notes = 0;
      AudioContext.prototype.createOscillator = function () {
        window.notes++;
        return real.call(this);
      };
    });
    await one.page.touchscreen.tap(x, y);
  }

  // Up to the forty-first floor of another tower.
  await eat.press('door');
  await eat.type('Find your tower', 'Princess');
  await eat.press('Princess Tower');
  await eat.frame.focus('[role="slider"]');
  for (let i = 0; i < 8; i++) await eat.page.keyboard.press('PageDown');
  for (let i = 0; i < 4; i++) await eat.page.keyboard.press('PageUp');
  const floor = await eat.frame.$eval('[role="slider"]', (e) => Number(e.getAttribute('aria-valuenow')));
  check(floor === 41, `the floor is chosen with the keyboard: ${floor}`);
  await pause(300);
  await eat.picture('1-door');
  await eat.press('Bring it here');
  await eat.sees('Princess Tower', 'header');
  await pause(600);
  await eat.picture('2-kitchens');

  await eat.press('shop:4');
  await eat.sees('At your door in');
  await eat.press('dish:4:0');
  await eat.press('Second patty');
  await pause(400);
  await eat.picture('3-dish');
  await eat.press('add');
  // The phone's own button goes back one step, and not out of the app.
  await eat.press('dish:4:2');
  await eat.sees('Salted fries', '[role="dialog"]');
  await eat.page.goBack();
  await eat.until(
    'the menu',
    () => !document.querySelector('[role="dialog"]') && document.querySelector('h1').innerText === 'Smash & Salt',
  );
  await eat.press('dish:4:2');
  await eat.press('More');
  await eat.press('add');
  await eat.press('basket');
  await eat.press('tip:500');
  await eat.type('A word for the kitchen or rider', 'Please do not ring, the baby sleeps');
  await eat.page.keyboard.press('Tab');
  const total = fils(await eat.text('[data-a="order"] .num'));
  await eat.picture('4-basket');

  // The server is gone at the moment when somebody presses the button.
  await kill();
  await eat.sees('No network');
  await eat.press('order');
  await eat.sees('Sending', '[data-a="order"]');
  check(true, `an order over ${total / 100} is pressed while nobody listens`);
  await start();
  await eat.sees('Waiting for Smash & Salt to say yes');
  await kitchen.until('one ticket', () => document.querySelectorAll('article.mine').length === 1);
  const id = await kitchen.text('article.mine h3');
  await city.until('the order', (view) => view.mine);
  const { mine } = city.view;
  check(
    String(mine.id) === id && mine.total === total,
    `and arrives when the server is back, as order ${mine.id} over ${mine.total / 100}`,
  );
  await kitchen.sees('Please do not ring', 'article.mine');
  await kitchen.until('a second ring', () => window.notes >= 4);
  check(true, 'the kitchen rings, and rings again while nobody answers');
  await pause(500);
  await kitchen.picture('5-ticket');
  await kitchen.press('More');
  await kitchen.press(`accept:${id}`);
  await eat.sees('Smash & Salt is cooking');
  await eat.page.reload();
  await eat.sees('Smash & Salt is cooking', 'h1');
  await kitchen.until('one ticket', () => document.querySelectorAll('article.mine').length === 1);
  check(true, `order ${id} is accepted once`);

  await ride.sees('Take it');
  await ride.until('a ring', () => window.notes >= 3);
  await pause(1200);
  await ride.picture('6-offer');
  await ride.press('take');
  await kitchen.until('the dishes', (id) => document.querySelector(`[data-a="ready:${id}"]`)?.classList.contains('go'), id);
  await kitchen.press(`ready:${id}`);
  await eat.sees('Packed and ready');
  await ride.press('picked');
  await ride.sees('Princess Tower, floor 41');
  await eat.sees('is on the way');
  await pause(2500);
  await Promise.all([ride.picture('7-street'), eat.picture('8-street')]);

  // And once more, with the food in the street.
  await kill();
  await ride.sees('No network', '.strip');
  await pause(1500);
  await start();
  await ride.until('the line', () => !document.querySelector('.strip')?.innerText.includes('No network'));
  check(true, 'the server was killed on the way, and the ride goes on');
  await eat.sees('is in your tower');
  await pause(1500);
  await Promise.all([ride.picture('9-tower'), eat.picture('10-tower')]);
  await ride.sees('Ask for the four digits');
  await eat.sees('is at your door');
  const code = (await eat.frame.$$eval('.code span', (all) => all.map((e) => e.innerText))).join('');
  await pause(600);
  await eat.picture('11-door');
  const wrong = code === '1111' ? '2222' : '1111';
  for (const digit of wrong) await ride.press(`key:${digit}`);
  await ride.until('a no', () => document.querySelector('[role="alert"]'));
  check(true, `a wrong code: “${await ride.text('[role="alert"]')}”`);
  await ride.page.keyboard.type(code);
  await ride.sees('earned');
  await eat.sees('Enjoy your meal');
  await eat.press('star:5');
  await eat.sees('Thank you.');
  await pause(500);
  await eat.picture('12-done');
  await ride.picture('13-paid');

  const paid = fils(await eat.text('.sum .num'));
  check(paid === total, `paid is what the basket said: ${paid / 100}`);
  const story = await eat.text('ol');
  for (const part of ['You ordered', 'said yes', 'took the ride', 'has the food', 'in your tower', 'Handed over'])
    if (!story.includes(part)) check(false, `“${part}” is missing in: ${story}`);
  const money = city.view.money;
  const of = (who) => (account) => account === who || (typeof account === 'object' && who in account);
  const sum = (who) =>
    money.filter((m) => of(who)(m.to)).reduce((s, m) => s + m.fils, 0) -
    money.filter((m) => of(who)(m.from)).reduce((s, m) => s + m.fils, 0);
  check(
    sum('shop') + sum('rider') + sum('luqma') === paid,
    `restaurant ${sum('shop') / 100}, rider ${sum('rider') / 100}, Luqma ${sum('luqma') / 100}: together what was paid`,
  );
  await kitchen.press('Ring for a new order');
  const bell = await kitchen.frame.$eval('[aria-label="Ring for a new order"]', (e) => e.getAttribute('aria-pressed'));
  check(bell === 'false', 'the kitchen can switch its bell off');
  await eat.press('Back');
  await eat.press('Your orders');
  await eat.sees('Handed over at');
  const times = [...city.wires.values()].filter((w) => String(w.order) === id).flatMap((w) => w.shown.map(([, ms]) => ms));
  times.sort((a, b) => a - b);
  check(times.length > 6, `painted on the other phones after ${times.map((ms) => Math.round(ms)).join(', ')} ms`);
  city.over = true;
}

// ---- the big screen -----------------------------------------------------------------------------------------------------

async function stage() {
  const me = await look('screen', '/');
  await me.until('three phones', () => document.querySelectorAll('iframe').length === 3);
  const { eat, kitchen, ride } = await phonesOf(me.page);
  await Promise.all([eat.sees('Closest kitchens first'), kitchen.sees('Smash & Salt'), ride.sees('Waiting for the next ride')]);
  await me.sees('They play by themselves');
  await pause(1500);
  await me.picture('1-begin');
  await eat.sees('Smash & Salt is cooking');
  await me.sees('Kitchen says yes', '.facts');
  await me.picture('2-cooking');
  await me.sees('Rider has the bag', '.facts');
  await pause(5000);
  await me.picture('3-street');
  await me.until('the crosses', () => document.querySelectorAll('.raw').length > 2);
  const astray = await me.page.evaluate(() => {
    const place = (e) => e.getBoundingClientRect();
    const rider = place([...document.querySelectorAll('.tag')].find((e) => e.innerText.includes('Rafiq')));
    const far = [...document.querySelectorAll('.raw')].map(place).map((at) => Math.hypot(at.x - rider.x, at.y - rider.y));
    return Math.round(Math.min(...far));
  });
  check(astray < 130, `what the rider's phone reports is drawn where the rider is, ${astray} pixels away`);
  await me.sees('Rider in the tower', '.facts');
  await pause(5500);
  await me.picture('4-tower');
  await me.sees('Rider at the door', '.facts');
  const rows = await me.page.$$eval('.facts tbody tr', (all) =>
    all.map((row) => [...row.querySelectorAll('td:not(.time)')].map((td) => td.innerText)),
  );
  const told = rows.flat().filter((text) => /\d m?s$/.test(text));
  check(told.length >= rows.length, `what one has done was painted by the others after ${told.join(', ')}`);
  check(rows.filter((row) => row.includes('did it')).length >= 2, 'the table says who did it');
  await me.sees('Where the AED', '.facts');
  await pause(700);
  await me.picture('5-money');
  const paid = fils(await me.text('.split h2'));
  const parts = (await me.page.$$eval('.split dd', (all) => all.map((e) => e.innerText))).map(fils);
  check(
    parts.length === 3 && parts.reduce((a, b) => a + b) === paid,
    `AED ${paid / 100} are ${parts.map((n) => n / 100).join(' + ')}`,
  );
  await eat.sees('Thank you.');
  check(true, 'one whole order without a hand on the mouse');

  // From here the customer is played by a person.
  const box = await (await me.page.$('iframe[src^="/eat"]')).boundingBox();
  await me.page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.32);
  await me.until('the switch', () => document.querySelector('figure.eat .self')?.getAttribute('aria-checked') === 'false');
  check((await me.text('figure.eat .self')) === 'You play', 'one touch, and the phone belongs to whoever touched it');
  // Which buttons there are says where in the app somebody is.
  const where = () => eat.frame.$$eval('[data-a]', (all) => all.map((e) => e.dataset.a).join(' '));
  const before = await where();
  await pause(6000);
  check((await where()) === before, 'and nobody else presses anything on it');
  await me.press('Customer: plays by itself');
  await me.until('the switch', () => document.querySelector('figure.eat .self')?.getAttribute('aria-checked') === 'true');
  await eat.until(
    'the next page',
    (before) => [...document.querySelectorAll('[data-a]')].map((e) => e.dataset.a).join(' ') !== before,
    before,
  );
  check(true, 'and plays by itself again');

  // An offer lasts forty seconds. At this speed they are over after two.
  await me.press('20×');
  const cooks = () => document.querySelector('h1')?.innerText.match(/^(.+) is cooking$/)?.[1];
  const next = await (await eat.frame.waitForFunction(cooks, { polling: 60 })).jsonValue();
  await ride.sees(next, '.who');
  check(true, 'twenty times as fast, and the rider still takes the order in time');
  await me.press('Make trouble');
  await me.press('Begin the evening again');
  await Promise.all([ride.sees('Waiting for the next ride'), eat.sees('Closest kitchens first'), kitchen.sees('Smash & Salt')]);
  check(!/called off/.test(await ride.text('main')), 'the evening begins again on all three phones');

  // On a phone the three apps are three tabs.
  const own = await look('screen on a phone', '/', phone);
  await own.until('the tabs', () => document.querySelectorAll('nav button').length === 4);
  await own.press('Rider');
  await own.until('the rider', () => document.querySelector('iframe[src^="/ride"]')?.checkVisibility());
  await pause(1500);
  await own.picture('6-phone');
  check(true, 'on a phone they are tabs');

  // A code for a real phone.
  await me.press("Take the rider's app to a real phone");
  await me.until('the code', () => document.querySelector('dialog[open] svg[role="img"] path')?.getAttribute('d').length > 1000);
  const address = await me.page.$eval('dialog[open] p', (e) => e.innerText);
  check(/Wi-Fi/.test(address), 'a QR code takes one of the apps to a real phone');
  await pause(300);
  await me.picture('7-scan');
  await me.press('Close');
}

// ---- what goes wrong ----------------------------------------------------------------------------------------------------

async function trouble() {
  const me = await look('screen', '/');
  await me.until('three phones', () => document.querySelectorAll('iframe').length === 3);
  const { eat, ride } = await phonesOf(me.page);
  await me.press('Make trouble');
  await eat.sees('is cooking');
  const first = await eat.text('.lines li');
  await me.press('Let the rider say no');
  await me.press('Run out of a dish');
  await eat.sees('is sold out');
  await me.picture('1-sold-out');
  await eat.until('an answer', () => !document.querySelector('.ask'));
  const now = await eat.text('.lines li');
  check(now !== first, `sold out: “${first}” becomes “${now}”`);
  await me.press('Make the kitchen five minutes late');
  await eat.sees('The kitchen needs 5 more minutes', 'ol');
  check(true, 'the customer reads that the kitchen is late');
  await me.sees('Rider says no', '.facts');
  await me.sees('Rider takes it', '.facts');
  const names = await eat.text('ol');
  check(!/Closed|refus|says no/.test(names), 'somebody else takes the ride, and the customer is not bothered with it');
  for (const part of ['is on the way', 'is in your tower', 'Enjoy your meal']) await eat.sees(part);
  await eat.sees('Closest kitchens first');

  // The second order: the rider's phone loses the network in the street.
  await ride.sees('Nami', '.who');
  await ride.sees('Put the phone in its holder');
  await pause(2500);
  await me.press("Take the rider's network away");
  await ride.sees('kept on this phone', '.strip');
  await me.sees('no network, position estimated', '.tag');
  await me.picture('2-no-network');
  await pause(2500);
  await me.press("Take the rider's network away");
  await ride.sees('saved positions sent', '.strip');
  const sent = await ride.frame.$$eval('.strip', (all) =>
    all.map((e) => e.innerText.trim()).find((text) => text.includes('sent')),
  );
  check(true, `after the tunnel: ${sent}`);
  await me.press("Take the rider's network away");
  await eat.sees('is at your door');
  check(true, 'the rider goes on without a network, up to the door');
  await me.press("Take the rider's network away");
  await eat.sees('Enjoy your meal');
  check(true, 'and the food is handed over');
}

// ---- every page ---------------------------------------------------------------------------------------------------------

// The one with 844 is a phone that lies on its side.
const widths = [320, 360, 390, 430, 768, 844, 1024, 1280, 1920];
const size = (me, width) =>
  me.page.setViewport({
    width,
    height: width === 844 ? 390 : width < 700 ? 780 : 860,
    isMobile: width < 1000,
    hasTouch: width < 1000,
  });

const found = new Map();
let axe;
/** Nothing leaves the page, nothing is too small for a finger, and axe has nothing to say. */
async function inspect(me, name, width) {
  axe ??= await readFile(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
  await pause(350);
  // A menu that is still fading in is hard to read, and that is all right.
  await me.page.waitForFunction(() =>
    document.getAnimations().every((one) => one.playState !== 'running' || one.effect.getComputedTiming().endTime === Infinity),
  );
  const wide = await me.page.evaluate(() => {
    const out = [];
    const { innerWidth: w } = window;
    if (document.documentElement.scrollWidth > w) out.push(`the page is ${document.documentElement.scrollWidth} wide`);
    for (const e of document.querySelectorAll('body *')) {
      if (!e.checkVisibility() || e.closest('canvas, svg, .strip, .tag, .mark, .raw, .hide, iframe')) continue;
      const box = e.getBoundingClientRect();
      if (box.width && (box.right > w + 1 || box.left < -1)) out.push(`${e.tagName} ${e.className} leaves the page`);
      const style = getComputedStyle(e);
      const cut = e.scrollWidth > e.clientWidth + 1 && style.overflowX === 'hidden' && style.textOverflow !== 'ellipsis';
      // What is one pixel wide is there for people who listen to the page.
      if (cut && e.clientWidth > 1 && e.innerText?.trim() && e.children.length === 0)
        out.push(`“${e.innerText.slice(0, 40)}” is cut`);
    }
    const small = [...document.querySelectorAll('button, a, select, input')].filter((e) => {
      const { width, height } = (e.type === 'checkbox' ? e.closest('label') : e).getBoundingClientRect();
      return e.checkVisibility() && width > 1 && !e.closest('p') && (width < 24 || height < 24);
    });
    for (const e of small) out.push(`${e.innerText || e.ariaLabel} is too small for a finger`);
    return [...new Set(out)];
  });
  for (const one of wide) check(false, `${name} at ${width}: ${one}`);
  await me.page.evaluate(axe);
  const { violations } = await me.page.evaluate(() =>
    window.axe.run(document, { resultTypes: ['violations'], iframes: false, elementRef: false }),
  );
  for (const { id, impact, nodes } of violations)
    if (!found.has(`${name} ${id}`)) {
      found.set(`${name} ${id}`, impact);
      check(false, `${name} at ${width}: ${id} (${impact}), ${nodes[0].target} ${nodes[0].failureSummary.split('\n')[1] ?? ''}`);
    }
  if (folder && [390, 844, 1280].includes(width)) await me.picture(`${name.replace(/\W+/g, '-')}-${width}`);
}

async function pages() {
  const keys = await open();
  const city = new Watcher(keys.screen);
  const eat = await look('customer', `/eat#k=${keys.eat}`, phone);
  await eat.sees('Closest kitchens first');
  for (const width of widths) {
    await size(eat, width);
    await inspect(eat, 'kitchens', width);
    await eat.press('shop:4');
    await inspect(eat, 'restaurant', width);
    await eat.press('dish:4:0');
    await inspect(eat, 'dish', width);
    await eat.press('add');
    await eat.press('basket');
    await inspect(eat, 'basket', width);
    await eat.page.goBack();
    await eat.sees('Avocado cheeseburger');
    await eat.page.goBack();
    await eat.press('door');
    await inspect(eat, 'door', width);
    await eat.press('Back');
    await eat.press('Search for a dish');
    await eat.type('Dish or restaurant', 'rice');
    await inspect(eat, 'search', width);
    await eat.press('Search for a dish');
  }
  await eat.press('basket');
  await eat.press('order');
  await eat.sees('to say yes');

  const kitchen = await look('kitchen', `/kitchen#k=${keys.kitchen}`, phone);
  await kitchen.sees('Accept');
  const ride = await look('rider', `/ride#k=${keys.ride}`, phone);
  await ride.sees('Waiting for the next ride');
  for (const width of widths) {
    for (const [me, name] of [[eat, 'track'], [kitchen, 'tickets'], [ride, 'no ride']]) {
      await size(me, width);
      await inspect(me, name, width);
    } // prettier-ignore
    await kitchen.press('Dishes that are sold out');
    await inspect(kitchen, 'what is sold', width);
    await kitchen.press('Close');
  }
  // Quick until the rider is asked. That lasts forty seconds, and without a graphics card there is no time for all four sizes.
  const rider = new Watcher(keys.ride);
  city.say({ id: crypto.randomUUID(), do: 'accept', order: city.view.mine.id, minutes: 10 });
  city.say({ pace: { times: 60 } });
  await rider.until('the rider is asked', (view) => view.offer);
  city.say({ pace: { times: 1 } });
  rider.over = true;
  await ride.sees('Take it');
  const enough = Date.now() + 18_000;
  for (const width of [844, 320, 1280, 768]) {
    if (Date.now() > enough) break;
    await size(ride, width);
    await inspect(ride, 'offer', width);
  }
  await ride.press('take');
  for (const width of widths) {
    await size(ride, width);
    await inspect(ride, 'ride', width);
  }
  await size(eat, 390);
  await eat.press('Back');
  await eat.press('Your orders');
  for (const width of widths) {
    await size(eat, width);
    await inspect(eat, 'orders', width);
  }
  city.over = true;

  const screen = await look('screen', `/`);
  for (const width of widths) {
    await size(screen, width);
    await screen.until('the city', () => document.querySelector('canvas'));
    await inspect(screen, 'screen', width);
    await screen.press('Make trouble');
    await inspect(screen, 'trouble', width);
    await screen.press('Make trouble');
  }
  check(true, `17 pages, ${widths.length} widths`);
}

// ---- what it costs --------------------------------------------------------------------------------------------------------

async function weight() {
  const keys = await open();
  const cost = async (name, path, ready, most) => {
    const context = await browser.createBrowserContext();
    const page = await context.newPage();
    await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    const line = await page.createCDPSession();
    await line.send('Network.enable');
    // What the worker fetches for the next visit comes out of the browser's own cache.
    await line.send('Network.setBypassServiceWorker', { bypass: true });
    await line.send('Network.clearBrowserCache');
    const kinds = {};
    const of = new Map();
    line.on('Network.responseReceived', ({ requestId, response }) => of.set(requestId, new URL(response.url).pathname));
    line.on('Network.loadingFinished', ({ requestId, encodedDataLength }) => {
      const path = of.get(requestId) ?? '';
      const kind = path.startsWith('/food') ? 'photos' : path.startsWith('/api') ? 'map and menu' : path.endsWith('.woff2') ? 'fonts' : 'code';
      kinds[kind] = (kinds[kind] ?? 0) + encodedDataLength;
    }); // prettier-ignore
    const begin = performance.now();
    await page.goto(web + path);
    await page.waitForFunction((text) => document.body.innerText.includes(text), { polling: 20 }, ready);
    const ms = Math.round(performance.now() - begin);
    await pause(700);
    const all = Object.values(kinds).reduce((a, b) => a + b, 0);
    const parts = Object.entries(kinds).map(([kind, n]) => `${kind} ${Math.round(n / 1024)}`);
    check(all / 1024 < most, `${name}: ${Math.round(all / 1024)} KB (${parts.join(', ')}), there after ${ms} ms`);
    await context.close();
  };
  await cost('customer', `/eat#k=${keys.eat}`, 'Closest kitchens first', 900);
  await cost('kitchen', `/kitchen#k=${keys.kitchen}`, 'Smash & Salt', 100);
  await cost('rider', `/ride#k=${keys.ride}`, 'Waiting for the next ride', 300);

  // One visit is enough: the second one begins without a server.
  const me = await look('customer', `/eat#k=${keys.eat}`, phone);
  await me.sees('Closest kitchens first');
  await me.until('the worker', () => navigator.serviceWorker.controller);
  await pause(4000);
  await kill();
  await me.page.reload({ waitUntil: 'load' });
  await me.sees('No network. This opens as soon as it is back.');
  check(true, 'the app starts although there is no server');
  await start();
  await me.sees('Closest kitchens first');
  check(true, 'and opens when there is one');
}

// ---- four websites, four logins ----------------------------------------------------------------------------------------

const secret = 'a walk by the water';
/** What the server says in its practice accounts. */
const practice = 'marina-walk';
async function signIn(me, mail, password) {
  await me.type(mail.includes('@') ? 'E-mail' : 'Restaurant ID', mail);
  await me.type('Password', password);
  await me.press('enter');
}
async function signUp(me, name) {
  await me.press('fresh');
  await me.type('Your name', name);
  await signIn(me, `${name.toLowerCase()}@example.com`, secret);
}

/** Others order too, and their rides are not the one that this is about. */
const offered = (rider, ...places) =>
  rider.until(
    `a ride from ${places.join(' to ')}`,
    (places) => {
      const way = document.querySelector('.panel .legs')?.innerText;
      if (!way || way === self.passed) return false;
      if (places.every((place) => way.includes(place))) return true;
      self.passed = way;
      document.querySelector('[data-a="pass"]').click();
      return false;
    },
    places,
  );

async function accounts() {
  const [guest, kitchen, rider] = await Promise.all([
    look('customer', '/order'),
    look('restaurant', '/restaurant', { width: 1280, height: 800 }),
    look('rider', '/rider', phone),
  ]);
  await signUp(rider, 'Sami');
  await rider.sees('You are off duty');
  await signUp(guest, 'Noor');
  await guest.sees('Where do you live?');
  await guest.type('Find your tower', 'Princess');
  await guest.press('Princess Tower');
  await guest.frame.focus('[role="slider"]');
  for (let i = 0; i < 12; i++) await guest.page.keyboard.press('PageDown');
  for (let i = 0; i < 4; i++) await guest.page.keyboard.press('PageUp');
  await pause(1500);
  await guest.picture('1-door');
  await guest.press('here');
  await guest.sees('floor 41 of Princess Tower');
  check(true, 'somebody signs up as a customer and says where they live');

  await signIn(kitchen, 'dosa', 'open sesame');
  await kitchen.until('a no', () => document.querySelector('form [role="alert"]'));
  check(true, `the restaurant with a wrong password: “${await kitchen.text('form [role="alert"]')}”`);
  // What is copied out of a message brings a space along.
  await signIn(kitchen, 'dosa', `${practice} `);
  await kitchen.sees('Karama Dosa Room', 'header');

  await guest.type('Dish or restaurant', 'masala dosa');
  await guest.press('Masala dosa');
  await guest.press('add');
  await guest.type('A word for the kitchen or rider', 'The bell is broken, please knock');
  await guest.page.keyboard.press('Tab');
  const total = fils(await guest.text('[data-a="order"] .num'));
  await guest.picture('2-basket');
  await guest.press('order');
  await guest.sees('Waiting for Karama Dosa Room to say yes');
  await kitchen.until('one ticket', () => document.querySelectorAll('article.mine').length === 1);
  const id = await kitchen.text('article.mine h3');
  const ticket = await kitchen.text('article.mine');
  check(ticket.includes('Noor') && ticket.includes('please knock'), `order ${id} over ${total / 100} rings at the restaurant`);
  check(!/Princess|floor|4104/i.test(await kitchen.text('body')), 'which reads a name, and not where Noor lives');
  await kitchen.picture('3-ticket');
  await kitchen.press(`accept:${id}`);
  await guest.sees('Karama Dosa Room is cooking');

  // Everybody stays signed in when the server falls over.
  await kill();
  await start();
  await Promise.all([guest, kitchen].map((me) => me.until('the line', () => !document.body.innerText.includes('No network'))));
  await kitchen.until('one ticket', () => document.querySelectorAll('article.mine').length === 1);
  check(true, 'the server was killed, and nobody has to sign in again');

  await rider.press('Go on duty');
  await offered(rider, 'Karama Dosa Room', 'Princess Tower');
  check(true, 'a rider who has just signed up is asked');
  check(!/Noor|flat/i.test(await rider.text('.panel')), 'and learns the flat only with the bag in the hand');
  await rider.picture('4-offer');
  await rider.press('take');
  await kitchen.until('the dishes', (id) => document.querySelector(`[data-a="ready:${id}"]`)?.classList.contains('go'), id);
  await kitchen.press(`ready:${id}`);
  await rider.press('picked');
  await rider.sees('Princess Tower, floor 41');
  await rider.sees('please knock');
  await guest.sees('is on the way');
  await pause(1500);
  await guest.picture('5-street');
  await rider.sees('Noor says:');
  const says = (await rider.text('.says')).replaceAll(' ', '');
  const code = (await guest.frame.$$eval('.code span', (all) => all.map((e) => e.innerText))).join('');
  check(/^\d{4}$/.test(code) && says === code, `at the door Noor says what is on the screen: ${says}`);
  await rider.picture('6-door');
  await rider.page.keyboard.type(code);
  await rider.sees('earned');
  await guest.sees('Enjoy your meal');
  await guest.press('star:4');
  await guest.sees('Thank you.');
  check(fils(await guest.text('.sum .num')) === total, 'the price is still the one of the basket');

  // What is left of it: one order in the books of three people.
  await kitchen.press('Today');
  await kitchen.sees('brought you', 'h1');
  await kitchen.press('History');
  await kitchen.press(id);
  await kitchen.until('the order', (id) => document.querySelector('.sheet .big')?.innerText === id, id);
  const [food, , taken] = (await kitchen.page.$$eval('.sheet dl dd', (all) => all.map((e) => e.innerText))).map(fils);
  check(taken === Math.round(food * 0.82), `the restaurant gets ${taken / 100} of ${food / 100}`);
  await pause(400);
  await kitchen.picture('7-history');
  await rider.press('Go off duty');
  await rider.press('Rides and money');
  await rider.sees('today', '.page h1');
  const earned = fils(await rider.text('.page h1'));
  check(earned > 700 && taken + earned < total, `and the rider ${earned / 100}`);
  await pause(400);
  await rider.picture('8-money');

  await guest.press('N Noor');
  await guest.press('leave');
  await guest.sees('Dinner, all');
  const locked = () => guest.page.evaluate(() => fetch('/api/order/past').then((answer) => answer.status));
  check((await locked()) === 401, 'signed out, and the orders are behind the door');
  await signIn(guest, 'noor@example.com', secret);
  await guest.press('Orders');
  await guest.sees('Karama Dosa Room', 'nav');
  check(true, 'signed in again, and they are there');
  await pause(400);
  await guest.picture('9-orders');

  await guest.press('N Noor');
  await guest.press('Delete my account');
  await guest.frame.focus('form:has([data-a="delete"]) input');
  await guest.page.keyboard.type(secret);
  await guest.press('delete');
  await guest.sees('Dinner, all');
  await signIn(guest, 'noor@example.com', secret);
  await guest.until('a no', () => document.querySelector('form [role="alert"]'));
  await kitchen.page.reload();
  await kitchen.sees('Former customer', '.sheet');
  check(!(await kitchen.text('main')).includes('Noor'), 'deleted for good: the restaurant keeps its sums, and no name');
}

/** Writes into a field of a form, by its name in the code. */
async function write(me, name, text) {
  const field = `form [name="${name}"]`;
  await me.until(`the field “${name}”`, (field) => document.querySelector(field), field);
  await me.frame.focus(field);
  await me.frame.$eval(field, (e) => e.select());
  await me.page.keyboard.type(text);
}

async function opening() {
  const [admin, guest] = await Promise.all([look('admin', '/admin'), look('customer', '/order', phone)]);
  await Promise.all([admin, guest].map((me) => me.press('practice')));
  await guest.sees('Bait Zeitoun');
  await admin.press('Restaurants');
  await admin.press('new-shop');
  await write(admin, 'name', 'Zaatar House');
  await write(admin, 'food', 'Lebanese bakery');
  await write(admin, 'tower', 'Marina Pinn');
  await admin.press('Marina Pinnacle');
  await write(admin, 'about', 'Flatbread from a stone oven, from six in the morning');
  await write(admin, 'share', '20');
  await pause(1800);
  await admin.picture('1-new');
  await admin.press('open-shop');
  await admin.sees('Give this to Zaatar House');
  const [id, first] = [await admin.text('[data-key="id"]'), await admin.text('[data-key="password"]')];
  check(id === 'zaatar-house' && /^\w{4}-\w{4}-\w{4}$/.test(first), `a new restaurant, with the ID ${id} and a first password`);
  const letter = await admin.page.$eval('textarea[readonly]', (e) => e.value);
  check(
    [`${web}/restaurant`, id, first].every((part) => letter.includes(part)),
    'all of it is in the message for them',
  );
  await admin.picture('2-handover');
  check(!(await guest.text('body')).includes('Zaatar House'), 'without a dish no customer sees it');

  const cook = await look('cook', '/restaurant', { width: 1280, height: 800 });
  await signIn(cook, id, first);
  await cook.sees('Now a password of your own');
  await cook.picture('3-own-password');
  await write(cook, 'own', secret);
  await cook.press('own');
  await cook.sees('What do you cook?');
  check(true, 'they sign in with it, and choose a password that nobody else knows');
  await cook.press('add-dish');
  await write(cook, 'dish', 'Zaatar flatbread');
  await write(cook, 'part', 'From the oven');
  await write(cook, 'about', 'Wild thyme, sesame, olive oil, straight from the stone');
  await write(cook, 'price', '14.50');
  await write(cook, 'minutes', '4');
  await cook.press('photos');
  await cook.press('photo:falafel');
  await pause(300);
  await cook.picture('4-dish');
  await cook.press('save');
  await cook.sees('Zaatar flatbread', 'main');
  await cook.press('add-dish');
  await write(cook, 'dish', 'Labneh and honey');
  await write(cook, 'part', 'Next to it');
  await write(cook, 'price', '19');
  await (await cook.page.$('input[type="file"]')).uploadFile(join(here, 'public/food/tiramisu.webp'));
  await cook.until('the photo', () => document.querySelector('form img').src.includes('/api/photos/'));
  await cook.press('save');
  await cook.sees('Labneh and honey', 'main');
  await cook.until('its photo', () => [...document.querySelectorAll('main img')].every((e) => e.complete && e.naturalWidth));
  await cook.picture('5-menu');
  await guest.sees('Zaatar House');
  const { shops } = await (await fetch(`${web}/api/shops`)).json();
  check(shops.at(-1).dishes[1].about === '', 'two dishes, one of them with a photo of their own, and customers see it at once');

  await guest.page.goto(`${web}/order/${id}`, { waitUntil: 'load' });
  await guest.sees('Zaatar flatbread');
  await guest.picture('6-customer');
  // The house writes another price while somebody looks at the menu.
  await admin.press('handed');
  await admin.press('edit:0');
  await write(admin, 'price', '16');
  await admin.press('save');
  await guest.until('the new price', () => /flatbread[^]*\b16\b/.test(document.body.innerText));
  await guest.press('Zaatar flatbread');
  await guest.press('add');
  await guest.page.goto(`${web}/order/basket`, { waitUntil: 'load' });
  await guest.press('order');
  await guest.sees('Waiting for Zaatar House to say yes');
  await cook.press('Orders');
  await cook.until('one ticket', () => document.querySelectorAll('article.mine').length === 1);
  const order = await cook.text('article.mine h3');
  await cook.press(`accept:${order}`);
  await admin.press('Live');
  await admin.press(`order:${order}`);
  await admin.sees('The kitchen said');
  await admin.sees('Hana, Cayan Tower, floor 48');
  await pause(1500);
  await admin.picture('7-live');
  check(true, `order ${order} of a real customer cooks there, and the admin follows it`);
  await cook.until('the dishes', (id) => document.querySelector(`[data-a="ready:${id}"]`)?.classList.contains('go'), order);
  await cook.press(`ready:${order}`);
  await guest.sees('is at your door');
  await guest.sees('Enjoy your meal');
  await cook.press('Today');
  await cook.sees('brought you', 'h1');
  await admin.press('Money');
  await admin.sees('Zaatar House', 'table');
  const row = await admin.page.$$eval('tbody tr', (all) => all.map((e) => [...e.children].map((one) => one.innerText)));
  const [, orders, , , food, theirs] = row.find(([name]) => name === 'Zaatar House');
  check(
    Number(orders) >= 1 && Math.abs(fils(theirs) / fils(food) - 0.8) < 0.05,
    `in the books: ${food} of food, ${theirs} for them`,
  );
  await admin.picture('8-money');

  await admin.page.goto(`${web}/admin/restaurants/${id}`, { waitUntil: 'load' });
  await admin.press('off');
  await admin.press('off-sure');
  await cook.sees('Luqma has taken Zaatar House off the list');
  await guest.page.goto(`${web}/order`, { waitUntil: 'load' });
  await guest.sees('Bait Zeitoun');
  check(!(await guest.text('body')).includes('Zaatar House, '), 'taken off the list, and the kitchen knows why nothing rings');
  await admin.press('back-on');
  await guest.sees('Lebanese bakery');
  await admin.press('password');
  await admin.press('password-sure');
  await admin.sees('Give this to Zaatar House');
  const again = await admin.text('[data-key="password"]');
  await cook.sees('The kitchen says when.');
  await signIn(cook, id, secret);
  await cook.until('a no', () => document.querySelector('form [role="alert"]'));
  await signIn(cook, id, again);
  await cook.sees('Now a password of your own');
  check(again !== first, 'a forgotten password: a new one from the house, and the old one is worth nothing');
}

/** One page after the other, in every size. What has been opened on it is opened again when the browser has loaded it anew. */
async function every(me, name, path, ready, arrange) {
  if (path) await me.page.goto(web + path, { waitUntil: 'load' });
  for (const width of widths) {
    await size(me, width);
    await me.sees(ready);
    await arrange?.();
    await inspect(me, name, width);
  }
}

async function order() {
  const me = await look('customer', '/order');
  await every(me, 'sign in', '', 'Dinner, all');
  await every(me, 'new here', '', 'Dinner, all', () => me.press('fresh'));
  await size(me, 1280);
  await me.press('look');
  await every(me, 'first door', '/order', 'Where do you live?');
  await size(me, 1280);
  await me.press('here');
  await every(me, 'nothing yet', '/order/orders', 'Nothing yet');
  await every(me, 'guest', '/order/account', 'Keep it');
  await me.press('leave');
  await me.press('practice');
  await me.sees('Hana');
  await every(me, 'kitchens', '/order', 'Bait Zeitoun');
  await every(me, 'search', '/order', 'Bait Zeitoun', async () => {
    if (!(await me.page.$('[aria-label="Dish or restaurant"]'))) await me.press('Search for a dish');
    await me.type('Dish or restaurant', 'chicken');
    await me.sees('Chicken shawarma');
  });
  await every(me, 'restaurant', '/order/smash', 'One very hot plate');
  await every(me, 'dish', '/order/smash/cheeseburger', 'Second patty');
  await me.press('add');
  await every(me, 'basket', '/order/basket', 'Tip for the rider');
  await every(me, 'orders', '/order/orders', 'Your orders');
  await every(me, 'account', '/order/account', 'A practice account');
  await me.page.goto(`${web}/order/basket`);
  await me.press('order');
  // The kitchen says yes after a second or two. A slow computer never gets to show that it was asked.
  await me.until('the page of the order', () => /\/orders\/\d+$/.test(location.pathname));
  for (const width of widths) {
    await size(me, width);
    await me.sees('Order ');
    await inspect(me, 'track', width);
  }
}

async function restaurant() {
  const me = await look('restaurant', '/restaurant');
  await every(me, 'sign in', '', 'gives you an ID');
  await me.press('practice');
  await me.sees('Taking orders');
  await every(me, 'orders', '/restaurant', 'New');
  await every(me, 'menu', '/restaurant/menu', 'Salted fries');
  await every(me, 'write a dish', '/restaurant/menu', 'Salted fries', async () => {
    if (!(await me.page.$('[role="dialog"], dialog'))) await me.press('edit:0');
    await me.sees('Under which heading');
  });
  await every(me, 'today', '/restaurant/today', 'When they ordered');
  await every(me, 'history', '/restaurant/history', 'History');
  const id = await me.text('main li a > b');
  await every(me, 'one order', `/restaurant/history/${id}`, 'For you');
  await every(me, 'account', '/restaurant/account', 'A practice account');
  await every(me, 'stop', '/restaurant', 'New', async () => {
    if (!(await me.page.$('[role="alertdialog"]'))) await me.press('open');
  });
  await me.press('shut');
  await every(me, 'closed', '/restaurant', 'Take orders again');
}

async function rider() {
  const me = await look('rider', '/rider');
  await every(me, 'sign in', '', 'Ride when you want to.');
  await every(me, 'new here', '', 'Ride when you want to.', () => me.press('fresh'));
  await size(me, 1280);
  await me.press('look');
  await every(me, 'guest', '/rider/account', 'Keep it');
  await every(me, 'no money yet', '/rider/earned', 'No ride has ended today yet');
  await me.press('Back to the map');
  await me.press('Account');
  await me.press('leave');
  await me.press('practice');
  await me.sees('You are off duty');
  await every(me, 'no ride', '/rider', 'You are off duty');
  await every(me, 'money', '/rider/earned', 'The last seven days');
  await every(me, 'account', '/rider/account', 'A practice account');
  await me.press('Back to the map');
  await me.press('Go on duty');
  // The next ride comes when somebody is hungry. At this hour that can take a minute.
  me.page.setDefaultTimeout(240_000);
  await me.sees('Take it');
  // An offer lasts for twenty-five seconds.
  const enough = Date.now() + 15_000;
  for (const width of [844, 320, 1280, 768]) {
    if (Date.now() > enough) break;
    await size(me, width);
    await inspect(me, 'offer', width);
  }
  await me.press('take');
  for (const width of widths) {
    await size(me, width);
    await inspect(me, 'ride', width);
  }
}

async function admin() {
  const me = await look('admin', '/admin');
  await every(me, 'sign in', '', 'Keep the evening moving.');
  await me.press('practice');
  await me.sees('since midnight');
  await every(me, 'live', '/admin', 'since midnight');
  await every(me, 'riders', '/admin/live/riders', 'Waits for an order');
  await every(me, 'one rider', '/admin/live/rider/3', 'rides');
  await me.press('Live');
  // The one that takes longest is still there after all sizes.
  await me.until('an order', () => document.querySelector('.rows [data-a^="order:"]'));
  const id = (await me.page.$$eval('.rows [data-a^="order:"]', (all) => all.at(-1).dataset.a)).split(':')[1];
  await every(me, 'one order', `/admin/live/${id}`, 'All open orders');
  await every(me, 'restaurants', '/admin/restaurants', '12 restaurants');
  await every(me, 'one restaurant', '/admin/restaurants/smash', 'Signs in with');
  await every(me, 'new restaurant', '/admin/new', 'Which tower it is in');
  await every(me, 'orders', '/admin/orders', 'What went out');
  await every(me, 'money', '/admin/money', 'Every restaurant');
  await every(me, 'account', '/admin/account', 'A practice account');
}

const journeys = { phones, stage, trouble, pages, weight, accounts, order, restaurant, rider, opening, admin };
if (!journeys[what]) throw new Error(`There is no journey “${what}”.`);
const begin = Date.now();
await journeys[what]().catch((error) => check(false, error.message));
console.log(`${what}: ${bad ? `${bad} wrong` : 'all good'}, ${Math.round((Date.now() - begin) / 1000)} s`);
await browser.close();
server.kill();
await pause(300);
await rm(state, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
process.exit(bad ? 1 : 0);
