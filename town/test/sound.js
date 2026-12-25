// How loud each part of the town is, so no game is far quieter or louder than the rest. Prints a table; it does not pass or fail.
//   NODE_PATH=$(npm root -g) node town/test/sound.js   (after town/build.py)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../dist/town');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' };
(async () => {
  const server = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split(/[?#]/)[0])); if (f.endsWith('/') || f === ROOT) f = path.join(f, 'index.html');
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
  await new Promise(ok => server.listen(0, ok));
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  await ctx.addInitScript(() => {
    try { localStorage.setItem('lmg3d_quality', '2'); } catch (e) {}
    window.__lv = [];
    const connect = AudioNode.prototype.connect, taps = new WeakMap();
    AudioNode.prototype.connect = function (to, ...rest) {
      if (to && to === this.context.destination) {
        let a = taps.get(this.context);
        if (!a) { a = this.context.createAnalyser(); a.fftSize = 2048; taps.set(this.context, a); const d = new Float32Array(2048);
          setInterval(() => { a.getFloatTimeDomainData(d); let s = 0, m = 0; for (const v of d) { s += v * v; m = Math.max(m, Math.abs(v)); } window.__lv.push([Math.sqrt(s / d.length), m]); }, 40); }
        connect.call(this, a);
      }
      return connect.call(this, to, ...rest);
    };
  });
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(`http://localhost:${server.address().port}/index.html`); await p.waitForFunction(() => window.__grBooted && window.__town, null, { timeout: 120000 });
  const cdp = await ctx.newCDPSession(p);
  const hold = async (sel, ms) => { const c = await p.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, sel);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 1, ...c }] }); await p.waitForTimeout(ms); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  const report = (name, lv) => { const loud = lv.map(x => x[0]).filter(x => x > 0.001).sort((a, b) => a - b), q = (f) => loud.length ? loud[Math.floor(f * (loud.length - 1))] : 0;
    const db = (v) => v > 0 ? (20 * Math.log10(v)).toFixed(0) : '-'; console.log(name.padEnd(14), 'typical', db(q(0.5)).padStart(4), 'loud', db(q(0.95)).padStart(4), 'peak', db(Math.max(0, ...lv.map(x => x[1]))).padStart(4), 'dB   sounding', loud.length, 'of', lv.length); };
  const reset = () => Promise.all(p.frames().map(f => f.evaluate(() => { window.__lv.length = 0; }).catch(() => {})));
  await p.tap('#twCard [data-ok]');
  await reset(); await hold('#gasBtn', 5000); report('town driving', await p.evaluate(() => window.__lv));
  for (const id of ['pane', 'dough', 'weed', 'tide', 'bale']) {
    await p.tap('#twJobs'); await p.tap(`#twCard [data-site="${id}"]`); await p.tap('#twCard [data-go]'); await p.waitForTimeout(4000);
    const f = p.frames().find(f => /games\//.test(f.url()));
    const play = await f.$('button:has-text("Play")'); if (play && await play.isVisible()) { await play.tap().catch(() => {}); await p.waitForTimeout(1500); }
    await f.evaluate(() => { window.__lv.length = 0; });
    let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 16; i++) { const x = 90 + rnd() * 660, y = 70 + rnd() * 290;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 1, x, y }] });
      for (let k = 1; k < 8; k++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ id: 1, x: x + Math.sin(k) * 60, y: y + Math.cos(k) * 30 }] }); await p.waitForTimeout(60); }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(150); }
    report(id, await f.evaluate(() => window.__lv));
    await p.evaluate(() => window.__town.twFrameClose()); await p.waitForTimeout(500);
  }
  await p.tap('#twJobs'); await p.tap('#twCard [data-site="at_grandpa"]'); await p.tap('#twCard [data-leaf]'); await p.waitForTimeout(1000);
  await reset(); await hold('#gasBtn', 5000); report('leaf raking', await p.evaluate(() => window.__lv));
  await p.tap('#pauseBtn'); await p.tap('#pTownBtn'); await p.waitForTimeout(500);
  await p.tap('#twJobs'); await p.tap('#twCard [data-site="grass"]'); await p.tap('#twCard [data-go]'); await p.waitForTimeout(1500);
  const boy = await p.$('text=A boy'); if (boy && await boy.isVisible()) { await boy.tap(); await p.waitForTimeout(4000); await p.waitForFunction(() => window.__grBooted); }
  await reset(); if (await p.$('#gasBtn')) await hold('#gasBtn', 6000); report('lawn mowing', await p.evaluate(() => window.__lv));
  console.log('errors', errs.slice(0, 3)); await browser.close(); server.close();
})();
