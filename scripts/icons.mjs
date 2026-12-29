// node scripts/icons.mjs: draws the icons with which the three apps are installed.
import { readFileSync } from 'node:fs';
import { launch } from './browser.mjs';

const mark = readFileSync('public/icon.svg', 'utf8').match(/d="([^"]+)"/)[1];
const grounds = { eat: '#ffffff', kitchen: '#d7e4ea', ride: '#07131b' };
const browser = await launch();
const page = await browser.newPage();
for (const [app, ground] of Object.entries(grounds))
  for (const size of [192, 512]) {
    await page.setViewport({ width: size, height: size });
    // Telephones cut icons into circles and drops, so everything important stays in the middle.
    await page.setContent(`<body style="margin:0;background:${ground}"><svg style="position:absolute;inset:25%" viewBox="0 0 32 32">
      <path fill="#ff5a1f" d="${mark}"/></svg></body>`);
    await page.screenshot({ path: `public/icons/${app}-${size}.png` });
  }
await browser.close();
