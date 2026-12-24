// Grass Routes test robot: opens the game in a hidden browser and mows yards with the game's own driving code.
// Read HANDOFF.md, section 6, before trusting a FAIL: it can get lost in tight yards.
// It checks that each yard loads, can be finished and pays, and that nothing throws an error.
// It does NOT set medal times: it drives safely, not neatly.
//
//   mkdir -p ~/robot && cd ~/robot && npm i playwright three@0.160.0 es-module-shims@1.10.0 && npx playwright install chromium
//   NODE_PATH=~/robot/node_modules node tools/robot.cjs                      every yard, with the mower it is meant for
//   NODE_PATH=~/robot/node_modules node tools/robot.cjs grandpa peterson     only these yards
//   ... --shots=/tmp/shots                                                   also save start pictures (computer and phone, English and Spanish)
//   ... CHROME=/path/to/chrome                                               use a browser that is already installed (cloud machines)
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.dirname(__dirname);
const pkg = (name) => { for (const d of module.paths.concat((process.env.NODE_PATH || '').split(':'))) { const p = path.join(d, name); if (d && fs.existsSync(p)) return p; } throw new Error('npm i ' + name); };
const LIB = { three: pkg('three'), 'es-module-shims': pkg('es-module-shims') };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json' };
const args = process.argv.slice(2), only = args.filter(a => !a.startsWith('--'));
const shots = (args.find(a => a.startsWith('--shots=')) || '').slice(8);

const server = http.createServer((req, res) => {
  const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f));
});

// runs inside the page
function mow({ id, seconds }) {
  const g = window.__game, C = 8, y = g.YARDS.find(v => v.id === id), mw = g.MOWERS.find(m => m.id === (y.ref || 'walk30'));
  const c = g.career;
  Object.assign(c, { summer: 3, summerStart: 1, day: 6, slot: 0, weather: 'sun', mower: mw.id, crew: null, jobsDone: Math.max(1, c.jobsDone) });   // (day 6 = week 2; no first-week extras)
  if (!c.owned.includes(mw.id)) c.owned.push(mw.id);
  c.wearOf[mw.id] = 0; c.tank = mw.tank; c.gasCan = 50; c.lastMowed[id] = c.day - 3;
  const before = c.money;
  g.startJob(id, true);
  const G = g.G, W = (y.w || 640) / C, H = (y.h || 448) / C, d = y.driveway, k = g.keys;
  G.fuel = 1e9; G.stallAt = null;
  const wall = (i, j) => i < 0 || j < 0 || i >= W || j >= H ||
    (!g.tmpl[j * W + i] && !(i * C + 4 >= d.x && i * C + 4 <= d.x + d.w && j * C + 4 >= d.y && j * C + 4 <= d.y + d.h));
  const room = (m) => {                                        // the squares the mower's middle can stand on
    const ok = new Uint8Array(W * H), R = Math.ceil((mw.body + m) / C) + 1;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      let free = !wall(i, j);
      for (let b = -R; free && b <= R; b++) for (let a = -R; free && a <= R; a++)
        if (wall(i + a, j + b) && Math.hypot(Math.max(0, Math.abs(a) * C - 4), Math.max(0, Math.abs(b) * C - 4)) < mw.body + m) free = false;
      ok[j * W + i] = free ? 1 : 0;
    }
    return ok;
  };
  const snug = room(0), roomy = room(5), bad = new Map(), reach = mw.deck * 0.8 - 1, rc = Math.ceil(reach / C);
  const at = () => Math.min(H - 1, Math.max(0, Math.floor(G.mower.y / C))) * W + Math.min(W - 1, Math.max(0, Math.floor(G.mower.x / C)));
  const work = (n) => {                                        // is there uncut grass under the deck here?
    const i = n % W, j = (n - i) / W;
    for (let b = -rc; b <= rc; b++) for (let a = -rc; a <= rc; a++)
      if (i + a >= 0 && i + a < W && j + b >= 0 && j + b < H && Math.hypot(a, b) * C <= reach && G.cells[(j + b) * W + i + a] === 1) return true;
    return false;
  };
  const route = () => way(roomy) || way(snug);                 // (first with some room to spare, then the tight spots)
  const way = (free) => {                                      // the shortest way to the nearest uncut grass
    const from = new Int32Array(W * H).fill(-1), q = [at()]; from[q[0]] = q[0];
    for (let h = 0; h < q.length; h++) {
      const n = q[h], i = n % W;
      if (h && work(n) && !(bad.get(n) > 2)) { const p = [n]; while (from[p[0]] !== p[0]) p.unshift(from[p[0]]); return p.slice(1); }
      for (const m of [n - W, n + W, i > 0 ? n - 1 : -1, i < W - 1 ? n + 1 : -1]) if (m >= 0 && m < W * H && from[m] < 0 && free[m]) { from[m] = n; q.push(m); }
    }
    return null;
  };
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  let retry = 0, path = null, stuck = 0, t = 0, best = 1e9; const clock = performance.now();
  const step = (...on) => { k.clear(); on.forEach(v => k.add(v)); g.update(1 / 60); t += 1 / 60; };
  const shake = () => {                                        // stuck: back off, turn a bit, roll forward
    const side = Math.random() < 0.5 ? 'ArrowLeft' : 'ArrowRight';
    for (let s = 0; s < 50; s++) step('ArrowDown'); for (let s = 0; s < 40; s++) step(side, 'ArrowUp');
  };
  while (!G.finished && t < seconds && performance.now() - clock < 90000 && G.cutCount < g.goal(id)) {
    if (!path || !path.length) { path = route(); best = 1e9; stuck = 0;
      if (!path) { if (retry++ > 3) break; bad.clear(); shake(); continue; }
    }
    const n = path[Math.min(path.length - 1, 1)], tx = (n % W) * C + 4, ty = Math.floor(n / W) * C + 4, m = G.mower;
    const dist = Math.hypot(tx - m.x, ty - m.y);
    if (dist < 4 || (dist < 7 && path.length > 2)) {
      if (path.length <= 2) bad.set(n, (bad.get(n) || 0) + 1);           // (arrived: if the grass here still won't cut, go elsewhere)
      path.splice(0, 2); best = 1e9; stuck = 0; step(); continue;
    }
    const off = wrap(Math.atan2(ty - m.y, tx - m.x) - m.rot), on = [];
    if (Math.abs(off) > 0.06) on.push(off > 0 ? 'ArrowRight' : 'ArrowLeft');
    if (Math.abs(off) < 0.5) on.push('ArrowUp'); else if (mw.type === 'tractor') on.push(stuck % 120 < 60 ? 'ArrowUp' : 'ArrowDown');
    step(...on);
    if (dist < best - 0.5) { best = dist; stuck = 0; }
    else if (++stuck > 240) { const e = path[path.length - 1]; bad.set(e, (bad.get(e) || 0) + 1); shake(); path = null; }
  }
  k.clear();
  const cut = G.cutCount / g.goal(id);
  if (!G.finished) g.finish('done');
  return { id, mower: mw.id, cut: +(cut * 100).toFixed(1), seconds: Math.round(t), wall: Math.round((performance.now() - clock) / 1000), paid: +(c.money - before).toFixed(2) };
}

