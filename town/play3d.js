// ---------------------------------------------------------------------
//  3. THE CUSTOMERS' HOUSES, AND FINDING YOUR WAY: the neighbors' yards on Orchard Road (the same yards Grass
//     Routes mows and Leaf Me Alone clears), arrows to wherever you choose, and a horn.
//     Each game keeps its own money and progress: the town is only the map.
//  (town/build.py pastes this into world3d.js, just before the start-up lines)
// ---------------------------------------------------------------------
const DAY = { cell: 40 };

// ---- the houses: where each customer lives ----
// north side of Orchard Road first (front to the south), then the south side (front to the north).
// x = the left edge of the yard; every yard is the size you mow it in Grass Routes.
const ORCHARD = { north: 2032, south: 2248 };      // where the yards meet the pavement
const LOTS = [
  { id: 'grandpa', x: 1700, n: true }, { id: 'peterson', x: 2260, n: true }, { id: 'alvarez', x: 2980, n: true }, { id: 'kowalski', x: 3700, n: true },
  { id: 'daniels', x: 1700, n: false }, { id: 'henderson', x: 2580, n: false }, { id: 'whitmore', x: 3620, n: false }
].filter(l => YARDS.some(y => y.id === l.id));
for (const l of LOTS) {
  l.yard = YARDS.find(y => y.id === l.id);
  l.w = l.yard.w || 640; l.h = l.yard.h || 448;
  l.z = l.n ? ORCHARD.north - l.h : ORCHARD.south;                     // the top edge of the yard, on the map
  // a place inside the yard (as Grass Routes counts it) -> on the town's map
  l.at = (x, y) => l.n ? { x: l.x + x, z: l.z + y } : { x: l.x + l.w - x, z: l.z + l.h - y };
  l.rect = (r) => { const a = l.at(r.x, r.y), b = l.at(r.x + r.w, r.y + r.h); return [Math.min(a.x, b.x), Math.min(a.z, b.z), r.w, r.h]; };
}
for (const l of LOTS) {
  l.yard = YARDS.find(y => y.id === l.id);
  const dr = l.yard.driveway;
  TW_SITES.push({ id: 'at_' + l.id, lot: l, name: l.yard.name, go: txt`Knock on the door`, x: l.at(dr.x + dr.w / 2, 0).x, z: l.n ? 2095 : 2185, col: l.yard.look.roof });
}
// how their yard looks right now, from what each game saved
const lotMowed = (id) => career.lastMowed && career.lastMowed[id] !== undefined && grassDays(YARDS.find(y => y.id === id)) < BIZ.readyDays;
const lotCleared = (id) => leafCareer().done.includes(id);
function lotLawnTex(mowed, stripes) {
  const c = canvas2d(64, 64), g = c.getContext('2d'), rnd = seeded(mowed ? 3 : 4);
  g.fillStyle = mowed ? '#5c9b3c' : '#4d8231'; g.fillRect(0, 0, 64, 64);
  if (mowed) { g.fillStyle = '#72b04b'; g.fillRect(0, 0, 16, 64); g.fillRect(32, 0, 16, 64); }
  else for (let i = 0; i < 220; i++) { g.fillStyle = rnd() < 0.5 ? '#6a9c3e' : '#3d6b27'; g.fillRect(rnd() * 64, rnd() * 64, 1.5, 3); }
  return texFrom(c, [stripes, 1]);
}
// Each customer's place is built by Grass Routes itself, from the same plan you mow: the same house, fence,
// driveway, trees, flower beds and things in the yard, at the same size, seen from the same side.
function buildYardInto(l, houseG, yardG) {
  const keep = { YARD, YARD_W, YARD_H, AUTUMN, hills: HG.on, box: BOX.yard, fade: fadeables.length, trees: treeSpots.length };
  const y = l.yard;
  YARD = y; YARD_W = l.w; YARD_H = l.h; AUTUMN = 0; HG.on = false; BOX.yard = BOX.phone;
  buildHouse(y.house, { ...y.look, parent: houseG });
  const n = yardGroup.children.length, rnd = seeded(y.seed ?? 3);
  for (const t of y.trees) buildTree(t.x, t.y, t.r, rnd, true, yardG);
  buildBeds(); buildDriveway(); buildFence(); buildProps();
  for (const o of yardGroup.children.slice(n)) yardG.add(o);
  fadeables.length = keep.fade; treeSpots.length = keep.trees;
  ({ YARD, YARD_W, YARD_H, AUTUMN } = keep); HG.on = keep.hills; BOX.yard = keep.box;
}
function buildLots(P, own, flat, block, round) {
  const white = mat(0xf4f1ea), post = mat(0x6e5230), rnd = seeded(77);
  for (const l of LOTS) {
    const y = l.yard, cx = l.x + l.w / 2, cz = l.z + l.h / 2, d = y.driveway;
    const lawns = [false, true].map(m => new THREE.MeshStandardMaterial({ map: lotLawnTex(m, Math.round(l.w / 110)), roughness: 1, envMapIntensity: ENV }));
    l.lawn = flat(l.w, l.h, lawns[0], cx, cz, 0.14); l.mats = lawns;
    const holder = () => {
      const g = new THREE.Group(), at = l.at(0, 0);
      g.position.set(at.x, 0, at.z); if (!l.n) g.rotation.y = Math.PI; P.add(g); return g;
    };
    let yardG;
    own(() => { const houseG = holder(); yardG = holder(); buildYardInto(l, houseG, yardG); P.remove(yardG); });
    P.add(yardG);
    // what you cannot drive through: the house, the fence (the driveway gate is open), trees and big things
    block(...l.rect({ x: y.house.x - 4, y: y.house.y - 4, w: y.house.w + 8, h: y.house.h + 8 }));
    block(...l.rect({ x: 0, y: 0, w: l.w, h: 6 }));
    block(...l.rect({ x: 0, y: 0, w: 6, h: l.h })); block(...l.rect({ x: l.w - 6, y: 0, w: 6, h: l.h }));
    block(...l.rect({ x: 0, y: l.h - 6, w: Math.max(0, d.x - 4), h: 6 }));
    block(...l.rect({ x: d.x + d.w + 4, y: l.h - 6, w: l.w - d.x - d.w - 4, h: 6 }));
    for (const t of y.trees) { const p = l.at(t.x, t.y); round(p.x, p.z, 9); }
    for (const p of y.props || []) block(...l.rect(p));
    // the mailbox by the gate
    const mb = l.at(d.x - 24, l.h + 10);
    addMesh(new THREE.BoxGeometry(4, 30, 4), post, mb.x, 15, mb.z, P);
    addMesh(new RoundedBoxGeometry(16, 12, 24, 2, 3), mat(0x3b4a5c), mb.x, 34, mb.z, P);
    // the leaves, until somebody clears them
    const many = Math.round(l.w * l.h / 1500), geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
    const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ map: lfTex(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8 }), many);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
    for (let i = 0; i < many; i++) {
      const s = 8 + rnd() * 6;
      e.set(0, rnd() * 6.28, 0); q.setFromEuler(e);
      m4.compose(v.set(l.x + 12 + rnd() * (l.w - 24), 1.2 + rnd(), l.z + 12 + rnd() * (l.h - 24)), q, sc.set(s, 1, s)); m.setMatrixAt(i, m4);
      m.setColorAt(i, col.setHex(rnd.pick(LEAF_COLS)).multiplyScalar(0.85 + rnd() * 0.3));
    }
    m.receiveShadow = true; m.userData.live = true; P.add(m); l.leaves = m;
  }
}
// called every time you're back on the street: a yard you just mowed shows its stripes
function lotRefresh() {
  for (const l of LOTS) {
    if (!l.lawn) continue;
    l.lawn.material = l.mats[lotMowed(l.id) ? 1 : 0];
    l.leaves.visible = !lotCleared(l.id);
  }
}
// at the door: what this neighbor wants today
function lotCard(s) {
  const l = s.lot, y = l.yard, i = LEAF_YARDS.findIndex(d => d.id === l.id), leaf = LEAF_YARDS[i], lc = leafCareer();
  const tool = lc.owned.includes('blower') && lc.tool === 'blower' ? txt`Blow the leaves` : txt`Rake the leaves`;
  const why = !career.unlocked.includes(y.id) ? txt`Will call when you have ${y.stars} ★ (you have ${career.rep})`
    : career.weather === 'rain' ? txt`Nobody wants their lawn mowed in the rain.`
    : !(grassDays(y) >= BIZ.readyDays) ? txt`Mowed already. The grass needs a day or two.`
    : career.slot >= BIZ.jobsPerDay ? txt`You have done your lawns for today. Open your clipboard to go on to tomorrow.` : '';
  const c = twCard(`<h1>${twEsc(y.name)}</h1>
    <div class="row"><div class="nm">Grass Routes<small>${why || txt`The grass is ready.`}</small></div>${why ? `<button data-board class="quiet">${txt`Clipboard`}</button>` : `<button data-mow>${txt`Mow the lawn`} · $${y.pay}</button>`}</div>
    ${leaf ? `<div class="row"><div class="nm">Leaf Me Alone<small>${leafOpen(i, lc) ? (lotCleared(l.id) ? txt`cleared` : txt`the leaves are waiting`) : txt`clear the yard before first`}</small></div>${leafOpen(i, lc) ? `<button data-leaf>${tool} · $${leaf.pay}</button>` : ''}</div>` : ''}`);
  const on = (sel, fn) => { const b = c.querySelector(sel); if (b) b.addEventListener('click', fn); };
  TW.lastLot = s.id;
  on('[data-mow]', () => { twCloseCard(); lotMow(y.id); });
  on('[data-board]', () => { twCloseCard(); twGrass(); });
  on('[data-leaf]', () => { twCloseCard(); leafStart(l.id); });
}
function lotMow(id) {
  twTried('grass');
  TW.mowedAt = 'at_' + id;
  if (!PLAYER.chosen) return twGrass();
  leaveTown(); SFX.init(); yardsChanged = true;
  G.inHub = true; document.body.classList.add('inhub');
  if (isPhone) goFullscreen();
  startJob(id, true);
}

