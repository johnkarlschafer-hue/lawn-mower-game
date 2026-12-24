
// ---------------------------------------------------------------------
//  3. A REASON TO DRIVE: today's jobs, a route to follow, coins on the road, a horn
//  (town/build.py pastes this into world3d.js, just before the start-up lines)
// ---------------------------------------------------------------------
const DAYS = !!window.TOWN && !W3_ONLY;                          // the leaf game on its own has no town
const DAY = { bonus: 20, coins: 14, cell: 40 };
const DAY_JOBS = {                                               // what each neighbor says when they call
  grass: txt`A neighbor's lawn needs mowing`, leaf: txt`A yard is buried in leaves`, pane: txt`The shop windows are filthy`,
  dough: txt`The bakery needs a hand`, weed: txt`Weeds are taking over the garden`, tide: txt`Treasure washed up on the beach`, bale: txt`The farmer needs the hay moved`
};
let dayNow = null;
const dayEarned = (id) => (TOWNW.earned || {})[id] || 0;
const daySave = () => { try { localStorage.setItem('town_day', JSON.stringify(dayNow)); } catch (e) {} };
function dayNew(n) {
  let ids = ['grass', 'leaf', 'pane'];                            // the first day: the three that show what the town is
  if (n > 1) {
    const rnd = seeded(n * 7919 + 17), bag = Object.keys(DAY_JOBS);
    ids = [];
    while (ids.length < 3) ids.push(bag.splice(Math.floor(rnd() * bag.length), 1)[0]);
  }
  window.TOWN.fresh();
  dayNow = { n, jobs: ids.map(id => ({ id, base: dayEarned(id), done: false })), coins: [], paid: false, seen: false };
  TW.target = null; TW.path = null;
  daySave();
}
function dayLoad() {
  const d = twJson('town_day');
  if (d && d.n && Array.isArray(d.jobs)) dayNow = d; else dayNew(1);
}
const dayLeft = () => dayNow.jobs.filter(j => !j.done);
const dayDone = () => dayNow.jobs.length - dayLeft().length;
// has a job paid since the neighbor called? Then it's done.
function dayCheck() {
  if (!DAYS || !dayNow) return false;
  window.TOWN.fresh();
  let news = false;
  for (const j of dayLeft()) if (dayEarned(j.id) > j.base) { j.done = true; news = true; if (TW.target === j.id) TW.target = null; }
  if (news) { TW.path = null; daySave(); }
  return news;
}
const dayList = (buttons) => dayNow.jobs.map(j => { const s = twSite(j.id); return `<div class="row"><i class="dot" style="background:${j.done ? '#d8dde2' : s.col}"></i>
  <div class="nm">${twEsc(DAY_JOBS[j.id])}<small>${twEsc(s.name)}</small></div>
  ${j.done ? `<span style="font-family:var(--hand);color:var(--green);font-size:19px">${txt`done`}</span>` : buttons ? `<button data-way="${j.id}">${txt`Show the way`}</button>` : ''}</div>`; }).join('');
