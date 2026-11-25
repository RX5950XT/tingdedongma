// Renders each <section> of video/cards.html to video/build/cards/<id>.png (1920×1080).
// usage: node video/cards.cjs   (needs video/build/qr.png — made by video/compose.py --qr)
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require(process.env.APPDATA + '/npm/node_modules/@playwright/mcp/node_modules/playwright');

(async () => {
  const out = path.join(__dirname, 'build', 'cards');
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.goto(pathToFileURL(path.join(__dirname, 'cards.html')).href, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  for (const id of await page.$$eval('section', (s) => s.map((e) => e.id))) {
    await page.locator('#' + id).screenshot({ path: path.join(out, id + '.png') });
    console.log(id);
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
