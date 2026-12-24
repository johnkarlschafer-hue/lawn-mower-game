
// ---------------------------------------------------------------------
//  3. THE STORY: save up for your own shop. One thing to buy next, each one opens a new job; a few goes at
//     each job a day, so you drive on to other work. Plus the route on the road, coins and the horn.
//  (town/build.py pastes this into world3d.js, just before the start-up lines)
// ---------------------------------------------------------------------
const DAYS = !!window.TOWN && !W3_ONLY;                          // the leaf game on its own has no town
const DAY = { goes: 2, coins: 14, cell: 40, merge: 40 };         // goes per job per day; pay within `merge` seconds is the same go
const DAY_JOBS = {                                               // what the corner note says
  grass: txt`Mow a lawn`, leaf: txt`Clear a yard of leaves`, pane: txt`Clean the shop windows`,
  dough: txt`Help at the bakery`, weed: txt`Weed a garden`, tide: txt`Hunt for beach treasure`, bale: txt`Haul the farmer's hay`,
  shop: txt`Go to the Tool shop`
};
const STORY = [                                                  // bought in this order, at the Tool shop
  { id: 'ladder', name: txt`Ladder and bucket`, price: 60, opens: 'pane' },
  { id: 'apron', name: txt`Baker's apron`, price: 90, opens: 'dough' },
  { id: 'fork', name: txt`Garden fork`, price: 120, opens: 'weed' },
  { id: 'detector', name: txt`Metal detector`, price: 150, opens: 'tide' },
  { id: 'sides', name: txt`Hay sides for the trailer`, price: 200, opens: 'bale' },
  { id: 'myshop', name: txt`Your own shop on Main Street`, price: 500 }
];
let dayNow = null;
const dayEarned = (id) => (TOWNW.earned || {})[id] || 0;
const daySave = () => { try { localStorage.setItem('town_story', JSON.stringify(dayNow)); } catch (e) {} };
const storyNext = () => STORY.find(it => !dayNow.owned.includes(it.id)) || null;
const jobNeeds = (id) => STORY.find(it => it.opens === id && !dayNow.owned.includes(it.id)) || null;
const jobsOpen = () => ['grass', 'leaf', 'pane', 'dough', 'weed', 'tide', 'bale'].filter(id => !jobNeeds(id));
const goesLeft = (id) => Math.max(0, DAY.goes - (dayNow.done[id] || 0));
const dayLeft = () => jobsOpen().filter(goesLeft).map(id => ({ id }));
// why can't this job be done right now? ('' = it can)
function dayWhyNot(id) {
  if (!DAYS || !dayNow || id === 'shop' || id === 'snow') return '';
  const need = jobNeeds(id);
  if (need) return txt`You need this first: ${need.name}, $${need.price}. Buy it at the Tool shop.`;
  if (!goesLeft(id)) return txt`No more of this work today. Drive to another job, or end the day.`;
  return '';
}
function dayStart(n) {
  window.TOWN.fresh();
  const base = {};
  for (const id in DAY_JOBS) base[id] = dayEarned(id);
  dayNow = { n, owned: (dayNow && dayNow.owned) || [], done: {}, base, at: {}, earned: 0, coins: [], seen: false };
  TW.target = null; TW.path = null;
  daySave();
}
function dayLoad() {
  const d = twJson('town_story');
  if (d && d.n && d.done && d.owned) dayNow = d; else dayStart(1);
}
// has a job paid since we last looked? That was one of today's goes.
function dayCheck() {
  if (!DAYS || !dayNow) return false;
  window.TOWN.fresh();
  let news = false;
  for (const id in DAY_JOBS) {
    const got = dayEarned(id) - (dayNow.base[id] || 0);
    if (got <= 0) continue;
    dayNow.base[id] = dayEarned(id); dayNow.earned += got;
    const now = Date.now();
    if (!dayNow.at[id] || now - dayNow.at[id] > DAY.merge * 1000) { dayNow.done[id] = (dayNow.done[id] || 0) + 1; news = true; }
    dayNow.at[id] = now;
  }
  if (news && TW.target && !goesLeft(TW.target)) TW.target = null;
  if (news) TW.path = null;
  daySave();
  return news;
}
const storyBar = () => {
  const it = storyNext();
  if (!it) return `<p style="color:var(--green);font-weight:700">${txt`Your own shop is open. Work as you like.`}</p>`;
  const money = twMoney(), pc = Math.min(100, Math.round(100 * money / it.price));
  return `<p><b>${txt`Next: ${it.name}`}</b> · $${Math.min(money, it.price)} / $${it.price}<br><span class="twBarOut"><span style="width:${pc}%"></span></span>
    <small style="font-family:var(--hand);font-size:17px;color:var(--green)">${it.opens ? txt`It opens a new job: ${twSite(it.opens).name}` : txt`This is what you are working for.`}</small></p>`;
};
const dayList = () => jobsOpen().map(id => { const s = twSite(id), left = goesLeft(id); return `<div class="row"><i class="dot" style="background:${left ? s.col : '#d8dde2'}"></i>
  <div class="nm">${twEsc(DAY_JOBS[id])}<small>${twEsc(s.name)} · ${left ? txt`${left} left today` : txt`done for today`}</small></div>
  ${left ? `<button data-way="${id}">${txt`Show the way`}</button>` : ''}</div>`; }).join('');