// ---- finding the way: a coarse map of the town where the streets are cheap and houses are walls ----
let dayGrid = null;
function dayMakeGrid() {
  const C = DAY.cell, nx = Math.ceil(TW.w / C), nz = Math.ceil(TW.h / C), cost = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = (i + 0.5) * C, z = (j + 0.5) * C;
    let c = TW_ROADS.some(r => x > r.x && x < r.x + r.w && z > r.z && z < r.z + r.h) ? 1 : 9;
    if (z > TW.h - 70 || TW.blocks.some(b => circleHitsRect(x, z, 30, b)) || TW.rounds.some(t => (x - t.x) ** 2 + (z - t.y) ** 2 < (t.r + 24) ** 2)) c = 60;   // (a way out if you're wedged in)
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

// ---- what you see: arrows on the road and a pin over the place you chose ----
function dayMakeThings() {
  if (TW.arrows) return;
  const sh = new THREE.Shape();
  sh.moveTo(14, 0); sh.lineTo(-6, 15); sh.lineTo(-13, 9); sh.lineTo(-1, 0); sh.lineTo(-13, -9); sh.lineTo(-6, -15); sh.closePath();
  const geo = new THREE.ShapeGeometry(sh); geo.rotateX(Math.PI / 2);
  TW.arrows = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0xffc62e, side: THREE.DoubleSide, transparent: true, opacity: 0.92, depthWrite: false, toneMapped: false }), 14);
  TW.arrows.frustumCulled = false; TW.arrows.userData.live = true; TW.group.add(TW.arrows);
  const red = mat(0xc4372b, { roughness: 0.35 }), white = mat(0xfaf5e6), g = TW.pin = new THREE.Group();
  addMesh(new THREE.SphereGeometry(19, 18, 14), red, 0, 24, 0, g, false);
  const tip = addMesh(new THREE.ConeGeometry(13, 30, 18), red, 0, 0, 0, g, false); tip.rotation.x = Math.PI;
  addMesh(new THREE.SphereGeometry(7, 12, 10), white, 0, 24, 15, g, false);
  addMesh(new THREE.SphereGeometry(7, 12, 10), white, 0, 24, -15, g, false);
  g.userData.live = true; g.visible = false; TW.group.add(g);
}
// ---- so a newcomer always knows where to go: arrows to the first job they have not tried yet ----
const NEXT = [['grass', 'at_grandpa'], ['pane', 'pane'], ['dough', 'dough'], ['leaf', 'leaf'], ['tide', 'tide'], ['weed', 'weed'], ['bale', 'bale']];
function twTried(job) {
  const had = twJson('town_tried') || [];
  if (had.includes(job)) return;
  try { localStorage.setItem('town_tried', JSON.stringify([...had, job])); } catch (e) {}
}
const twNext = () => { const had = twJson('town_tried') || [], n = NEXT.find(([job]) => !had.includes(job)); return n && n[1]; };
function twSuggest() {
  if (TW.noTips || TW.target || twCardOpen()) return;
  const s = twSite(twNext()), t = TW.truck;
  if (!s || Math.hypot(s.x - t.x, s.z - t.z) < 220) return;
  TW.target = s.id; TW.tip = s.id; TW.path = null;
}
function dayTick(dt) {
  twSuggest();
  const t = TW.truck, now = performance.now();
  let s = TW.target && twSite(TW.target);
  if (s && Math.hypot(s.x - t.x, s.z - t.z) < 150) { s = TW.target = null; TW.path = null; }     // you're there
  TW.pin.visible = !!s && Math.hypot(s.x - t.x, s.z - t.z) > 170;
  if (s) { TW.pin.position.set(s.x, 130 + Math.sin(now / 280) * 10, s.z); TW.pin.rotation.y = now / 900; }
  if (s && ((TW.pathT = (TW.pathT || 0) - dt) <= 0 || !TW.path)) { TW.pathT = 0.5; TW.path = dayRoute(t, s); }
  if (!s) TW.path = null;
  const marks = TW.path ? dayAlong([{ x: t.x, z: t.z }, ...TW.path.slice(1)], 90 + (now / 16) % 62, 62, 14) : [];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  marks.forEach((m, i) => { m4.compose(v.set(m.x, 1.1, m.z), q.setFromAxisAngle(up, -m.rot), one); TW.arrows.setMatrixAt(i, m4); });
  TW.arrows.count = marks.length; TW.arrows.instanceMatrix.needsUpdate = true;
  // the note in the corner: where you're heading (tap it to stop)
  const chip = $('twGoal');
  chip.classList.toggle('show', !!s);
  if (!s) return;
  const ahead = TW.path && dayAlong(TW.path, 220, 1, 1)[0] || s;
  $('twArrow').style.transform = `rotate(${wrapAngle(Math.atan2(ahead.z - t.z, ahead.x - t.x) - camYaw).toFixed(2)}rad)`;
  const who = TW.tip === s.id ? (s.lot ? 'Grass Routes' : s.name) : null;
  const text = `<b>${who ? txt`Try next: ${twEsc(who)}` : twEsc(s.name)}</b><small>${txt`tap to stop the arrows`}</small>`;
  if (TW.chipText !== text) { TW.chipText = text; $('twGoalText').innerHTML = text; }
}
function twHonk() {
  TW.honked = performance.now();                       // neighbors nearby wave back
  SFX.init();
  for (const d of [0, 0.22]) { SFX.tone(370, 0.17, 'square', 0.06, d); SFX.tone(466, 0.17, 'square', 0.05, d); }
}

