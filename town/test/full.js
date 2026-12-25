// The full test of the built town, run before anything reaches a tester's link.
//   python3 town/build.py && NODE_PATH=$(npm root -g) node town/test/full.js [part ...]
// Parts: newbie games leaf drive layout save (default: all). Exit code 1 if anything fails.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../dist/town'), SHOTS = process.env.SHOTS || '/tmp/town-test';
fs.mkdirSync(SHOTS, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' };
let fails = 0, URL_ = '';
const check = (ok, what, more) => { if (!ok) { fails++; console.log('FAIL', what, more === undefined ? '' : JSON.stringify(more)); } else if (process.env.VERBOSE) console.log('  ok', what); return ok; };

// an iPhone as far as Chromium can play one: touch, no full screen, and nothing newer than old Safari has
async function phone(browser, w, h, extra = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, ...extra });
  await ctx.addInitScript(() => {
    delete Element.prototype.requestFullscreen; delete Element.prototype.webkitRequestFullscreen;
    delete CanvasRenderingContext2D.prototype.roundRect; delete Path2D.prototype.roundRect; delete Array.prototype.at;
    try { if (!localStorage.getItem('lmg3d_quality')) localStorage.setItem('lmg3d_quality', '2'); } catch (e) {}
  });
  const p = await ctx.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message.slice(0, 200)));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
  p.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
  const g = { p, ctx, errs, w, h };
  g.boot = async () => { await p.waitForFunction(() => window.__grBooted && window.__town, null, { timeout: 120000 }); await p.waitForTimeout(1200); };
  g.still = () => p.evaluate(() => { window.__raf = window.__raf || window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
  g.open = async () => { await p.goto(URL_); await g.boot(); };
  g.step = (n) => p.evaluate((n) => { for (let i = 0; i < n; i++) window.__town.step(1 / 30); }, n);
  g.shot = async (n) => { await p.evaluate(() => window.__town.stats()); await p.screenshot({ path: `${SHOTS}/${w}x${h}-${n}.png` }); };
  g.tap = async (sel, what) => { try { await p.tap(sel, { timeout: 6000 }); return true; } catch (e) { check(false, `${w}x${h} cannot tap ${what || sel}`); await p.evaluate((s) => document.querySelector(s)?.click(), sel); return false; } };
  const cdp = await ctx.newCDPSession(p), pts = new Map();
  const send = (type, list = [...pts.values()].map(({ id, x, y }) => ({ id, x, y }))) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: list });
  g.T = {   // lifting one finger: CDP ends them all, so the others are put back where they landed and moved on
    async down(id, x, y) { pts.set(id, { id, x, y, x0: x, y0: y }); await send('touchStart'); },
    async move(id, x, y) { Object.assign(pts.get(id), { x, y }); await send('touchMove'); },
    async up(id) { if (!pts.has(id)) return; pts.delete(id); await send('touchEnd', []); if (pts.size) { await send('touchStart', [...pts.values()].map(q => ({ id: q.id, x: q.x0, y: q.y0 }))); await send('touchMove'); } },
  };
  g.center = (sel) => p.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, sel);
  g.card = () => p.evaluate(() => { const c = document.getElementById('twCard'); return c.classList.contains('hidden') ? '' : c.innerText.replace(/\s+/g, ' '); });
  g.chip = () => p.evaluate(() => { const c = document.getElementById('twGoal'); return c && c.classList.contains('show') ? c.innerText.replace(/\s+/g, ' ') : ''; });
  g.done = async (part) => { check(!errs.length, `${part} ${w}x${h}: no errors`, errs.slice(0, 4)); await ctx.close(); };
  return g;
}

const PARTS = {};
for (const f of fs.readdirSync(path.join(__dirname, 'parts'))) if (f.endsWith('.js')) Object.assign(PARTS, require('./parts/' + f));

(async () => {
  const server = http.createServer((q, r) => {
    let f = path.join(ROOT, decodeURIComponent(q.url.split(/[?#]/)[0]));
    if (f.endsWith('/') || f === ROOT) f = path.join(f, 'index.html');
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  });
  await new Promise(ok => server.listen(0, ok));
  URL_ = `http://localhost:${server.address().port}/index.html`;
  const browser = await chromium.launch();
  const want = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(PARTS);
  for (const name of want) {
    const t = Date.now(), before = fails;
    try { await PARTS[name]({ browser, phone: (w, h, x) => phone(browser, w, h, x), check }); }
    catch (e) { check(false, `${name} stopped`, e.message.slice(0, 300)); }
    console.log(fails === before ? 'PASS' : 'FAIL', name, `${Math.round((Date.now() - t) / 1000)} s`);
  }
  await browser.close(); server.close();
  console.log(fails ? `${fails} failures` : 'all passed');
  process.exit(fails ? 1 : 0);
})();
