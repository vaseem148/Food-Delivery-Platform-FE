import { existsSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const places = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
];

/** Chrome as it is on this computer. The city is drawn by the graphics card, or by the processor where there is none. */
export function launch(options = {}) {
  const executablePath = places.find((path) => path && existsSync(path));
  if (!executablePath) throw new Error('No Chrome found. Set CHROME_PATH.');
  const draw =
    process.platform === 'win32' && !process.env.CI
      ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']
      : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'];
  return puppeteer.launch({ executablePath, ...options, args: [...draw, ...(options.args ?? [])] });
}