function dayWire(card) {
  card.querySelectorAll('[data-way]').forEach(b => b.addEventListener('click', () => { TW.target = b.dataset.way; TW.path = null; twCloseCard(); }));
}
function dayMorning() {
  dayNow.seen = true; daySave();
  const c = twCard(`<h1>${dayNow.n === 1 ? txt`Welcome to Odd Jobs Town` : txt`Day ${dayNow.n}`}</h1>
    <p>${txt`Three neighbors need a hand today. Do all three for a $${DAY.bonus} bonus.`}</p>${dayList(false)}
    <p class="twHint">${isPhone ? txt`Hold GO and drag the pad to steer. Follow the arrows on the road.` : txt`Drive with the arrow keys or WASD. Follow the arrows on the road.`}</p>
    <div class="btns"><button class="big" data-ok>${txt`Let's go`} ▶</button></div>`);
  c.querySelector('[data-ok]').addEventListener('click', () => { SFX.init(); twCloseCard(); });
}
function dayFinished() {
  dayNow.paid = true; daySave();
  window.TOWN.earn(DAY.bonus, 'day', 'all three jobs'); twSyncWallet();
  SFX.medal('gold');
  const c = twCard(`<h1>${txt`Day ${dayNow.n} done!`}</h1><p>${txt`All three neighbors are happy.`}</p>
    <table><tr><td>${txt`Day bonus`}</td><td style="color:var(--green)">+$${DAY.bonus}</td></tr><tr><td>${txt`Wallet`}</td><td>$${twMoney()}</td></tr></table>
    <div class="btns"><button class="big" data-next>${txt`Next day`} ▶</button></div>`, () => { dayNew(dayNow.n + 1); dayCoins(); dayMorning(); });
  c.querySelector('[data-next]').addEventListener('click', () => { twCloseCard(); dayNew(dayNow.n + 1); dayCoins(); dayMorning(); });
}
// called whenever you're back on the street
function dayArrive() {
  if (!DAYS) return;
  const news = dayCheck();
  if (dayNow.jobs.every(j => j.done)) { if (!dayNow.paid) return dayFinished(); dayNew(dayNow.n + 1); }
  if (news) { note(txt`Job done! ${dayDone()} of 3 today.`, '#c6f0a8'); SFX.medal('silver'); }
  dayCoins();
}

// ---- finding the way: a coarse map of the town where the streets are cheap and houses are walls ----
let dayGrid = null;
function dayMakeGrid() {
  const C = DAY.cell, nx = Math.ceil(TW.w / C), nz = Math.ceil(TW.h / C), cost = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = (i + 0.5) * C, z = (j + 0.5) * C;
    let c = TW_ROADS.some(r => x > r.x && x < r.x + r.w && z > r.z && z < r.z + r.h) ? 1 : 3.5;
    if (z > 2440 || TW.blocks.some(b => circleHitsRect(x, z, 30, b)) || TW.rounds.some(t => (x - t.x) ** 2 + (z - t.y) ** 2 < (t.r + 24) ** 2)) c = 60;   // (a way out if you're wedged in)
    cost[j * nx + i] = c;
  }
  dayGrid = { nx, nz, cost };
}
function dayRoute(from, to) {
  if (!dayGrid) dayMakeGrid();
  const { nx, nz, cost } = dayGrid, C = DAY.cell;
  const at = (p) => clamp(Math.floor(p.z / C), 0, nz - 1) * nx + clamp(Math.floor(p.x / C), 0, nx - 1);
  const start = at(from), goal = at(to), dist = new Float32Array(nx * nz).fill(1e9), prev = new Int32Array(nx * nz).fill(-1);
  const gx = goal % nx, gz = Math.floor(goal / nx), h = (k) => Math.hypot(k % nx - gx, Math.floor(k / nx) - gz);
  const heap = [[h(start), start]];
  dist[start] = 0;
  const push = (e) => { let i = heap.push(e) - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= e[0]) break; heap[i] = heap[p]; i = p; } heap[i] = e; };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) { let i = 0; for (;;) { let k = i * 2 + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++; if (heap[k][0] >= last[0]) break; heap[i] = heap[k]; i = k; } heap[i] = last; }
    return top;
  };
  while (heap.length) {
    const [, k] = pop();
    if (k === goal) break;
    const x = k % nx, z = Math.floor(k / nx);
    for (const [dx, dz, len] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [-1, 1, 1.414], [1, -1, 1.414], [-1, -1, 1.414]]) {
      const a = x + dx, b = z + dz;
      if (a < 0 || b < 0 || a >= nx || b >= nz) continue;
      const m = b * nx + a, d = dist[k] + len * cost[m];
      if (d < dist[m]) { dist[m] = d; prev[m] = k; push([d + h(m), m]); }
    }
  }
  const out = [{ x: to.x, z: to.z }];
  for (let k = prev[goal]; k >= 0 && k !== start; k = prev[k]) out.push({ x: (k % nx + 0.5) * C, z: (Math.floor(k / nx) + 0.5) * C });
  out.push({ x: from.x, z: from.z });
  return out.reverse();
}
// points along the path at set distances from its start
function dayAlong(path, first, step, max) {
  const out = [];
  let want = first, run = 0;
  for (let i = 1; i < path.length && out.length < max; i++) {
    const a = path[i - 1], b = path[i], len = Math.hypot(b.x - a.x, b.z - a.z);
    while (len > 0 && want <= run + len && out.length < max) {
      const k = (want - run) / len;
      out.push({ x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, rot: Math.atan2(b.z - a.z, b.x - a.x) });
      want += step;
    }
    run += len;
  }
  return out;
}