if (!W3_ONLY) {
  const style = document.createElement('style');
  style.textContent = `
  #twGoal { position: fixed; left: max(8px, env(safe-area-inset-left)); top: calc(50px + env(safe-area-inset-top)); z-index: 6; display: none; align-items: center; gap: 8px;
    max-width: min(280px, 40vw); padding: 5px 12px 6px 7px; text-align: left; background: var(--paper, #f7f0dc); border: 3px solid var(--ink); border-radius: 10px;
    box-shadow: 3px 3px 0 var(--ink); color: var(--ink); font-family: var(--print); line-height: 1.12; }
  body.intown #twGoal.show { display: flex; }
  body.twcard #twGoal, body.twframe #twGoal { display: none !important; }
  #twGoal svg { flex: none; width: 30px; height: 30px; }
  #twGoal b { display: block; font-size: 16px; } #twGoal small { display: block; font-family: var(--hand); font-size: 16px; color: var(--green); }
  body.intown #notes { top: 116px !important; }                       /* (under the job button) */
  @media (max-width: 560px) { body.intown #notes { top: 182px !important; } }  /* (phone upright: under the map too) */
  body.paused #notes { visibility: hidden; }
  body.twcard #notes { visibility: hidden; }                          /* (never on top of a card) */
  @media (max-height: 430px) and (min-width: 561px) { body.intown #notes { top: 42px !important; max-width: calc(100vw - 440px); } }  /* (sideways phone: in the sky, not over the road) */
  @media (max-height: 300px) { #twCard .twHint { display: none; } }
  @media (max-height: 430px) { #twGoal { top: calc(42px + env(safe-area-inset-top)); } #twGoal b { font-size: 14px; } #twGoal small { font-size: 14px; } }`;
  document.head.appendChild(style);
  const chip = document.createElement('button'); chip.id = 'twGoal';
  chip.innerHTML = '<svg id="twArrow" viewBox="0 0 30 30" aria-hidden="true"><path d="M15 2 L26 16 H19.5 V28 H10.5 V16 H4 Z" fill="#ffc62e" stroke="#2a2a33" stroke-width="2.4" stroke-linejoin="round"/></svg><span id="twGoalText"></span>';
  document.body.appendChild(chip);
  chip.addEventListener('click', () => { if (TW.target === TW.tip) TW.noTips = true; TW.target = null; TW.path = null; chip.classList.remove('show'); SFX.tone(600, 0.05, 'sine', 0.06); });
  const honk = document.createElement('button'); honk.textContent = txt`Honk`;
  $('twBar').querySelector('.sp').insertAdjacentElement('afterend', honk);
  honk.addEventListener('pointerdown', () => twHonk());                  // (on the touch itself, so it sounds while your other thumb holds GO)
  window.addEventListener('keydown', (e) => { if (e.code === 'KeyH' && TW.mode === 'town' && !twCardOpen()) twHonk(); });

  const _enter = enterTown, _update = townUpdate, _mini = townMini, _jobs = twJobs, _open = twOpenSite;
  // coming back from a house, you're parked outside that house
  enterTown = function (spot) {
    if (TW.lastLot && (spot === 'grass' || spot === 'leaf')) spot = TW.lastLot;
    TW.lastLot = null;
    _enter(spot); document.body.classList.remove('firstlawn'); dayMakeThings(); lotRefresh(); TW.path = null;
  };
  twOpenSite = function (s) {
    if (s && s.lot) { if (TW.mode !== 'town') enterTown(s.id); return lotCard(s); }
    return _open(s);
  };
  townUpdate = function (dt) {
    const t = TW.truck, rot = t.rot;
    _update(dt);
    // nose against something and still holding GO: let the truck swing round, so nobody gets stuck
    if (!twCardOpen() && !TW.frame && Math.abs(t.v) < 40 && t.rot === rot) {
      const ph = phoneInput(0), turn = ph ? ph.turn : (down('ArrowRight', 'KeyD') ? 1 : 0) - (down('ArrowLeft', 'KeyA') ? 1 : 0), go = ph ? ph.drive : (down('ArrowUp', 'KeyW') ? 1 : 0);
      if (go > 0 && turn && !truckHits(t.x, t.z, t.rot + turn * 1.3 * dt)) t.rot += turn * 1.3 * dt;
    }
    if (TW.arrows && !TW.frame) dayTick(dt);
  };
  townMini = function () {
    _mini();
    const c = $('twMini'), g = c.getContext('2d'), k = c.width / TW.w;
    if (TW.path) { g.strokeStyle = '#e08a00'; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath(); TW.path.forEach((p, i) => i ? g.lineTo(p.x * k, p.z * k) : g.moveTo(p.x * k, p.z * k)); g.stroke(); }
  };
  // the list of places: show the way (drive there), or go straight there
  twJobs = function () {
    _jobs();
    const card = $('twCard');
    card.querySelectorAll('[data-site]').forEach(b => b.insertAdjacentHTML('beforebegin', `<button data-way="${b.dataset.site}" class="quiet">${txt`Show the way`}</button>`));
    card.querySelectorAll('[data-way]').forEach(b => b.addEventListener('click', () => { TW.target = b.dataset.way; TW.tip = null; TW.path = null; twCloseCard(); }));
  };

  // Grass Routes' own results card gets a way straight back to the street
  const results = $('results');
  new MutationObserver(() => {
    const btns = !TW.mode && results.querySelector('.btns');
    if (!btns || btns.querySelector('[data-totown]')) return;
    const b = document.createElement('button'); b.dataset.totown = '1'; b.textContent = '← ' + txt`Town`;
    b.addEventListener('click', (e) => { e.stopPropagation(); results.classList.add('hidden'); showHub(); enterTown(TW.mowedAt || 'grass'); });
    btns.appendChild(b);
  }).observe(results, { childList: true, subtree: true });
}