function dayWire(card) {
  card.querySelectorAll('[data-way]').forEach(b => b.addEventListener('click', () => { TW.target = b.dataset.way; TW.path = null; twCloseCard(); }));
  card.querySelectorAll('[data-endday]').forEach(b => b.addEventListener('click', () => { twCloseCard(); dayEnd(); }));
}
function dayMorning() {
  dayNow.seen = true; daySave();
  const first = dayNow.n === 1;
  const c = twCard(`<h1>${first ? txt`Your own shop` : txt`Day ${dayNow.n}`}</h1>
    ${first ? `<p>${txt`This summer you want your own odd-jobs shop on Main Street. Start with Dad's pickup, a mower and a rake. Each thing you buy opens a new job.`}</p>` : ''}
    ${storyBar()}<p>${txt`Each job has work for ${DAY.goes} goes a day.`}</p>
    <p class="twHint">${isPhone ? txt`Hold GO and drag the pad to steer. Follow the arrows on the road.` : txt`Drive with the arrow keys or WASD. Follow the arrows on the road.`}</p>
    <div class="btns"><button class="big" data-ok>${txt`Let's go`} ▶</button></div>`);
  c.querySelector('[data-ok]').addEventListener('click', () => { SFX.init(); twCloseCard(); });
}
function dayEnd() {
  dayCheck();
  const next = () => { dayStart(dayNow.n + 1); dayCoins(); dayMorning(); };
  const c = twCard(`<h1>${txt`Day ${dayNow.n} is over`}</h1>
    <table><tr><td>${txt`Earned today`}</td><td style="color:var(--green)">$${dayNow.earned}</td></tr><tr><td>${txt`Wallet`}</td><td>$${twMoney()}</td></tr></table>${storyBar()}
    <div class="btns"><button class="big" data-next>${txt`Next day`} ▶</button></div>`, next);
  c.querySelector('[data-next]').addEventListener('click', () => { twCloseCard(); next(); });
}
function storyBuy() {
  const it = storyNext();
  if (!it || !window.TOWN.spend(it.price, 'town', it.name)) return false;
  twSyncWallet();
  dayNow.owned.push(it.id); TW.target = it.opens || null; TW.path = null; daySave();
  SFX.medal('gold');
  return it;
}
function storyOpened(it) {
  const c = twCard(it.opens ? `<h1>${txt`New job: ${twSite(it.opens).name}`}</h1><p>${txt`You bought: ${it.name}. Follow the arrows to your first go.`}</p>${storyBar()}<div class="btns"><button class="big" data-ok>${txt`Let's go`} ▶</button></div>`
    : `<h1>${txt`You did it!`}</h1><p>${txt`You saved up for your own shop on Main Street, ${dayNow.n} days after you started. Every job in town is yours now.`}</p><div class="btns"><button class="big" data-ok>${txt`Keep working`} ▶</button></div>`);
  c.querySelector('[data-ok]').addEventListener('click', () => twCloseCard());
}
// called whenever you're back on the street
function dayArrive() {
  if (!DAYS) return;
  dayCheck(); dayCoins();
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
  const it = storyNext();
  if (it && twMoney() >= it.price) return twSite('shop');          // you can buy the next thing: go and get it
  const left = dayLeft();
  if (!left.length) return null;
  if (TW.target && left.some(j => j.id === TW.target)) return twSite(TW.target);
  const t = TW.truck;
  let best = null, bd = 1e9;
  for (const j of left) { const s = twSite(j.id), d = Math.hypot(s.x - t.x, s.z - t.z) + 3000 * (dayNow.done[j.id] || 0); if (d < bd) { bd = d; best = s; } }
  TW.target = best.id;                        // (stays on this one until its goes are used up or you pick another)
  return best;
}
function dayTick(dt) {
  const t = TW.truck, now = performance.now();
  if ((TW.checkT = (TW.checkT || 0) - dt) <= 0) { TW.checkT = 0.6; dayCheck(); }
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
    p.visible = (on || (main && id === 'shop')) && Math.hypot(twSite(id).x - t.x, twSite(id).z - t.z) > 170;
    p.position.y = (main ? 130 : 105) + Math.sin(now / 280) * (main ? 10 : 3);
    p.scale.setScalar(main ? 1.25 : 0.8); p.rotation.y = now / 900;
  }
  const near = !s || Math.hypot(s.x - t.x, s.z - t.z) < 150;
  if ((TW.pathT = (TW.pathT || 0) - dt) <= 0 || !TW.path) { TW.pathT = 0.5; TW.path = s ? dayRoute(t, s) : null; }
  const marks = near || !TW.path ? [] : dayAlong([{ x: t.x, z: t.z }, ...TW.path.slice(1)], 90 + (now / 16) % 62, 62, 14);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  marks.forEach((m, i) => { m4.compose(v.set(m.x, 1.1, m.z), q.setFromAxisAngle(up, -m.rot), one); TW.arrows.setMatrixAt(i, m4); });
  TW.arrows.count = marks.length; TW.arrows.instanceMatrix.needsUpdate = true;
  // the note in the corner: what you're saving for, and where to now
  const chip = $('twGoal'), it = storyNext();
  chip.classList.add('show');
  const ahead = s && TW.path && dayAlong(TW.path, 220, 1, 1)[0] || s;
  $('twArrow').style.visibility = s ? '' : 'hidden';
  if (s) $('twArrow').style.transform = `rotate(${wrapAngle(Math.atan2(ahead.z - t.z, ahead.x - t.x) - camYaw).toFixed(2)}rad)`;
  const money = twMoney();
  const top = !s ? txt`Work's done. Tap to end the day` : s.id === 'shop' ? txt`Buy it at the Tool shop` : `${twEsc(DAY_JOBS[s.id])} · ${txt`${goesLeft(s.id)} left today`}`;
  const text = `<b>${top}</b><small>${it ? `${twEsc(it.name)}: $${Math.min(money, it.price)} / $${it.price}` : txt`Your shop is open`}</small>`;
  if (TW.chipText !== text) { TW.chipText = text; $('twGoalText').innerHTML = text; }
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
  #twDone { position: fixed; inset: 0; z-index: 2000; display: none; align-items: center; justify-content: center; background: rgba(34,51,43,.55); }
  body.twframe #twDone.show { display: flex; }
  #twDone div { max-width: 82vw; padding: 14px 22px 16px; text-align: center; font-family: var(--print); font-size: 19px; color: var(--ink); background: var(--paper, #f7f0dc); border: 3px solid var(--ink); border-radius: 10px; box-shadow: 3px 3px 0 var(--ink); }
  #twDone button { font-size: 20px; margin-top: 10px; background: #dff0c8; }
  .twBarOut { display: block; height: 12px; margin: 4px 0 2px; border: 2px solid var(--ink); border-radius: 6px; background: #fff; overflow: hidden; }
  .twBarOut span { display: block; height: 100%; background: var(--green); }
  body.intown #notes { top: 116px !important; }                       /* (under the job button) */
  @media (max-height: 300px) { #twCard .twHint { display: none; } }
  @media (max-height: 430px) { #twGoal { top: calc(42px + env(safe-area-inset-top)); } #twGoal b { font-size: 14px; } #twGoal small { font-size: 14px; } }`;
  document.head.appendChild(style);
  const chip = document.createElement('button'); chip.id = 'twGoal';
  chip.innerHTML = '<svg id="twArrow" viewBox="0 0 30 30" aria-hidden="true"><path d="M15 2 L26 16 H19.5 V28 H10.5 V16 H4 Z" fill="#ffc62e" stroke="#2a2a33" stroke-width="2.4" stroke-linejoin="round"/></svg><span id="twGoalText"></span>';
  document.body.appendChild(chip);
  chip.addEventListener('click', () => {                  // tap it to pick other work, or to end the day
    const left = dayLeft(), it = storyNext();
    if (!left.length && !(it && twMoney() >= it.price)) return dayEnd();
    if (left.length > 1) { const i = left.findIndex(j => j.id === TW.target); TW.target = left[(i + 1) % left.length].id; TW.path = null; SFX.tone(600, 0.05, 'sine', 0.06); }
    else twJobs();
  });
  const done = document.createElement('div'); done.id = 'twDone';
  done.innerHTML = `<div>${txt`That's all of this work for today.`}<br><button>${txt`Drive to another job`} ▶</button></div>`;
  document.body.appendChild(done);
  done.querySelector('button').addEventListener('click', () => twFrameClose());
  const honk = document.createElement('button'); honk.textContent = txt`Honk`;
  $('twBar').querySelector('.sp').insertAdjacentElement('afterend', honk);
  honk.addEventListener('click', () => { honk.blur(); twHonk(); });
  window.addEventListener('keydown', (e) => { if (e.code === 'KeyH' && TW.mode === 'town' && !twCardOpen()) twHonk(); });

  // a 2D job runs on top of the town. You stay in it, level after level, until its work for the day is used up
  let outAt = 0;
  setInterval(() => {
    let out = false;
    if (TW.frame) { dayCheck(); out = !goesLeft(TW.frame.site.id); }
    if (!out) outAt = 0; else if (!outAt) outAt = Date.now();
    done.classList.toggle('show', out && Date.now() - outAt > 6000);          // (time to see your result first)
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
    for (const j of TW.target === 'shop' ? [...dayLeft(), { id: 'shop' }] : dayLeft()) { const s = twSite(j.id); g.fillStyle = '#c4372b'; g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.arc(s.x * k, s.z * k, j.id === TW.target ? 9 : 6.5, 0, 6.3); g.fill(); g.stroke(); }
  };
  twJobs = function () {
    _jobs();
    const card = $('twCard'), h = card.querySelector('h1');
    card.querySelectorAll('[data-site]').forEach(b => { const need = jobNeeds(b.dataset.site); if (need) b.outerHTML = `<span style="font-family:var(--hand);color:var(--pencil)">${txt`needs: ${need.name}`}</span>`; });
    h.insertAdjacentHTML('afterend', `${storyBar()}<h3>${txt`Today`}</h3>${dayList()}<div class="btns"><button data-endday>${txt`End the day`}</button></div><h3>${txt`Everywhere`}</h3>`);
    dayWire(card);
  };
  twFrameClose = function () { if (!TW.frame) return; _close(); dayArrive(); };

  const _startJob = startJob;
  startJob = function (id, paid, lesson = null) {
    if (paid && !lesson) { dayCheck(); if (!goesLeft('grass')) {
      const c = twCard(`<h1>${txt`That's all the lawns for today`}</h1><p>${txt`Drive to another job, or end the day.`}</p><div class="btns"><button class="big" data-ok>${txt`Drive to another job`} ▶</button></div>`);
      c.querySelector('[data-ok]').addEventListener('click', () => { twCloseCard(); $('results').classList.add('hidden'); enterTown('grass'); });
      return;
    } }
    return _startJob(id, paid, lesson);
  };

  // Grass Routes' own results card gets a way straight back to the street
  const results = $('results');
  new MutationObserver(() => {
    const btns = !TW.mode && results.querySelector('.btns');
    if (!btns || btns.querySelector('[data-totown]')) return;
    const b = document.createElement('button'); b.dataset.totown = '1'; b.textContent = '← ' + txt`Town`;
    b.addEventListener('click', (e) => { e.stopPropagation(); results.classList.add('hidden'); showHub(); enterTown('grass'); });
    btns.appendChild(b);
    dayCheck();
    if (!goesLeft('grass')) b.textContent = txt`No more lawns today: drive on`;
  }).observe(results, { childList: true, subtree: true });
}