// ---- what you see: arrows on the road, a pin over each job, coins ----
function dayMakeThings() {
  if (TW.arrows) return;
  const sh = new THREE.Shape();
  sh.moveTo(14, 0); sh.lineTo(-6, 15); sh.lineTo(-13, 9); sh.lineTo(-1, 0); sh.lineTo(-13, -9); sh.lineTo(-6, -15); sh.closePath();
  const geo = new THREE.ShapeGeometry(sh); geo.rotateX(Math.PI / 2);
  TW.arrows = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0xffc62e, side: THREE.DoubleSide, transparent: true, opacity: 0.92, depthWrite: false, toneMapped: false }), 14);
  TW.arrows.frustumCulled = false; TW.arrows.userData.live = true; TW.group.add(TW.arrows);
  // a map pin, the kind you stick in a paper map
  const red = mat(0xc4372b, { roughness: 0.35 }), white = mat(0xfaf5e6);
  TW.pins = {};
  for (const id in DAY_JOBS) {
    const s = twSite(id), g = new THREE.Group();
    addMesh(new THREE.SphereGeometry(19, 18, 14), red, 0, 24, 0, g, false);
    const tip = addMesh(new THREE.ConeGeometry(13, 30, 18), red, 0, 0, 0, g, false); tip.rotation.x = Math.PI;
    addMesh(new THREE.SphereGeometry(7, 12, 10), white, 0, 24, 15, g, false);
    addMesh(new THREE.SphereGeometry(7, 12, 10), white, 0, 24, -15, g, false);
    g.position.set(s.x, 110, s.z); g.userData.live = true; g.visible = false; TW.group.add(g);
    TW.pins[id] = g;
  }
}
// today's coins: the same places all day, so the ones you picked up stay gone
function dayCoins() {
  if (!DAYS || !TW.group || !dayNow) return;
  if (!TW.coins) {
    const gold = mat(0xe8b52c, { roughness: 0.3, metalness: 0.8, envMapIntensity: ENV * 2 });
    const disc = new THREE.CylinderGeometry(12, 12, 3.5, 24); disc.rotateX(Math.PI / 2);
    TW.coins = [];
    for (let i = 0; i < DAY.coins; i++) { const m = addMesh(disc, gold, 0, 15, 0, TW.group); m.userData.live = true; TW.coins.push(m); }
  }
  const rnd = seeded(dayNow.n * 3571 + 5), sites = TW_SITES;
  for (let i = 0; i < DAY.coins; i++) {
    let x = 0, z = 0;
    for (let tries = 0; tries < 30; tries++) {
      const r = TW_ROADS[Math.floor(rnd() * TW_ROADS.length)], along = r.w > r.h;
      x = along ? r.x + 80 + rnd() * (r.w - 160) : r.x + r.w / 2 + (rnd() - 0.5) * r.w * 0.5;
      z = along ? r.z + r.h / 2 + (rnd() - 0.5) * r.h * 0.5 : r.z + 80 + rnd() * (r.h - 160);
      if (!sites.some(s => Math.hypot(s.x - x, s.z - z) < 130)) break;
    }
    TW.coins[i].position.set(x, 15, z); TW.coins[i].visible = !dayNow.coins.includes(i);
  }
}
function dayTarget() {
  const left = dayLeft();
  if (!left.length) return null;
  if (TW.target && left.some(j => j.id === TW.target)) return twSite(TW.target);
  const t = TW.truck;
  let best = null, bd = 1e9;
  for (const j of left) { const s = twSite(j.id), d = Math.hypot(s.x - t.x, s.z - t.z); if (d < bd) { bd = d; best = s; } }
  TW.target = best.id;                        // (stays on this one until it's done or you pick another)
  return best;
}
function dayTick(dt) {
  const t = TW.truck, now = performance.now();
  if ((TW.checkT = (TW.checkT || 0) - dt) <= 0) { TW.checkT = 0.6; if (dayCheck() && !twCardOpen()) dayArrive(); }
  if (dayNow.jobs.every(j => j.done) && !dayNow.paid && !twCardOpen()) dayFinished();
  // coins
  for (let i = 0; i < TW.coins.length; i++) {
    const c = TW.coins[i];
    if (!c.visible) continue;
    c.rotation.y = now / 400 + i;
    if (Math.hypot(c.position.x - t.x, c.position.z - t.z) < 46 || Math.hypot(c.position.x - (t.x + Math.cos(t.rot) * 45), c.position.z - (t.z + Math.sin(t.rot) * 45)) < 36) {
      c.visible = false; dayNow.coins.push(i); daySave();
      window.TOWN.earn(1, 'town', 'coins on the road'); twSyncWallet();
      SFX.tone(988, 0.09, 'triangle', 0.12); SFX.tone(1319, 0.2, 'triangle', 0.12, 0.07);
      if (dayNow.coins.length === DAY.coins) note(txt`You found every coin today!`, '#fff3a0');
    }
  }
  // the way to the job
  const s = dayTarget();
  for (const id in TW.pins) {
    const p = TW.pins[id], on = dayLeft().some(j => j.id === id), main = s && s.id === id;
    p.visible = on && Math.hypot(twSite(id).x - t.x, twSite(id).z - t.z) > 170;
    p.position.y = (main ? 130 : 105) + Math.sin(now / 280) * (main ? 10 : 3);
    p.scale.setScalar(main ? 1.25 : 0.8); p.rotation.y = now / 900;
  }
  const near = !s || Math.hypot(s.x - t.x, s.z - t.z) < 150;
  if ((TW.pathT = (TW.pathT || 0) - dt) <= 0 || !TW.path) { TW.pathT = 0.5; TW.path = s ? dayRoute(t, s) : null; }
  const marks = near || !TW.path ? [] : dayAlong([{ x: t.x, z: t.z }, ...TW.path.slice(1)], 90 + (now / 16) % 62, 62, 14);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  marks.forEach((m, i) => { m4.compose(v.set(m.x, 1.1, m.z), q.setFromAxisAngle(up, -m.rot), one); TW.arrows.setMatrixAt(i, m4); });
  TW.arrows.count = marks.length; TW.arrows.instanceMatrix.needsUpdate = true;
  // the note in the corner: where to, which way, and how far through the day you are
  const chip = $('twGoal');
  chip.classList.toggle('show', !!s && (!TW.near || TW.near.id !== s.id));
  if (s) {
    const ahead = TW.path && dayAlong(TW.path, 220, 1, 1)[0] || s;
    const turn = wrapAngle(Math.atan2(ahead.z - t.z, ahead.x - t.x) - camYaw);
    $('twArrow').style.transform = `rotate(${turn.toFixed(2)}rad)`;
    const text = `<b>${twEsc(DAY_JOBS[s.id])}</b><small>${txt`Today ${dayDone()} of 3`}</small>`;
    if (TW.chipText !== text) { TW.chipText = text; $('twGoalText').innerHTML = text; }
  }
}
function twHonk() {
  SFX.init();
  for (const d of [0, 0.22]) { SFX.tone(370, 0.17, 'square', 0.06, d); SFX.tone(466, 0.17, 'square', 0.05, d); }
}

