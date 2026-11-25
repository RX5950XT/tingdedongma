// Records real site footage for the intro video: CDP screencast frames (1920×1080) + when each <audio> clip started.
// usage: node video/rec.cjs <url> <flow: demo|describe> <outDir> [fakeMicWav]
const fs = require('fs');
const path = require('path');
const { chromium } = require(process.env.APPDATA + '/npm/node_modules/@playwright/mcp/node_modules/playwright');

// A visible cursor (headless has none) so viewers can follow each click.
const CURSOR = `(() => {
  const add = () => {
    document.documentElement.style.zoom = '1.2'; // 1600×900 layout rendered at 1920×1080
    const c = document.createElement('div');
    c.id = '__cursor';
    c.style.zoom = String(1 / 1.2); // html is zoomed 1.2×; keep the cursor in viewport pixels
    c.style.cssText = 'position:fixed;left:0;top:0;width:28px;height:28px;margin:-14px 0 0 -14px;border-radius:50%;background:rgba(31,79,163,.28);border:3px solid #1f4fa3;z-index:2147483647;pointer-events:none;transition:transform .15s,opacity .4s;transform:translate(-100px,-100px)';
    document.documentElement.appendChild(c);
    let x = -100, y = -100;
    addEventListener('mousemove', (e) => { x = e.clientX; y = e.clientY; c.style.opacity = '1'; c.style.transform = 'translate(' + x + 'px,' + y + 'px)'; }, true);
    addEventListener('mousedown', () => { c.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(.7)'; }, true);
    addEventListener('mouseup', () => { c.style.transform = 'translate(' + x + 'px,' + y + 'px)'; }, true);
  };
  document.readyState === 'loading' ? addEventListener('DOMContentLoaded', add) : add();
  window.__aud = [];
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    window.__aud.push({ src: this.src, t: Date.now() / 1000 });
    return play.apply(this, arguments);
  };
})();`;

(async () => {
  const [url, flow, out, wav] = process.argv.slice(2);
  const frames = path.join(out, 'frames');
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(frames, { recursive: true });
  const args = ['--autoplay-policy=no-user-gesture-required'];
  if (wav) args.push('--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=' + wav);
  const browser = await chromium.launch({ headless: true, args });
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, permissions: wav ? ['microphone'] : [] });
  await ctx.addInitScript(CURSOR);
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => m.type() === 'error' && errs.push('console: ' + m.text()));

  const meta = { frames: [], marks: [], audio: [] };
  const cdp = await ctx.newCDPSession(page);
  let n = 0;
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    const f = `${String(n++).padStart(5, '0')}.jpg`;
    fs.writeFileSync(path.join(frames, f), Buffer.from(data, 'base64'));
    meta.frames.push({ f, t: metadata.timestamp });
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  const mark = (name) => { meta.marks.push({ name, t: Date.now() / 1000 }); console.log('mark', name); };
  const wait = (ms) => page.waitForTimeout(ms);
  const status = async () => (await page.getByRole('status').first().textContent().catch(() => null))?.trim() || '';
  const waitStatus = async (re, ms) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { if (re.test(await status())) return true; await wait(200); }
    throw new Error('timeout waiting for ' + re + ' last: ' + (await status()));
  };
  const moveTo = async (loc) => {
    await loc.scrollIntoViewIfNeeded();
    const b = await loc.boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 25 });
    await wait(250);
  };
  const tap = async (loc) => { await moveTo(loc); await page.mouse.down(); await wait(90); await page.mouse.up(); };
  const hide = () => page.evaluate(() => { document.getElementById('__cursor').style.opacity = '0'; }); // until the next move
  const btn = (re) => page.getByRole('button', { name: re }).filter({ visible: true }).first();
  const scrollTo = async (top, ms = 1400) => { await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'smooth' }), top); await wait(ms); };
  const scrollToEl = async (loc, offset = 120, ms = 1400) => {
    const y = await loc.evaluate((el, o) => el.getBoundingClientRect().top + window.scrollY - o, offset);
    await scrollTo(y, ms);
  };

  await page.goto(url, { waitUntil: 'networkidle' });
  await page.mouse.move(960, 540);
  await wait(800);
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
  await wait(600);

  if (flow === 'demo') {
    mark('home'); await wait(3500);
    await tap(page.getByRole('tab', { name: /自己出題/ })); mark('own'); await wait(3500);
    await tap(page.getByRole('tab', { name: /挑一題/ })); await wait(1200);
    await tap(page.getByText('推薦先玩這題')); mark('prompt'); await wait(1500);
    const guess = page.locator('#guess-wide');
    await moveTo(guess); await guess.fill('7'); mark('guess'); await wait(3000);
    await tap(btn(/換情境/)); await wait(1200);
    await tap(btn(/看一次完整示範/)); mark('s1'); await hide();
    await waitStatus(/示範 2\/4/, 90000); mark('s2'); await wait(2500);
    await scrollToEl(page.getByText('你講得最清楚的一句').first(), 160); await wait(2500);
    await scrollToEl(page.getByText(/孩子聽到的是/).first(), 140); await wait(800);
    await tap(btn(/聽聽看/)); mark('listen'); await hide();
    await wait(1500);
    await page.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => /聽聽看/.test(b.textContent || '')), null, { timeout: 30000 });
    mark('listen-end'); await wait(1200);
    await scrollTo(0); await wait(600);
    await tap(btn(/下一步：換個說法/)); mark('s3'); await hide();
    await waitStatus(/示範 4\/4/, 90000); mark('s4'); await wait(3500);
    const card = btn(/做成白話詞卡/);
    await scrollToEl(card, 500); await wait(1000);
    await tap(card); mark('card'); await hide(); await wait(4500);
    await scrollTo(400, 1800); await wait(1500);
    mark('end');
  } else if (flow === 'describe') {
    mark('home'); await wait(1000);
    await tap(page.getByText('其他情境')); await wait(800);
    await tap(btn(/說給看不見的人聽/)); mark('prompt'); await wait(3000);
    await tap(btn(/按下開始說/)); mark('live'); await hide();
    await wait(1500); await scrollTo(430, 1500); // captions sit under the picture
    await wait(19000);
    await tap(btn(/說完了/)); mark('report-wait'); await hide();
    await page.getByText(/關鍵|要素|說到/).first().waitFor({ timeout: 40000 });
    mark('report'); await wait(2500);
    await scrollTo(500, 2000); await wait(2500);
    mark('end');
  }

  await wait(500);
  await cdp.send('Page.stopScreencast');
  meta.audio = await page.evaluate(() => window.__aud);
  meta.errors = errs;
  fs.writeFileSync(path.join(out, 'meta.json'), JSON.stringify(meta, null, 1));
  console.log('frames', meta.frames.length, 'audio', meta.audio.length, 'errors', JSON.stringify(errs));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