(async () => {
  await new Promise(r => server.listen(0, r));
  const url = `http://localhost:${server.address().port}/index-3d.html`;
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let errors = 0, failed = 0;
  const open = async (opt, store = {}) => {
    const ctx = await browser.newContext({ serviceWorkers: 'block', ...opt });
    // the 3D engine comes from npm's copy, so the test also runs where the CDN is blocked
    await ctx.route('https://cdn.jsdelivr.net/npm/**', r => {
      const m = r.request().url().match(/npm\/(three|es-module-shims)@[^/]+\/(.*)$/), f = m && path.join(LIB[m[1]], m[2]);
      return f && fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }) : r.abort();
    });
    await ctx.addInitScript(s => { for (const k in s) localStorage.setItem(k, s[k]); }, { lmg3d_quality: '2', lmg_sound: 'off', ...store });
    const page = await ctx.newPage();
    page.on('pageerror', e => { errors++; console.log('ERROR', e.message); });
    await page.goto(url);
    await page.waitForFunction(() => window.__game && window.__grBooted, null, { timeout: 90000 });
    return page;
  };
  if (shots) {
    fs.mkdirSync(shots, { recursive: true });
    for (const [name, opt] of [['computer', { viewport: { width: 1280, height: 720 } }], ['phone', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }], ['phone-upright', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }]])
      for (const lang of ['en', 'es']) { const p = await open(opt, { lmg3d_lang: lang }); await p.waitForTimeout(4000); await p.screenshot({ path: path.join(shots, `${name}-${lang}.png`) }); await p.context().close(); }
  }
  const page = await open({ viewport: { width: 640, height: 360 } }, { lmg_seenHowTo: '1' });
  const ids = await page.evaluate(() => window.__game.YARDS.map(y => y.id));
  for (const id of only.length ? only : ids) {
    await page.evaluate(() => { const g = window.__game; g.goal = () => { let n = 0; for (const c of g.G.cells) if (c === 1 || c === 2) n++; return n; }; });
    const r = await page.evaluate(mow, { id, seconds: 2400 });
    const ok = r.cut >= 95 && r.paid > 0; if (!ok) failed++;
    console.log(ok ? 'ok  ' : 'FAIL', JSON.stringify(r));
  }
  await browser.close(); server.close();
  console.log(`${failed} yards failed, ${errors} page errors`);
  process.exit(failed || errors ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