if (DAYS) {
  dayLoad();
  const style = document.createElement('style');
  style.textContent = `
  #twGoal { position: fixed; left: max(8px, env(safe-area-inset-left)); top: calc(50px + env(safe-area-inset-top)); z-index: 6; display: none; align-items: center; gap: 8px;
    max-width: min(280px, 40vw); padding: 5px 12px 6px 7px; text-align: left; background: var(--paper, #f7f0dc); border: 3px solid var(--ink); border-radius: 10px;
    box-shadow: 3px 3px 0 var(--ink); color: var(--ink); font-family: var(--print); line-height: 1.12; }
  body.intown #twGoal.show { display: flex; }
  body.twcard #twGoal, body.twframe #twGoal { display: none !important; }
  #twGoal svg { flex: none; width: 30px; height: 30px; }
  #twGoal b { display: block; font-size: 16px; } #twGoal small { display: block; font-family: var(--hand); font-size: 16px; color: var(--green); }
  #twDone { position: fixed; left: 50%; top: calc(8px + env(safe-area-inset-top)); transform: translateX(-50%); z-index: 2000; display: none; white-space: nowrap;
    font-family: var(--print); font-size: 19px; font-weight: 700; padding: 7px 18px 8px; background: #dff0c8; border: 3px solid var(--ink); border-radius: 10px; box-shadow: 3px 3px 0 var(--ink); color: var(--ink); }
  body.twframe #twDone.show { display: block; }
  body.intown #notes { top: 116px !important; }                       /* (under the job button) */
  @media (max-height: 300px) { #twCard .twHint { display: none; } }
  @media (max-height: 430px) { #twGoal { top: calc(42px + env(safe-area-inset-top)); } #twGoal b { font-size: 14px; } #twGoal small { font-size: 14px; } }`;
  document.head.appendChild(style);
  const chip = document.createElement('button'); chip.id = 'twGoal';
  chip.innerHTML = '<svg id="twArrow" viewBox="0 0 30 30" aria-hidden="true"><path d="M15 2 L26 16 H19.5 V28 H10.5 V16 H4 Z" fill="#ffc62e" stroke="#2a2a33" stroke-width="2.4" stroke-linejoin="round"/></svg><span id="twGoalText"></span>';
  document.body.appendChild(chip);
  chip.addEventListener('click', () => {                  // tap it to pick another of today's jobs
    const left = dayLeft();
    if (left.length > 1) { const i = left.findIndex(j => j.id === TW.target); TW.target = left[(i + 1) % left.length].id; TW.path = null; SFX.tone(600, 0.05, 'sine', 0.06); }
    else twJobs();
  });
  const done = document.createElement('button'); done.id = 'twDone'; done.textContent = txt`Job done! Back to town`;
  document.body.appendChild(done);
  done.addEventListener('click', () => twFrameClose());
  const honk = document.createElement('button'); honk.textContent = txt`Honk`;
  $('twBar').querySelector('.sp').insertAdjacentElement('afterend', honk);
  honk.addEventListener('click', () => { honk.blur(); twHonk(); });
  window.addEventListener('keydown', (e) => { if (e.code === 'KeyH' && TW.mode === 'town' && !twCardOpen()) twHonk(); });

  // a 2D job runs on top of the town: watch the wallet, and offer the way back once the neighbor's job is paid
  setInterval(() => {
    let ready = false;
    if (TW.frame) { window.TOWN.fresh(); const j = dayLeft().find(x => x.id === TW.frame.site.id); ready = !!j && dayEarned(j.id) > j.base; }
    done.classList.toggle('show', ready);
  }, 800);

  const _enter = enterTown, _update = townUpdate, _mini = townMini, _jobs = twJobs, _close = twFrameClose;
  enterTown = function (spot) { _enter(spot); document.body.classList.remove('firstlawn'); dayMakeThings(); TW.path = null; dayArrive(); };
  townUpdate = function (dt) {
    const t = TW.truck, rot = t.rot;
    _update(dt);
    // nose against something and still holding GO: let the truck swing round, so nobody gets stuck
    if (!twCardOpen() && !TW.frame && Math.abs(t.v) < 40 && t.rot === rot) {
      const ph = phoneInput(0), turn = ph ? ph.turn : (down('ArrowRight', 'KeyD') ? 1 : 0) - (down('ArrowLeft', 'KeyA') ? 1 : 0), go = ph ? ph.drive : (down('ArrowUp', 'KeyW') ? 1 : 0);
      if (go > 0 && turn && !truckHits(t.x, t.z, t.rot + turn * 1.3 * dt)) t.rot += turn * 1.3 * dt;
    }
    if (TW.coins && !TW.frame) dayTick(dt);
  };
  townMini = function () {
    _mini();
    const c = $('twMini'), g = c.getContext('2d'), k = c.width / TW.w;
    if (TW.path) { g.strokeStyle = '#e08a00'; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath(); TW.path.forEach((p, i) => i ? g.lineTo(p.x * k, p.z * k) : g.moveTo(p.x * k, p.z * k)); g.stroke(); }
    g.fillStyle = '#e8b52c';
    if (TW.coins) for (const m of TW.coins) if (m.visible) { g.beginPath(); g.arc(m.position.x * k, m.position.z * k, 2.6, 0, 6.3); g.fill(); }
    for (const j of dayLeft()) { const s = twSite(j.id); g.fillStyle = '#c4372b'; g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.arc(s.x * k, s.z * k, j.id === TW.target ? 9 : 6.5, 0, 6.3); g.fill(); g.stroke(); }
  };
  twJobs = function () {
    _jobs();
    const card = $('twCard'), h = card.querySelector('h1');
    h.insertAdjacentHTML('afterend', `<h3>${txt`Today's jobs`}</h3>${dayList(true)}<h3>${txt`Everywhere`}</h3>`);
    dayWire(card);
  };
  twFrameClose = function () { if (!TW.frame) return; _close(); dayArrive(); };

  // Grass Routes' own results card gets a way straight back to the street
  const results = $('results');
  new MutationObserver(() => {
    const btns = !TW.mode && results.querySelector('.btns');
    if (!btns || btns.querySelector('[data-totown]')) return;
    const b = document.createElement('button'); b.dataset.totown = '1'; b.textContent = '← ' + txt`Town`;
    b.addEventListener('click', (e) => { e.stopPropagation(); results.classList.add('hidden'); showHub(); enterTown('grass'); });
    btns.appendChild(b);
    if (dayCheck()) b.textContent = '← ' + txt`Town` + ' · ' + txt`Job done! ${dayDone()} of 3 today.`;
  }).observe(results, { childList: true, subtree: true });
  // the leaf job's own card: if that was one of today's jobs, going back to town is the big button
  new MutationObserver(() => {
    const card = $('twCard'), back = card.querySelector('[data-town]');
    if (!back || back.dataset.seen) return;
    back.dataset.seen = '1';
    if (!dayCheck()) return;
    card.querySelectorAll('.btns button').forEach(b => b.classList.remove('big'));
    back.classList.add('big');
    card.querySelector('table').insertAdjacentHTML('afterend', `<p style="color:var(--green);font-weight:700">${txt`Job done! ${dayDone()} of 3 today.`}</p>`);
  }).observe($('twCard'), { childList: true });
}
