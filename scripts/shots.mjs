// Screenshots of the page at common screen sizes, with Khai Tun held in each of his moods.
// Run with `npm run shots` (see README). Builds the site in "shots" mode (the same as production,
// plus a small handle to hold Khai Tun still in one action), serves it locally, then saves
// PNGs into ./shots. Nothing here is part of the site itself.

import { spawn, execSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const PORT = 4179;
const URL = `http://localhost:${PORT}/`;
const OUT = 'shots';

const SCREENS = [
  { name: 'phone', width: 390, height: 844, isMobile: true },
  { name: 'tablet-portrait', width: 820, height: 1180, isMobile: true },
  { name: 'tablet-landscape', width: 1180, height: 820, isMobile: true },
  { name: 'laptop', width: 1440, height: 900 },
  { name: 'wide', width: 2560, height: 1080 },
];
const ACTIONS = ['sit', 'stand', 'sniff', 'lie', 'walk'];
const THEMES = ['dark', 'light'];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForServer() {
  for (let tries = 0; tries < 60; tries++) {
    try {
      if ((await fetch(URL)).ok) return;
    } catch {}
    await sleep(250);
  }
  throw new Error(`The preview server didn't start on ${URL}`);
}

execSync('npx vite build --mode shots --outDir dist-shots', { stdio: 'inherit' });
const server = spawn('npx', ['vite', 'preview', '--mode', 'shots', '--outDir', 'dist-shots', '--port', String(PORT), '--strictPort'], {
  stdio: 'ignore',
});

try {
  await waitForServer();
  mkdirSync(OUT, { recursive: true });
  // SwiftShader gives WebGL without a GPU
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

  for (const theme of THEMES) {
    for (const screen of SCREENS) {
      const context = await browser.newContext({
        viewport: { width: screen.width, height: screen.height },
        deviceScaleFactor: 1,
        isMobile: screen.isMobile ?? false,
        hasTouch: screen.isMobile ?? false,
        colorScheme: theme,
      });
      // answer the privacy banner up front so it doesn't cover the page
      await context.addInitScript(() => {
        localStorage.setItem('consent', JSON.stringify({ version: 1, at: new Date().toISOString(), preferences: false, weather: false }));
      });
      const page = await context.newPage();
      page.on('pageerror', (error) => console.error(`[${screen.name}] page error:`, error.message));
      page.on('console', (message) => message.type() === 'error' && console.error(`[${screen.name}]`, message.text()));
      await page.goto(URL);
      await page.waitForFunction(() => window.__khaiTun, null, { timeout: 15000 });
      // let the name finish typing and the layout settle
      await sleep(2600);

      for (const action of ACTIONS) {
        await page.evaluate((name) => window.__khaiTun.hold(name), action);
        await sleep(action === 'lie' ? 2500 : 1600);
        const frames = action === 'walk' ? 3 : 1;
        for (let frame = 0; frame < frames; frame++) {
          const file = `${OUT}/${theme}-${screen.name}-${action}${frames > 1 ? `-${frame + 1}` : ''}.png`;
          await page.screenshot({ path: file });
          console.log('saved', file);
          if (frame < frames - 1) await sleep(180);
        }
      }
      await context.close();
    }
  }
  await browser.close();
} finally {
  server.kill();
}
