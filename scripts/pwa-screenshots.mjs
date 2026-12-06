// Screenshot della home per il manifest della PWA (finestra di installazione con anteprima):
//   node scripts/pwa-screenshots.mjs [url]        (default http://localhost:4200)
// Scrive public/screenshots/home-desktop.png (1280x800, "wide") e home-mobile.png (824x1830, "narrow"):
// le dimensioni devono restare quelle dichiarate in public/manifest.webmanifest.
// Da lanciare con l'applicazione avviata e collegata al backend, così la home mostra i bandi veri.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const url = process.argv[2] || 'http://localhost:4200';
const out = new URL('../public/screenshots/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });

const shots = [
  { file: 'home-desktop.png', viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 },
  { file: 'home-mobile.png', viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
];

const browser = await chromium.launch();
for (const shot of shots) {
  const context = await browser.newContext({ ...shot, locale: 'it-IT' });
  // niente avviso di installazione né banner dei cookie nello screenshot
  await context.addInitScript(() => {
    try { localStorage.setItem('install-banner-dismissed', String(Date.now())); } catch (e) {}
  });
  const page = await context.newPage();
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: out + shot.file });
  console.log('scritto', out + shot.file);
  await context.close();
}
await browser.close();
