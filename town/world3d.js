
// =====================================================================
//  ODD JOBS TOWN IN 3D  (town/world3d.js)
//  This file is not loaded on its own: town/build.py pastes it onto the end of Grass Routes' game code
//  (index-3d.html), so it can use everything in there: buildHouse, buildTree, buildCar, the worker, the
//  camera, the phone controls, the sounds. Grass Routes itself is not changed.
//
//  Three things live here:
//   1. THE TOWN   You drive Dad's pickup around a small town. Stop at a job's sign and tap the button to go to work.
//   2. JOB SCREENS  Grass Routes opens right here (it is this page). The 2D games open in a frame on top.
//   3. LEAF ME ALONE IN 3D  The leaf game, played in the Grass Routes yards with the same worker and camera.
// =====================================================================
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// build.py swaps Grass Routes' own start (title menu or first lawn) for W3_boot(first visit?); the town starts at the end of this file
var W3_first;
function W3_boot(first) { W3_first = first; }

const TW = {
  ox: 12000, oz: 12000,          // the town is built far away from the yard, so the two never show together
  w: 4800, h: 2950,              // its size, in the same units as the yards
  mode: null,                    // 'town' | 'leaf' | null (Grass Routes as usual)
  group: null, truck: null, truckG: null, blocks: [], rounds: [], near: null, frame: null, miniT: 0
};
// One codebase, two builds: inside the town the money is the town wallet (town.js); as a game on its own
// (build.py --leaf sets window.__W3_ONLY = 'leaf') there is no town and the leaf game keeps its own money.
const W3_ONLY = window.__W3_ONLY || null;
const twMoney = () => Math.floor(leafCareer().money);                 // the leaf game's own money
const twJson = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
const twKeys = (prefix) => { let n = 0; try { for (let i = 0; i < localStorage.length; i++) if (localStorage.key(i).startsWith(prefix)) n++; } catch (e) {} return n; };
const twEsc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---- the roads (rectangles on the town's own map: x to the east, z to the south) ----
const TW_ROADS = [
  { x: 200, z: 1235, w: 3200, h: 130 },      // Main Street
  { x: 440, z: 535, w: 1790, h: 130 },       // Maple Lane
  { x: 835, z: 535, w: 130, h: 1500 },       // First Avenue
  { x: 2035, z: 535, w: 130, h: 830 },       // Second Avenue
  { x: 1435, z: 1235, w: 130, h: 1440 },     // Beach Road, down to the cove
  { x: 1435, z: 2050, w: 3225, h: 180 }      // Orchard Road, where the customers live
];
// ---- the jobs: where you stop (x, z), and what opens ----
const TW_SITES = [
  { id: 'grass', name: 'Grass Routes', go: txt`Mow lawns`, x: 1090, z: 600, col: '#2f6f22' },
  { id: 'leaf', name: 'Leaf Me Alone', go: txt`Clear leaves`, x: 1700, z: 600, col: '#b3541e' },
  { id: 'pane', name: 'Pane Relief', go: txt`Clean windows`, x: 1640, z: 1300, col: '#2f6f9f', frame: 'pane-relief' },
  { id: 'dough', name: 'Dough Nut', go: txt`Run the bakery`, x: 2010, z: 1300, col: '#a8457a', frame: 'dough-nut' },
  { id: 'weed', name: 'Weed It and Reap', go: txt`Pull weeds`, x: 900, z: 1760, col: '#5d7a1f', frame: 'weed-it-and-reap' },
  { id: 'tide', name: 'Tide and Seek', go: txt`Hunt treasure`, x: 1500, z: 2560, col: '#1f7a86', frame: 'tide-and-seek' },
  { id: 'bale', name: 'Bale Out', go: txt`Haul hay`, x: 3020, z: 1300, col: '#9a6a12', frame: 'bale-out' },
  { id: 'snow', name: 'Snow Way Out', go: txt`Plow snow`, x: 520, z: 600, col: '#5b7d9c', page: 'snow-way-out' }
];
const twSite = (id) => TW_SITES.find(s => s.id === id);

// what each job's card says (read from the games' own saves)
function twInfo(id) {
  const leaf = leafCareer();
  return ({
    grass: () => ({ what: txt`Mow the neighbors' lawns in long straight stripes, with little overlap and gas left.`,
      rows: [[txt`Lawns mowed`, career.jobsDone || 0], [txt`Your mower`, currentMower().name.split(' · ')[0]]] }),
    leaf: () => ({ what: txt`Rake the autumn leaves onto the tarp in the same yards you mow. Save up for the leaf blower.`,
      rows: [[txt`Yards cleared`, `${leaf.done.filter(d => LEAF_YARDS.some(y => y.id === d)).length} / ${LEAF_YARDS.length}`], [txt`Tool`, leaf.owned.includes('blower') ? txt`Leaf blower` : txt`Rake`]] }),
    pane: () => ({ what: txt`Squeegee the shop windows. Dirty water drips onto clean glass, so wipe from the top.`,
      rows: [[txt`Buildings cleaned`, twKeys('panerelief_scores_')]] }),
    dough: () => ({ what: txt`Knead, bake and serve at the bakery counter before the morning rush runs out of patience.`,
      rows: [[txt`Days open`, (twJson('doughnut_career') || {}).open || 1]] }),
    weed: () => ({ what: txt`Pull the weeds before they go to seed and spread, and mind the customer's flowers.`,
      rows: [[txt`Gardens weeded`, ((twJson('weedit_career') || {}).done || []).length]] }),
    tide: () => ({ what: txt`Dash onto the wet sand for treasure while the tide is out, and get back before the wave.`,
      rows: [[txt`Beaches combed`, twKeys('tideseek_scores_')]] }),
    bale: () => ({ what: txt`Stack the hay bales on the trailer and drive them to the barn without losing the load.`,
      rows: [[txt`Fields delivered`, twKeys('baleout_scores_')]] }),
    snow: () => ({ what: txt`Plow driveways and lots, and push the snow onto the lawns. It is always winter up by the pond.`,
      rows: [[txt`Jobs cleared`, Object.keys((twJson('snow_career') || {}).best || {}).length]] }),
  })[id]();
}

// ---------------------------------------------------------------------
//  Looks: the page parts the town adds (a top bar, the job button, cards, the frame for the 2D games)
// ---------------------------------------------------------------------
{
  const css = document.createElement('style');
  css.textContent = `
  #twBar { position: fixed; left: 0; right: 0; top: 0; height: 44px; z-index: 6; display: none; align-items: center; gap: 10px;
    padding: 0 max(10px, env(safe-area-inset-right)) 0 max(10px, env(safe-area-inset-left)); box-sizing: border-box;
    font-family: var(--print); color: var(--ink); background: linear-gradient(var(--paper), var(--paper2)); border-bottom: 3px solid #6e5230; }
  #twBar b.t { font-family: var(--hand); font-size: 24px; font-weight: 400; white-space: nowrap; }
  #twBar .w { font-weight: 700; font-size: 19px; color: var(--green); white-space: nowrap; }
  #twBar .w small { font-weight: 600; font-size: 13px; color: var(--pencil); margin-right: 5px; text-transform: uppercase; letter-spacing: .5px; }
  #twBar .sp { flex: 1; }
  #twBar button { font-size: 16px; padding: 3px 12px; }
  body.intown #twBar { display: flex; }
  body.intown #hud, body.intown #miniWrap, body.intown #help, body.intown #results, body.intown #intro { display: none !important; }
  body.twcard #touchUI, body.twcard #twGo, body.twframe #touchUI, body.twframe #twBar, body.twframe #twGo, body.twframe #hud { display: none !important; }
  #twMini { position: fixed; right: max(8px, env(safe-area-inset-right)); top: 52px; width: 160px; height: 98px; z-index: 5; display: none;
    border: 2px solid #6e5230; border-radius: 4px; background: #8fb36a; box-shadow: 2px 2px 0 rgba(0,0,0,.3); }
  body.intown #twMini { display: block; }
  body.intown #notes { width: max-content; max-width: calc(100vw - 360px); }
  @media (max-width: 560px) { body.intown #notes { top: 160px; max-width: 92vw; } }
  body.twcard #twMini, body.twframe #twMini { display: none; }
  #twGo { position: fixed; left: max(8px, env(safe-area-inset-left)); top: calc(112px + env(safe-area-inset-top)); z-index: 7; display: none;   /* at the side: the middle is where you're driving */
    font-family: var(--print); font-size: 21px; font-weight: 700; padding: 8px 20px 9px; max-width: 40vw; line-height: 1.1; text-align: left;
    background: #dff0c8; border: 3px solid var(--ink); border-radius: 10px; box-shadow: 3px 3px 0 var(--ink); color: var(--ink); }
  #twGo small { display: block; font-family: var(--hand); font-weight: 400; font-size: 17px; color: var(--green); }
  #twGo.show { display: block; }
  #twCard { z-index: 30; text-align: left; max-height: calc(100vh - 20px); max-height: calc(100dvh - 20px); overflow-y: auto; box-sizing: border-box;
    width: min(560px, 94vw); min-width: 0; top: 50%; padding: 12px 18px 14px; }
  #twCard h1 { margin: 0 34px 4px 0; font-size: 28px; }
  #twCard p { margin: 4px 0 8px; font-family: var(--print); font-size: 16px; line-height: 1.3; }
  #twCard .x { position: absolute; right: 8px; top: 6px; font-size: 18px; padding: 0 9px; min-width: 0; }
  #twCard table { border-collapse: collapse; width: 100%; font-family: var(--print); font-size: 16px; margin: 4px 0 8px; }
  #twCard td { padding: 3px 4px; border-bottom: 1.5px dashed rgba(42,42,51,.25); }
  #twCard td:last-child { text-align: right; font-weight: 700; }
  #twCard .btns { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-top: 8px; }
  #twCard .btns .big { font-size: 22px; background: #dff0c8; flex: 1; }
  #twCard .row { display: flex; align-items: center; gap: 8px; padding: 5px 2px; border-bottom: 1.5px dashed rgba(42,42,51,.25); font-family: var(--print); font-size: 17px; }
  #twCard .row .nm { flex: 1; font-weight: 700; line-height: 1.15; } #twCard .row .nm small { display: block; font-weight: 500; font-size: 13.5px; color: var(--pencil); }
  #twCard .row .pr { font-weight: 700; color: var(--green); white-space: nowrap; }
  #twCard .row button { font-size: 16px; padding: 2px 12px; } #twCard .row button:disabled { opacity: .45; }
  #twCard .row .dot { width: 14px; height: 14px; border-radius: 50%; border: 2px solid var(--ink); flex: none; }
  #twCard h3 { font-family: var(--print); font-size: 14px; text-transform: uppercase; letter-spacing: 1px; color: var(--pencil); margin: 10px 0 2px; }
  #twCard .medal { display: inline-block; width: 15px; height: 15px; border-radius: 50%; vertical-align: -2px; margin-right: 4px; }
  #twCard .log { font-family: var(--print); font-size: 14px; color: var(--pencil); margin: 2px 0 0; padding-left: 18px; }
  @media (max-width: 460px) { #twBar { gap: 5px; padding-left: 6px; padding-right: 6px; } #twBar b.t { font-size: 17px; } #twBar button { padding: 1px 7px; } }
  @media (max-height: 400px) {
    #twBar { height: 36px; } #twBar b.t { font-size: 20px; } #twBar button { font-size: 14px; padding: 1px 9px; } #twMini { top: 42px; width: 126px; height: 77px; }
    #twCard { padding: 8px 14px 10px; } #twCard h1 { font-size: 22px; } #twCard p, #twCard table, #twCard .row { font-size: 14.5px; }
    #twCard .btns .big { font-size: 18px; } #twGo { font-size: 18px; padding: 5px 16px 6px; } #twGo small { font-size: 15px; }
  }
  @media (max-height: 430px) { #twGo { top: calc(98px + env(safe-area-inset-top)); } }
  #twFrame { position: fixed; inset: 0; z-index: 60; background: #22332b; display: none; }
  #twFrame iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }
  body.twframe #twFrame { display: block; }
  #twCard:not(.hidden), #twGo.show { animation: twPop .18s ease-out; } #twFrame { animation: twFade .28s ease-out; }
  @keyframes twPop { from { opacity: 0; scale: .96; } } @keyframes twFade { from { opacity: 0; } }
  body.inleaf #hud .fuel, body.inleaf #style, body.inleaf #combo, body.inleaf #stripe, body.inleaf #ghostDelta, body.inleaf #toolBtn,
  body.inleaf #altBtn, body.inleaf #finishBtn, body.inleaf #miniWrap, body.inleaf #help, body.inleaf #ctrlBtn, body.inleaf #levelBtn { display: none !important; }
  `;
  document.head.appendChild(css);
  const add = (tag, id, html, cls) => { const e = document.createElement(tag); e.id = id; if (cls) e.className = cls; e.innerHTML = html || ''; document.body.appendChild(e); return e; };
  add('div', 'twBar', `<b class="t">Odd Jobs Town</b><span class="sp"></span>
    <button id="twJobs">${txt`Jobs`}</button><button id="twSound" class="quiet"></button><button id="twFs" class="quiet">${ic('full')}</button>`);
  add('canvas', 'twMini', '').width = 300; $('twMini').height = 184;
  add('button', 'twGo', '');
  add('div', 'twCard', '', 'card hidden');
  add('div', 'twFrame', '');
}

// ---- a card (the same paper as the rest of the game) ----
function twCard(html, onClose) {
  const c = $('twCard');
  c.innerHTML = `<button class="x quiet" data-x>✕</button>` + html;
  c.classList.remove('hidden'); c.scrollTop = 0;
  document.body.classList.add('twcard');
  TW.onClose = onClose || null;
  c.querySelector('[data-x]').addEventListener('click', () => twCloseCard(true));
  keys.clear(); touch.steer = 0; touch.gas = touch.rev = false;
  return c;
}
function twCloseCard(byUser) {
  $('twCard').classList.add('hidden');
  document.body.classList.remove('twcard');
  const f = TW.onClose; TW.onClose = null;
  if (byUser && f) f();
}
const twCardOpen = () => !$('twCard').classList.contains('hidden');
function twSoundBtn() { $('twSound').innerHTML = SFX.on ? ic('sound') : ic('mute'); }

// ---------------------------------------------------------------------
//  1. BUILDING THE TOWN (once, the first time you arrive)
// ---------------------------------------------------------------------
// glue the town's thousands of small pieces (shutters, posts, steps) into a few big ones per block, so a phone can draw it.
// Plain painted pieces keep their color in their corners; anything with a picture on it is only glued to its own kind.
// Grass Routes' parts are made to be seen from a few steps away. From the truck, a fence rail or a rounded corner
// needs far fewer triangles, so the town swaps in lighter shapes before gluing (the yards themselves are not touched).
const twLight = new Map();
function twSlim(o) {
  const g = o.geometry, p = g.parameters;
  if (!p || g.attributes.color) return;
  let light = twLight.get(g);
  if (light === undefined) {
    light = null;
    if (g.type === 'CapsuleGeometry' && p.radius <= 2.5) light = new THREE.CapsuleGeometry(p.radius, p.length ?? p.height, 1, 6);
    else if (g.type === 'BoxGeometry' && p.width === 1 && p.height === 1 && p.widthSegments === 5) {       // a rounded box, two steps per corner
      g.computeBoundingBox();
      const s = g.boundingBox.getSize(new THREE.Vector3()), c = g.boundingBox.getCenter(new THREE.Vector3());
      light = new RoundedBoxGeometry(s.x, s.y, s.z, 1, Math.min(2, Math.min(s.x, s.y, s.z) * 0.25)).translate(c.x, c.y, c.z);
    }
    else if (g.type === 'SphereGeometry' && p.radius <= 9 && p.widthSegments > 7 && p.phiLength > 6 && p.thetaLength > 3)   // flower heads and the like
      light = new THREE.SphereGeometry(p.radius, 6, 4);
    twLight.set(g, light);
  }
  if (light) o.geometry = light;
}
function twGlue(root, cellSize = 900) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), lots = new Map(), c = new THREE.Vector3(), m4 = new THREE.Matrix4();
  root.traverse(o => {
    const m = o.material;
    if (!o.isMesh || o.isInstancedMesh || o.userData.live || !m || Array.isArray(m) || m.transparent || !o.visible) return;
    for (let a = o.parent; a && a !== root; a = a.parent) if (a.userData.live || !a.visible) return;
    if (!o.geometry || !o.geometry.attributes.position) return;
    twSlim(o);
    const g = o.geometry;
    if (!g.boundingSphere) g.computeBoundingSphere();
    c.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld).applyMatrix4(inv);
    const std = m.type === 'MeshStandardMaterial' && !m.normalMap && !m.emissiveMap, plain = std && !m.map && !m.vertexColors;
    // (plain paints that are nearly as shiny as each other are glued together, to save drawing work)
    const same = [plain ? Math.round(m.roughness * 3) : m.roughness, plain ? Math.round(m.metalness * 3) : m.metalness, m.side, plain ? Math.round(m.envMapIntensity * 2) : m.envMapIntensity, m.alphaTest, std ? m.emissive.getHex() : 0, m.polygonOffset ? m.polygonOffsetFactor : 0].join('|');
    // (pieces with the same picture and paint, such as every tree's bark, are glued too; so are pieces that already carry their colors)
    const kind = plain ? 'p|' + same : std && g.attributes.uv && m.map && !m.vertexColors ? 'm|' + m.map.uuid + '|' + m.color.getHex() + '|' + same
      : std && m.vertexColors && !m.map && g.attributes.color ? 'v|' + m.color.getHex() + '|' + same : m.uuid;
    const big = g.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis() > cellSize;
    const key = [big ? 'big' : Math.floor(c.x / cellSize) + ',' + Math.floor(c.z / cellSize), kind, o.castShadow, o.receiveShadow].join('|');
    if (!lots.has(key)) lots.set(key, { plain, vc: kind[0] === 'v', list: [] });
    lots.get(key).list.push(o);
  });
  let before = 0, after = 0;
  for (const { plain, vc, list } of lots.values()) {
    if (list.length < 2) continue;
    const first = list[0], M = first.material, parts = [], uv = !plain && !!M.map;
    for (const o of list) {
      const src = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      if (!src.attributes.normal) src.computeVertexNormals();
      const g = new THREE.BufferGeometry(), n = src.attributes.position.count;
      g.setAttribute('position', src.attributes.position); g.setAttribute('normal', src.attributes.normal);
      if (uv) g.setAttribute('uv', src.attributes.uv || new THREE.BufferAttribute(new Float32Array(n * 2), 2));
      if (vc) g.setAttribute('color', src.attributes.color);
      m4.multiplyMatrices(inv, o.matrixWorld); g.applyMatrix4(m4);
      if (m4.determinant() < 0) {                              // a mirrored piece: keep its faces pointing outward
        const p = g.attributes.position.array, nn = g.attributes.normal.array;
        for (let i = 0; i < n; i += 3) for (const a of [p, nn]) for (let k = 0; k < 3; k++) { const t = a[(i + 1) * 3 + k]; a[(i + 1) * 3 + k] = a[(i + 2) * 3 + k]; a[(i + 2) * 3 + k] = t; }
      }
      if (plain) {
        const col = new Float32Array(n * 3), k = o.material.color;
        for (let i = 0; i < n; i++) { col[i * 3] = k.r; col[i * 3 + 1] = k.g; col[i * 3 + 2] = k.b; }
        g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      }
      parts.push(g);
    }
    const geo = mergeGeometries(parts);
    if (!geo) continue;
    for (const o of list) { o.geometry.dispose(); o.parent.remove(o); }
    let mm = M;
    if (plain) { mm = M.clone(); mm.color.setRGB(1, 1, 1); mm.vertexColors = true; mm.onBeforeCompile = M.onBeforeCompile; mm.customProgramCacheKey = () => 'twglue|' + (M.customProgramCacheKey ? M.customProgramCacheKey() : ''); }
    const mesh = new THREE.Mesh(geo, mm);
    mesh.castShadow = first.castShadow; mesh.receiveShadow = first.receiveShadow;
    root.add(mesh);
    before += list.length; after++;
  }
  TW.glued = [before, after];
}

// a picture with words on it (shop signs, the name over each job)
function twSignTex(lines, bg, fg, w = 512, h = 160) {
  const c = canvas2d(w, h), t = texFrom(c);
  const draw = () => {
    const g = c.getContext('2d');
    g.clearRect(0, 0, w, h);
    g.fillStyle = bg; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 14); g.fill();
    g.lineWidth = 6; g.strokeStyle = fg; g.stroke();
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const big = lines.length > 1 ? h * 0.4 : h * 0.52;
    let size = big; g.font = `700 ${size}px "Barlow Semi Condensed", "Arial Narrow", sans-serif`;
    while (g.measureText(lines[0]).width > w - 40 && size > 20) { size -= 4; g.font = `700 ${size}px "Barlow Semi Condensed", "Arial Narrow", sans-serif`; }
    g.fillText(lines[0], w / 2, lines.length > 1 ? h * 0.36 : h * 0.52);
    if (lines[1]) { g.font = `400 ${h * 0.24}px "Gochi Hand", cursive`; g.fillText(lines[1], w / 2, h * 0.72); }
    t.needsUpdate = true;
  };
  draw();
  TW.redraw.push(draw);
  return t;
}

// Turn each tall thing into one see-through-able piece, in the same shape Grass Routes uses for its own
// (fadeables: { group, mats, box }): glue its parts, give it its own paint, and hang its signs on it.
function twTall(P, tall, signs) {
  P.updateMatrixWorld(true);
  const boxes = tall.map(g => new THREE.Box3().setFromObject(g));
  for (const s of signs) {
    const at = s.getWorldPosition(new THREE.Vector3());
    const i = boxes.findIndex(b => b.clone().expandByScalar(14).containsPoint(new THREE.Vector3(at.x, Math.min(at.y, b.max.y), at.z)));
    if (i >= 0) tall[i].attach(s);
  }
  TW.tall = tall.map(g => {
    twGlue(g);
    const own = new Map();
    g.traverse(o => {
      if (!o.isMesh || Array.isArray(o.material)) return;
      let m = own.get(o.material);
      if (!m) {
        m = o.material.clone();                               // (clone() leaves the shader extras behind)
        m.onBeforeCompile = o.material.onBeforeCompile; m.customProgramCacheKey = o.material.customProgramCacheKey;
        own.set(o.material, m);
      }
      o.material = m;
    });
    g.userData.live = true;                                   // the town-wide gluing leaves it alone
    return { group: g, mats: [...own.values()], box: new THREE.Box3().setFromObject(g) };
  });
}
// see-through for anything in the town that is in the way: the same rule as in the yards
function twFade(dt) {
  const yard = fadeables.splice(0, fadeables.length, ...TW.tall);
  updateFading(dt);
  fadeables.splice(0, fadeables.length, ...yard);
}
// Dad's pickup, in the shape of a small American work truck: a square nose with a chrome grille, an upright
// cab, an open bed and big arched wheels. Built facing +z; 62 wide, 144 long.
function twPickup(parent, color) {
  const g = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color, metalness: 0.45, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: ENV * 2.4 });
  const glassM = new THREE.MeshPhysicalMaterial({ color: 0x1c2630, metalness: 0.3, roughness: 0.05, clearcoat: 1, envMapIntensity: ENV * 3 });
  const chrome = mat(0xdfe3e8, { roughness: 0.2, metalness: 0.9, envMapIntensity: ENV * 2.5 });
  const black = mat(0x1a1a1c, { roughness: 0.85 }), alloy = mat(0xaab0b7, { roughness: 0.3, metalness: 0.85, envMapIntensity: ENV * 2 });
  const lamp = new THREE.MeshStandardMaterial({ color: 0xf4f2ea, emissive: 0x6a6656, roughness: 0.2 });
  const amber = new THREE.MeshStandardMaterial({ color: 0xe8962a, emissive: 0x3a2000, roughness: 0.3 });
  const red = new THREE.MeshStandardMaterial({ color: 0xb51a1a, emissive: 0x420707, roughness: 0.3 });
  const box = (w, h, d, m, x, y, z, round = 1.6) => addMesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(round, w / 2.1, h / 2.1, d / 2.1)), m, x, y, z, g);
  // a side view (pairs of [length, height], front is +) pushed out to a width
  const side = (pts, width, material, x = 0, arches = []) => {
    const sh = new THREE.Shape();
    sh.moveTo(...pts[0]);
    for (let i = 1; i < pts.length; i++) {
      const a = arches.find(k => k.after === i - 1);
      if (a) { sh.lineTo(a.z - a.r, pts[0][1]); sh.absarc(a.z, pts[0][1], a.r, Math.PI, 0, true); }
      sh.lineTo(...pts[i]);
    }
    sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: width - 2.4, bevelEnabled: true, bevelThickness: 1.2, bevelSize: 1, bevelSegments: 2, curveSegments: 14 });
    geo.rotateY(-Math.PI / 2); geo.translate((width - 2.4) / 2, 0, 0);
    return addMesh(geo, material, x, 0, 0, g);
  };
  const R = 14, ZF = 45, ZR = -44, low = 11, belt = 37, wheels = [];
  // wheels, with black arches over them
  for (const sx of [-1, 1]) for (const z of [ZF, ZR]) {
    const turnG = new THREE.Group(), spin = new THREE.Group(); turnG.position.set(sx * 26, R, z); turnG.userData.live = true; turnG.add(spin); g.add(turnG);
    wheels.push({ turnG, spin, front: z === ZF, r: R });
    addMesh(new THREE.CylinderGeometry(R, R, 10, 28), black, 0, 0, 0, spin).rotation.z = Math.PI / 2;
    addMesh(new THREE.CylinderGeometry(R * 0.58, R * 0.58, 10.6, 8), alloy, sx * 0.2, 0, 0, spin).rotation.z = Math.PI / 2;
    for (const a of [0, Math.PI / 2]) addMesh(new THREE.BoxGeometry(1, R * 1.02, 2.2), black, sx * 5.6, 0, 0, spin).rotation.x = a;   // spokes, so you see it roll
    addMesh(new THREE.CylinderGeometry(R * 0.2, R * 0.2, 11.6, 10), chrome, sx * 0.4, 0, 0, spin).rotation.z = Math.PI / 2;
    const arch = addMesh(new THREE.TorusGeometry(R + 3.4, 1.9, 8, 24, Math.PI), black, sx * 30, low + 1.5, z, g); arch.rotation.y = Math.PI / 2;
  }
  // the frame underneath
  box(34, 7, 124, black, 0, 15, 0);
  // nose and cab floor: a flat hood and a tall, square front
  side([[-6, low], [68, low], [69, belt - 6], [66, belt - 1], [30, belt + 2], [-6, belt]], 60, paint, 0, [{ after: 0, z: ZF, r: R + 3 }]);
  box(40, 2, 28, paint, 0, belt + 1.6, 46, 1);                                   // the raised middle of the hood
  // cab: glass all round, a painted roof and pillars
  const top = belt + 24;
  side([[-6, belt - 1], [30, belt], [19, top], [-5, top]], 52, glassM);
  box(54, 4, 29, paint, 0, top + 1.4, 6.5, 2);
  for (const sx of [-1, 1]) {
    for (const [z0, z1] of [[30, 19.5], [7, 7], [-5, -4.5]]) barC([sx * 26.4, belt, z0], [sx * 26.4, top, z1], 1.5, paint, g);
    box(1.2, 2, 6, chrome, sx * 30.4, belt - 6, 2, 0.5);                           // door handle
    box(0.8, 20, 0.8, black, sx * 30.2, 24, -3, 0.3); box(0.8, 20, 0.8, black, sx * 30.2, 24, 26, 0.3);   // door edges
    box(6, 1.6, 2, black, sx * 31, belt + 1, 27, 0.6);                             // mirror arm
    box(4, 9, 6, paint, sx * 35, belt + 3, 26, 1.8);
    box(6, 3, 46, black, sx * 30, 12.5, 2, 1.2);                                   // running board
  }
  // the open bed: two sides, a front wall, a tailgate and a ribbed floor
  for (const sx of [-1, 1]) {
    side([[-69, low + 7], [-8, low + 7], [-8, belt], [-69, belt]], 6, paint, sx * 27, [{ after: 0, z: ZR, r: R + 3 }]);
    box(7, 2, 62, black, sx * 27, belt + 1, -38.5, 0.8);                           // the rail on top
  }
  box(48, 3, 61, black, 0, 24, -38.5, 0.8);
  for (let x = -18; x <= 18; x += 9) box(3, 1, 58, black, x, 26, -38.5, 0.4);
  box(50, 13, 4, paint, 0, belt - 6.5, -9, 1.4);
  box(50, 18, 4.5, paint, 0, belt - 9, -67, 1.4);
  box(10, 2.4, 1.4, chrome, 0, belt - 5, -69.6, 0.6);
  // the face: a big chrome grille with bars, square headlights, a heavy bumper
  box(32, 15, 2, chrome, 0, 25.5, 69.6, 0.9);
  for (const y of [21, 25.5, 30]) box(28, 2, 1, black, 0, y, 70.8, 0.4);
  for (const sx of [-1, 1]) {
    box(10, 7, 2.4, lamp, sx * 23, 29, 69.4, 1); box(10, 3.4, 2.4, amber, sx * 23, 22.6, 69.4, 0.8);
    box(5, 13, 2.4, red, sx * 27, 29, -69.6, 0.9);                                  // tail lights
  }
  box(62, 8, 6, chrome, 0, 14, 70, 2.4);
  box(62, 6, 6, chrome, 0, 15, -70, 2);
  for (const wl of wheels) twGlue(wl.spin);
  g.userData.wheels = wheels; g.userData.tail = red;
  parent.add(g);
  return g;
}
// a soft dark patch under something that moves (cheaper than a real shadow, which would be redrawn every frame)
function twBlob(wide, deep) {
  if (!twBlob.mat) {
    const c = canvas2d(64, 64), g = c.getContext('2d'), grad = g.createRadialGradient(32, 32, 8, 32, 32, 32);
    grad.addColorStop(0, 'rgba(0,0,0,0.6)'); grad.addColorStop(0.65, 'rgba(0,0,0,0.42)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
    twBlob.mat = new THREE.MeshBasicMaterial({ map: texFrom(c, [1, 1]), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -20 });
  }
  const geo = new THREE.PlaneGeometry(wide, deep); geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, twBlob.mat); m.position.y = 1.4; m.userData.live = true; return m;
}
const twNoShadow = (o) => o.traverse(x => { if (x.isMesh) x.castShadow = false; });
// ---- the trailer behind the pickup: what's on it depends on the job ----
// It hangs from the hitch and follows the truck. Its local +x is forward, with the hitch at 0.
const COVE = { x: 1050, z: 3150, sea: 520, sand: 640 };
const TRAILER = { hitch: 74, axle: 74, tow: 100, bed: 18, bend: 1.1 };      // tow: how long it handles (longer is calmer)
function twTrailer() {
  const g = new THREE.Group();
  const steel = mat(0x3c4046, { roughness: 0.55, metalness: 0.6 }), plank = mat(0x9a7446, { roughness: 0.9 }), black = mat(0x1a1a1c, { roughness: 0.85 });
  const box = (w, h, d, m, x, y, z, r = 1) => addMesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), m, x, y, z, g);
  for (const sz of [-1, 1]) barC([0, 14, 0], [-30, 14, sz * 16], 2, steel, g);                     // the tongue
  box(84, 4, 56, plank, -70, TRAILER.bed - 2, 0);
  for (const sz of [-1, 1]) {
    box(84, 3, 3, steel, -70, TRAILER.bed + 11, sz * 28);
    for (const x of [-29, -56, -84, -111]) box(3, 13, 3, steel, x, TRAILER.bed + 5, sz * 28);
    addMesh(new THREE.CylinderGeometry(11, 11, 7, 24), black, -TRAILER.axle, 11, sz * 33, g).rotation.x = Math.PI / 2;
    addMesh(new THREE.CylinderGeometry(5, 5, 7.6, 10), mat(0xaab0b7, { roughness: 0.3, metalness: 0.85 }), -TRAILER.axle, 11, sz * 33, g).rotation.x = Math.PI / 2;
    box(30, 3, 10, steel, -TRAILER.axle, 24, sz * 33, 1.4);                                            // mudguards
    box(2, 5, 6, new THREE.MeshStandardMaterial({ color: 0xb51a1a, emissive: 0x420707 }), -113, TRAILER.bed, sz * 23);
  }
  box(3, 8, 56, steel, -28.5, TRAILER.bed + 3, 0); box(3, 8, 56, steel, -111.5, TRAILER.bed + 3, 0);
  return g;
}
// the gear for each job, standing on the trailer bed (made the first time it's needed)
function twGear(id) {
  const g = new THREE.Group(), y = TRAILER.bed;
  const box = (w, h, d, c, x, yy, z, r = 1.5) => addMesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), mat(c, { roughness: 0.8 }), x, yy, z, g);
  const cyl = (r1, r2, h, c, x, yy, z, open) => addMesh(new THREE.CylinderGeometry(r1, r2, h, 18, 1, !!open), mat(c, { roughness: 0.6, side: THREE.DoubleSide }), x, yy, z, g);
  const bar = (a, b, r, c) => barC(a, b, r, mat(c, { roughness: 0.6 }), g);
  const bucket = (x, z, c) => {
    cyl(9, 7, 15, c, x, y + 7.5, z, true); cyl(7, 7, 1, c, x, y + 0.5, z); cyl(8.2, 8.2, 1, 0x7fc4dd, x, y + 11, z);
    const h = addMesh(new THREE.TorusGeometry(9, 0.8, 6, 20, Math.PI), mat(0x8a8f96), x, y + 15, z, g); h.rotation.y = 0.7;
  };
  if (id === 'grass') {
    const mw = buildMower(false, 'walk', g, null, mowerById('walk30'));
    styleMower(mowerById('walk30'), mw); mw.userData.worker.visible = false; mw.position.set(-76, y, -4); mw.rotation.y = 0;
    box(13, 18, 9, 0xc0392b, -40, y + 9, 17, 2.5); box(4, 4, 4, 0x222222, -40, y + 20, 17);               // the gas can
  } else if (id === 'leaf') {
    for (const [x, z, h] of [[-98, -13, 26], [-97, 14, 23], [-78, 9, 27]]) {                                // paper leaf sacks
      box(17, h, 19, 0xb98d57, x, y + h / 2, z, 3);
      for (let i = 0; i < 9; i++) box(7, 2, 5, [0xd9621e, 0xe0a321, 0xa83a22][i % 3], x - 6 + (i % 3) * 6, y + h + 1 + (i % 2), z - 6 + Math.floor(i / 3) * 6, 0.8).rotation.y = i;
    }
    bar([-108, y + 4, -24], [-42, y + 16, 8], 1.5, 0xa9824f);                                               // the rake
    for (let k = -4; k <= 4; k++) bar([-42, y + 16, 8], [-30 - Math.abs(k), y + 3, 8 + k * 3.6], 0.8, 0x4f6b52);
    if (leafCareer().owned.includes('blower')) { box(20, 14, 12, 0xe0782a, -48, y + 7, -15, 4); bar([-40, y + 6, -15], [-31, y + 3, 2], 3, 0x333333); }
  } else if (id === 'pane') {
    for (const z of [-13, 3]) bar([-112, y + 20, z], [-34, y + 30, z], 1.7, 0xc9ced4);                     // the ladder, resting on the end boards
    for (let x = -106; x <= -40; x += 11) { const t = (x + 112) / 78; bar([x, y + 20 + t * 10, -13], [x, y + 20 + t * 10, 3], 1.1, 0xc9ced4); }
    bucket(-66, 17, 0x2f6f9f); bucket(-88, 16, 0xd8403a);
    bar([-46, y + 1, 16], [-34, y + 1, 4], 1.2, 0x333333); box(3, 2, 20, 0x222222, -46, y + 2, 16);        // a squeegee
  } else if (id === 'dough') {
    for (const [x, z] of [[-97, -12], [-96, 12], [-80, -2]]) { box(18, 16, 20, 0xefe4c6, x, y + 8, z, 6); box(19, 4, 8, 0xa8457a, x, y + 9, z); }   // flour sacks
    for (let i = 0; i < 4; i++) box(24 - (i % 2), 6, 22, i % 2 ? 0xfff6e8 : 0xf07aa8, -49, y + 3 + i * 6.4, 8 - (i % 2) * 2, 0.8);              // cake boxes
  } else if (id === 'weed') {
    for (const [x, z, c] of [[-100, -14, 0xe2574c], [-98, 6, 0xf2c230], [-84, -4, 0xb06ad8], [-82, 17, 0xf4f1ea]]) {
      cyl(7, 5, 10, 0xb5623a, x, y + 5, z); addMesh(new THREE.SphereGeometry(7.5, 10, 8), mat(0x3f8a2f), x, y + 14, z, g); addMesh(new THREE.SphereGeometry(3, 8, 6), mat(c), x + 2, y + 21, z, g);
    }
    box(24, 11, 20, 0x6a4a2e, -52, y + 5.5, -13, 5);                                                        // a sack of soil
    bar([-66, y + 3, 18], [-34, y + 7, 12], 1.5, 0xa9824f); for (const k of [-4, 0, 4]) bar([-66, y + 3, 18 + k], [-78, y + 2, 18 + k], 0.8, 0x8a8f96);
  } else if (id === 'tide') {
    bar([-106, y + 3, -12], [-48, y + 24, -12], 1.3, 0x2a2a33);                                             // the metal detector
    addMesh(new THREE.TorusGeometry(11, 2, 8, 24), mat(0x1f7a86), -106, y + 3, -12, g).rotation.x = Math.PI / 2;
    box(12, 7, 6, 0xf2c230, -52, y + 23, -12);
    bucket(-68, 13, 0xf2c230);
    bar([-100, y + 2, 15], [-58, y + 2, 22], 1.4, 0xd8403a); box(15, 2, 12, 0xd8403a, -103, y + 2, 14);    // a spade
  } else if (id === 'bale') {
    const bale = (x, yy, z) => { box(32, 17, 23, 0xd8b54a, x, yy, z, 4); for (const dx of [-9, 9]) box(1.6, 17.6, 23.6, 0x8a6a22, x + dx, yy, z, 0.4); };
    for (const x of [-92, -58]) for (const z of [-13, 13]) bale(x, y + 8.5, z);
    bale(-86, y + 26, 0); bale(-53, y + 26, 0);
  } else if (id === 'snow') {
    bar([-105, y + 3, 0], [-45, y + 22, 0], 1.5, 0xa9824f); box(4, 16, 34, 0xc0392b, -108, y + 8, 0);
  } else {                                                                                                   // the tool shop: a toolbox and a crate
    box(30, 14, 16, 0xc0392b, -62, y + 7, -8, 3); box(18, 3, 3, 0x222222, -62, y + 18, -8); box(30, 1.4, 16.6, 0x222222, -62, y + 10, -8);
    box(24, 16, 24, 0x9a7446, -94, y + 8, 10);
  }
  return g;
}
function twLoad(id) {
  const key = id + (id === 'leaf' && leafCareer().owned.includes('blower') ? '+' : '');
  if (!TW.trailer || TW.load === key) return;
  TW.gear = TW.gear || {};
  if (!TW.gear[key]) { TW.gear[key] = twGear(id); twGlue(TW.gear[key]); twNoShadow(TW.gear[key]); TW.trailer.add(TW.gear[key]); }
  for (const k in TW.gear) TW.gear[k].visible = k === key;
  TW.load = key;
}
// pull the trailer along: its axle trails the hitch. Backing up, it just straightens out, so it never jackknifes.
// where the trailer points after the hitch moves from (ax, az) to (bx, bz): its wheels roll but never slide
// sideways. Driving forward it follows; backing up it swings the other way and wants to fold, like a real one.
function twTrailTurn(dir, ax, az, bx, bz) {
  return dir + ((bz - az) * Math.cos(dir) - (bx - ax) * Math.sin(dir)) / TRAILER.tow;
}
const twHitch = (x, z, rot) => ({ x: x - Math.cos(rot) * TRAILER.hitch, z: z - Math.sin(rot) * TRAILER.hitch });
function twTow(snap) {
  const t = TW.truck, h = twHitch(t.x, t.z, t.rot);
  if (snap || TW.trailRot === undefined) TW.trailRot = t.rot;
  TW.trailer.position.set(TW.ox + h.x, TW.truckG.position.y, TW.oz + h.z);
  TW.trailer.rotation.y = -TW.trailRot;
}
// one small step of driving. The truck turns about its back axle, so the nose swings out, and backing up
// with the wheel over pushes the trailer the opposite way.
function twDrive(t, dt) {
  const before = { x: t.x, z: t.z, rot: t.rot }, h0 = twHitch(t.x, t.z, t.rot);
  const a = TRUCK.axle, rx = t.x - Math.cos(t.rot) * a, rz = t.z - Math.sin(t.rot) * a;
  const rot = t.rot + t.v * Math.tan(t.steer) / TRUCK.wheelbase * dt;
  const nrx = rx + Math.cos(rot) * t.v * dt, nrz = rz + Math.sin(rot) * t.v * dt;
  const nx = nrx + Math.cos(rot) * a, nz = nrz + Math.sin(rot) * a;
  if (!truckHits(nx, nz, rot)) { t.x = nx; t.z = nz; t.rot = rot; }
  else if (!truckHits(nx, t.z, t.rot)) { t.x = nx; t.v *= 0.96; twGlance(t, Math.cos(t.rot) > 0 ? 0 : Math.PI, dt); }          // scrape along whatever it is
  else if (!truckHits(t.x, nz, t.rot)) { t.z = nz; t.v *= 0.96; twGlance(t, Math.sin(t.rot) > 0 ? Math.PI / 2 : -Math.PI / 2, dt); }
  else twBump(t);
  const h1 = twHitch(t.x, t.z, t.rot), was = wrapAngle(TW.trailRot - before.rot);
  const dir = twTrailTurn(TW.trailRot, h0.x, h0.z, h1.x, h1.z);
  let bend = wrapAngle(dir - t.rot);
  if (t.v < 0 && !(TW.free > 0)) {
    const ax = h1.x - Math.cos(dir) * TRAILER.tow, az = h1.z - Math.sin(dir) * TRAILER.tow;
    const folded = Math.abs(bend) > TRAILER.bend && Math.abs(bend) >= Math.abs(was);
    if (folded || (truckSpotHits(ax, az, 30) && !truckSpotHits(h0.x - Math.cos(TW.trailRot) * TRAILER.tow, h0.z - Math.sin(TW.trailRot) * TRAILER.tow, 30))) {
      t.x = before.x; t.z = before.z; t.rot = before.rot;
      if (folded && performance.now() - (TW.foldSaid || -1e9) > 6000) { TW.foldSaid = performance.now(); note(txt`The trailer is folding up. Pull forward to straighten it.`); }
      twBump(t);
      return;
    }
  }
  bend = clamp(bend, -TRAILER.bend, TRAILER.bend);
  TW.trailRot = t.rot + bend;
}
// a glancing touch turns the truck along the wall or fence, so it never hangs up on a corner
function twGlance(t, along, dt) {
  if (t.v <= 0) return;
  const rot = t.rot + wrapAngle(along - t.rot) * Math.min(1, dt * 3);
  if (!truckHits(t.x, t.z, rot)) t.rot = rot;
}
// boxed in with no way out (it can happen among the trees in somebody's yard): after a few seconds of trying,
// the pickup is put back on the nearest street
function twRescue(t) {
  let best = null;
  for (const r of TW_ROADS) {
    const along = r.w > r.h, rot = along ? (Math.cos(t.rot) >= 0 ? 0 : Math.PI) : (Math.sin(t.rot) >= 0 ? Math.PI / 2 : -Math.PI / 2);
    for (let d = 140; d <= (along ? r.w : r.h) - 80; d += 40) {
      const x = along ? r.x + d : r.x + r.w / 2, z = along ? r.z + r.h / 2 : r.z + d, far = Math.hypot(x - t.x, z - t.z);
      if ((!best || far < best.far) && !truckHits(x, z, rot)) best = { x, z, rot, far };
    }
  }
  if (!best) return;
  Object.assign(t, { x: best.x, z: best.z, rot: best.rot, v: 0, steer: 0 });
  TW.trailRot = best.rot;
  note(txt`Stuck! Back onto the street.`);
}
function twBump(t) {
  if (Math.abs(t.v) > 90) { G.shake = 0.5; SFX.noiseHit(0.12, 300, 0.25); }
  t.v = t.v > 90 ? -t.v * 0.12 : 0;
}
function buildTown() {
  if (TW.group) return;
  const P = TW.group = new THREE.Group();
  P.position.set(TW.ox, 0, TW.oz);
  scene.add(P);
  TW.redraw = [];
  const rnd = seeded(2026);
  const flat = (w, d, color, x, z, y = 0.2, extra) => {
    const p = new THREE.PlaneGeometry(w, d); p.rotateX(-Math.PI / 2);
    const layer = y >= 0.25 ? 3 : y >= 0.15 ? 2 : 1;
    if (typeof color === 'object') Object.assign(color, { polygonOffset: true, polygonOffsetFactor: -layer, polygonOffsetUnits: -4 * layer });
    const paintOn = typeof color === 'object' ? color : mat(color, Object.assign({ polygonOffset: true, polygonOffsetFactor: -layer, polygonOffsetUnits: -4 * layer }, extra));
    const m = new THREE.Mesh(p, paintOn); m.position.set(x, y >= 0.25 ? y + 0.6 : y >= 0.15 ? y + 0.3 : y, z); m.receiveShadow = true; P.add(m); return m;
  };
  const block = (x, z, w, h) => TW.blocks.push({ x, y: z, w, h });
  const round = (x, z, r) => TW.rounds.push({ x, y: z, r });

  // the land: the same grass as the neighbors' lawns, as far as you can see
  {
    const geo = new THREE.PlaneGeometry(6000, 6000); geo.rotateX(-Math.PI / 2);
    const land = outerLawnMat.clone(); land.color.multiplyScalar(1.6);   // (a lighter copy: the yard's own is shared with Grass Routes)
    const g = new THREE.Mesh(geo, land); g.position.set(TW.w / 2, -0.3, TW.h / 2); g.receiveShadow = true; g.userData.live = true; P.add(g);
  }
  // the streets, with a center line and a pale edge
  for (const r of TW_ROADS) {
    flat(r.w + 36, r.h + 36, 0xc9c5bb, r.x + r.w / 2, r.z + r.h / 2, 0.08);          // the sidewalk shows as a border
    flat(r.w, r.h, 0x4a4d52, r.x + r.w / 2, r.z + r.h / 2, 0.2);
  }
  for (const r of TW_ROADS) {
    const along = r.w > r.h, len = along ? r.w : r.h;
    for (let d = 40; d < len - 40; d += 70) {
      const x = along ? r.x + d : r.x + r.w / 2, z = along ? r.z + r.h / 2 : r.z + d;
      if (TW_ROADS.some(o => o !== r && x > o.x - 10 && x < o.x + o.w + 10 && z > o.z - 10 && z < o.z + o.h + 10)) continue;   // no lines across a crossing
      flat(along ? 34 : 3.5, along ? 3.5 : 34, 0xf2d05c, x, z, 0.32);
    }
  }

  // Everything tall (houses, trees, the silo) is kept as its own piece, so it can turn see-through
  // when it stands between the camera and you. The small things are all glued together further down.
  const tall = [], signs = [];
  const own = (build) => {
    const n = P.children.length; build();
    const added = P.children.slice(n), g = new THREE.Group();
    P.add(g); for (const o of added) g.add(o);
    tall.push(g); return g;
  };
  // a house you cannot drive through; face = 's' (door to the south) or 'n'
  const house = (x, z, w, h, look, face = 's') => {
    own(() => {
      if (face === 's') return buildHouse({ x, y: z, w, h }, { ...look, parent: P });
      const holder = new THREE.Group(); holder.position.set(x + w / 2, 0, z + h / 2); holder.rotation.y = Math.PI; P.add(holder);
      buildHouse({ x: -w / 2, y: -h / 2, w, h }, { ...look, parent: holder });
    });
    block(x - 4, z - 4, w + 8, h + 8);
  };
  const tree = (x, z, r, autumn) => { const keep = AUTUMN; AUTUMN = autumn ? 1 : 0; buildTree(x, z, r, rnd, false, P); AUTUMN = keep; round(x, z, 9); };
  const board = (lines, x, y, z, w, h, bg = '#f6eed6', fg = '#2a2a33', rotY = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: twSignTex(lines, bg, fg), roughness: 0.8, side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.rotation.y = rotY; m.userData.live = true; P.add(m); signs.push(m); return m;
  };

  // ---- Maple Lane: the lawns (Grass Routes) and the yard full of leaves (Leaf Me Alone) ----
  house(1000, 330, 220, 150, { wall: '#f3e6c9', roof: '#c4603a', garage: 100, door: 185, chimney: [158, 34] });
  house(1270, 340, 200, 140, { wall: '#dfe9d4', roof: '#4f6b8a', garage: 110, door: 40, chimney: [60, 30] });
  flat(62, 70, 0xbdb9ae, 1130, 500, 0.25); flat(62, 60, 0xbdb9ae, 1405, 502, 0.25);     // driveways
  {
    // a mown lawn with stripes in front of the first house, and the mower waiting on it
    const c = canvas2d(64, 64), g = c.getContext('2d');
    g.fillStyle = '#6fae48'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#5c9a3f'; g.fillRect(0, 0, 32, 64);
    const t = texFrom(c, [3, 1]);
    flat(190, 110, addClouds(new THREE.MeshStandardMaterial({ map: t, roughness: 1, envMapIntensity: ENV })), 900, 470, 0.15);
    const mw = buildMower(false, 'walk', P, null, mowerById('walk30'));
    styleMower(mowerById('walk30'), mw); mw.userData.worker.visible = false; placeModel(mw, 900, 470, 0); mw.position.y = 0;
  }
  house(1590, 320, 230, 150, { wall: '#f6f0e4', roof: '#6d4c3d', garage: 120, door: 195, chimney: [40, 30] });
  flat(66, 66, 0xbdb9ae, 1743, 502, 0.25);
  for (const [x, z, r] of [[1540, 470, 30], [1900, 380, 34], [1870, 250, 26], [1500, 250, 28]]) tree(x, z, r, true);
  for (const [x, z, r] of [[820, 400, 28], [930, 300, 24], [1235, 300, 22], [640, 420, 26], [700, 250, 30]]) if (r) tree(x, z, r, false);
  {
    // leaves lying about the autumn yard
    const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
    const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ map: lfTex(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8 }), 160);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
    for (let i = 0; i < 160; i++) {
      const x = 1490 + rnd() * 440, z = 480 - Math.pow(rnd(), 1.5) * 260, s = 9 + rnd() * 6;
      e.set(0, rnd() * 6.28, 0); q.setFromEuler(e);
      m4.compose(v.set(x, 1 + rnd(), z), q, sc.set(s, 1, s)); m.setMatrixAt(i, m4);
      m.setColorAt(i, col.setHex(rnd.pick(LEAF_COLS)).multiplyScalar(0.85 + rnd() * 0.3));
    }
    m.receiveShadow = true; P.add(m);
  }

  // ---- the frozen pond (Snow Way Out, when winter comes) ----
  {
    const pond = new THREE.Mesh(new THREE.CircleGeometry(120, 40), mat(0xcfe3ee, { roughness: 0.15, metalness: 0.1 }));
    pond.rotation.x = -Math.PI / 2; pond.position.set(300, 0.15, 330); pond.receiveShadow = true; P.add(pond);
    const snow = new THREE.Mesh(new THREE.CircleGeometry(210, 40), mat(0xf2f5f7, { roughness: 1 }));
    snow.rotation.x = -Math.PI / 2; snow.position.set(300, 0.05, 330); snow.receiveShadow = true; P.add(snow);
    for (const [x, z, r] of [[140, 200, 30], [460, 180, 26], [120, 420, 24], [330, 130, 34]]) { buildPine(x, z, r, P, false, false); round(x, z, 10); }
    TW.blocks.push({ x: 215, y: 245, w: 170, h: 170 });
  }

  // ---- Main Street, north side: the tool shop and the shop windows (Pane Relief) ----
  house(1020, 1040, 220, 150, { wall: '#c9b458', roof: '#4a4f57', door: 110 });
  board([txt`TOOLS`], 1130, 112, 1192.5, 150, 34, '#2a2a33', '#f6eed6');
  house(1330, 1050, 180, 140, { wall: '#f1ece0', roof: '#7a5b3a', door: 90, old: true });
  house(1530, 1030, 220, 160, { wall: '#a5553f', roof: '#3e4a57', door: 110, storeys: 2 });
  house(1770, 1050, 190, 140, { wall: '#cfe0ee', roof: '#8a3b32', door: 95 });
  board([txt`CORNER SHOP`], 1640, 112, 1192.5, 170, 30, '#f6eed6', '#7f2f14');
  for (const [x, z, r] of [[1280, 1130, 20], [1990, 1120, 22], [1180, 900, 30], [1500, 880, 34], [1800, 900, 28], [1650, 760, 30], [1340, 740, 26], [1000, 800, 24]]) tree(x, z, r, false);
  {
    const car = (x, z, color, kind = 'sedan') => { buildCar({ kind, x, y: z, w: 62, h: kind === 'pickup' ? 136 : 146, color }, P); block(x, z, 62, 146); };
    car(1265, 1052, 0x8c2f2a); car(2190, 760, 0x1f3f6e); car(480, 1390, 0xc9a227);
  }

  // ---- Main Street, south side: the bakery (Dough Nut), with a doughnut on the roof ----
  house(1890, 1400, 240, 150, { wall: '#ecd3ae', roof: '#8a4b3a', door: 120, chimney: [200, 110] }, 'n');
  board([txt`BAKERY`], 2010, 112, 1397.5, 150, 34, '#a8457a', '#fff6e8', Math.PI);
  {
    const d = new THREE.Group(); d.position.set(2010, 196, 1475); d.rotation.y = Math.PI; P.add(d); signs.push(d);
    const ring = addMesh(new THREE.TorusGeometry(30, 14, 14, 30), mat(0xd9a05b, { roughness: 0.7 }), 0, 0, 0, d);
    const ice = addMesh(new THREE.TorusGeometry(30, 14.6, 14, 30, Math.PI * 2), mat(0xf07aa8, { roughness: 0.4 }), 0, 0, 2.6, d); ice.scale.set(1, 1, 0.82);
    ring.castShadow = ice.castShadow = true;
    barC([0, -44, 0], [0, -80, 0], 3, mat(0x8a8f96, { metalness: 0.6, roughness: 0.4 }), d, true);
  }
  for (const [x, z, r] of [[2200, 1480, 26], [1780, 1500, 24], [1700, 1700, 30], [2000, 1750, 34], [2300, 1800, 28], [1750, 2000, 26]]) if (x < 1600) tree(x, z, r, false);           // (Orchard Road has its houses there)

  // ---- First Avenue: the garden plots (Weed It and Reap) ----
  {
    const soil = mat(0x5b3d22, { roughness: 1 }), wood = mat(0x9a7446), leafM = mat(0x3f8a2f), flower = [0xe2574c, 0xf2c230, 0xf4f1ea, 0xb06ad8];
    for (let i = 0; i < 6; i++) {
      const x = 470 + (i % 3) * 110, z = 1640 + Math.floor(i / 3) * 150;
      addMesh(new RoundedBoxGeometry(84, 8, 120, 2, 2), wood, x, 4, z, P);
      addMesh(new THREE.BoxGeometry(76, 8, 112), soil, x, 5, z, P);
      for (let k = 0; k < 8; k++) {
        const px = x - 24 + (k % 3) * 24, pz = z - 42 + Math.floor(k / 3) * 34;
        addMesh(new THREE.SphereGeometry(7, 8, 6), leafM, px, 12, pz, P);
        if ((i + k) % 2) addMesh(new THREE.SphereGeometry(3.4, 8, 6), mat(flower[(i + k) % 4]), px + 2, 19, pz, P);
      }
      block(x - 42, z - 60, 84, 120);
    }
    house(400, 1900, 100, 80, { wall: '#6f8a5c', roof: '#7b6a52', door: 50 });
    flat(420, 500, 0x7fa85a, 590, 1760, 0.1);
    for (const [x, z, r] of [[380, 1560, 24], [800, 1980, 26], [330, 1800, 20]]) tree(x, z, r, false);
  }

  // ---- a small cove at the end of Beach Road (Tide and Seek), well away from the houses ----
  {
    const { x: cx, z: cz, sea, sand } = COVE;
    const disc = (r, m, y, layer) => {
      const g = new THREE.CircleGeometry(r, 64); g.rotateX(-Math.PI / 2);
      Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -layer, polygonOffsetUnits: -4 * layer });
      const d = new THREE.Mesh(g, m); d.position.set(cx, y, cz); d.receiveShadow = true; P.add(d); return d;
    };
    disc(sand, mat(0xe6d3a1, { roughness: 1 }), 0.1, 1);
    disc(sea, waterMat(0x3d8fb3), 0.45, 2);
    const ring = new THREE.RingGeometry(sea - 6, sea + 14, 64); ring.rotateX(-Math.PI / 2);
    const foam = TW.foam = new THREE.Mesh(ring, mat(0xf4f1e6, { roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -12 }));
    foam.position.set(cx, 0.8, cz); foam.userData.live = true; P.add(foam);                     // foam at the water's edge (it washes in and out)
    flat(150, 110, 0x5a5d62, 1500, 2620, 0.22);                                      // the parking place
    const cols = [0xd8403a, 0xf2c230, 0x2f8fb3, 0xf4f1ea];
    [[851, 2605], [1180, 2590], [720, 2672]].forEach(([x, z], i) => {
      barC([x, 0, z], [x + 4, 62, z], 1.6, mat(0xe9e5da), P, true);
      const top = addMesh(new THREE.ConeGeometry(42, 20, 10), mat(cols[i % 4], { roughness: 0.7 }), x + 4, 66, z, P); top.rotation.z = 0.08;
      addMesh(new THREE.BoxGeometry(26, 1, 52), mat(cols[(i + 2) % 4]), x + 26, 0.8, z + 10, P, false);
      round(x, z, 6);
    });
    // the lifeguard's chair
    for (const sx of [-16, 16]) for (const sz of [-16, 16]) barC([1300 + sx * 1.3, 0, 2628 + sz * 1.3], [1300 + sx, 70, 2628 + sz], 2, mat(0xf4f1ea), P, true);
    addMesh(new RoundedBoxGeometry(40, 4, 40, 1, 1), mat(0xf4f1ea), 1300, 70, 2628, P);
    addMesh(new RoundedBoxGeometry(40, 30, 4, 1, 1), mat(0xd8403a), 1300, 86, 2610, P);
    block(1276, 2604, 48, 48);
    round(cx, cz, sea);                                                              // no driving into the sea
  }

  // ---- the farm at the east end of Main Street (Bale Out) ----
  {
    const field = canvas2d(64, 64), g = field.getContext('2d');
    g.fillStyle = '#d9c36a'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#c9b257'; for (let x = 0; x < 64; x += 16) g.fillRect(x, 0, 7, 64);
    flat(900, 620, addClouds(new THREE.MeshStandardMaterial({ map: texFrom(field, [14, 1]), roughness: 1, envMapIntensity: ENV })), 3050, 830, 0.12);
    house(2800, 950, 260, 190, { wall: '#9b2d25', roof: '#3f4247', garages: [[85, 90]], door: 215, wallH: 140 });
    own(() => {
      addMesh(new THREE.CylinderGeometry(44, 44, 250, 24), mat(0xc9ccd0, { roughness: 0.35, metalness: 0.6 }), 3120, 125, 1010, P).castShadow = true;
      addMesh(new THREE.SphereGeometry(44, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x9aa1a8, { roughness: 0.35, metalness: 0.6 }), 3120, 250, 1010, P);
    });
    round(3120, 1010, 46);
    const hay = mat(0xd8b54a, { roughness: 1 });
    for (const [x, z, a] of [[2760, 760, 0.3], [2900, 640, 1.2], [3060, 780, 0.1], [3220, 620, 0.8], [3340, 840, 1.5], [3180, 900, 0.4], [2700, 580, 1], [3400, 560, 0.2]]) {
      const b = addMesh(new THREE.CylinderGeometry(24, 24, 44, 18), hay, x, 24, z, P); b.rotation.z = Math.PI / 2; b.rotation.y = a; round(x, z, 26);
    }
    // a rail fence along the road
    const rail = mat(0xe9e5da);
    for (let x = 2620; x <= 3480; x += 86) { addMesh(new RoundedBoxGeometry(6, 34, 6, 1, 1), rail, x, 17, 1195, P); if (x < 3480 && !(x > 2880 && x < 3060)) for (const y of [14, 28]) addMesh(new THREE.BoxGeometry(86, 4, 2.4), rail, x + 43, y, 1195, P); }
    for (const [x, z, r] of [[2640, 1100, 30], [3420, 1080, 34], [2600, 500, 30]]) tree(x, z, r, false);
  }
  // trees round the edges of town, so it does not end in an empty field
  for (let k = 0; k < 26; k++) {
    const a = k / 26 * Math.PI * 2, x = TW.w / 2 + Math.cos(a) * (TW.w / 2 + 160 + rnd() * 200), z = Math.min(2150, 1100 + Math.sin(a) * (1300 + rnd() * 200));
    if (z > 2150 || (x > 1600 && z > 1300) || TW_ROADS.some(r => x > r.x - 60 && x < r.x + r.w + 60 && z > r.z - 60 && z < r.z + r.h + 60)) continue;
    buildTree(x, z, 30 + rnd() * 16, rnd, false, P);
  }

  if (!W3_ONLY) buildLots(P, own, flat, block, round);
  twDress(P, flat, round, signs);
  twPark(P, flat, round, tree);

  // (the corner-shadow effect on big screens drew a black box behind every floating sign: keep the signs out of it)
  if (!gtao.noSprites) {
    const hide = gtao.overrideVisibility.bind(gtao);
    gtao.overrideVisibility = () => { hide(); scene.traverse(o => { if (o.isSprite) o.visible = false; }); };
    gtao.noSprites = true;
  }

  // ---- every job: a ring painted on the road where you stop, and its name floating above ----
  for (const s of TW_SITES) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(s.lot ? 40 : 58, s.lot ? 47 : 68, 40), new THREE.MeshBasicMaterial({ color: s.locked ? 0xd8dde2 : 0xffe066, transparent: true, opacity: 0.85, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -20, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(s.x, 1.6, s.z); ring.userData.live = true; P.add(ring);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: twSignTex([s.name, s.locked ? txt`when winter comes` : s.go], '#f6eed6', s.col), toneMapped: false, depthWrite: false }));
    sp.scale.set(s.lot ? 150 : 210, s.lot ? 48 : 66, 1); sp.position.set(s.x, 215, s.z + (s.lot ? (s.lot.n ? -90 : 90) : s.z < 700 ? -150 : s.id === 'dough' || s.id === 'tide' ? 130 : s.id === 'weed' ? 0 : -130));
    if (s.id === 'weed') sp.position.x -= 200;
    sp.userData.live = true; P.add(sp); s.sprite = sp; s.ring = ring;
  }

  twTall(P, tall, signs);
  twGlue(P);
  twLifeBuild(P);
  // Dad's pickup: the one you drive
  const tg = TW.truckG = new THREE.Group(), inner = new THREE.Group();
  const truck = twPickup(inner, 0x2f5a3c); TW.wheels = truck.userData.wheels; TW.tail = truck.userData.tail;
  twGlue(truck); twNoShadow(truck);
  inner.rotation.y = Math.PI / 2; tg.add(inner); tg.add(twBlob(186, 92)); tg.userData.live = true; scene.add(tg);
  TW.trailer = twTrailer(); twGlue(TW.trailer); twNoShadow(TW.trailer);
  const tb = twBlob(120, 82); tb.position.x = -72; TW.trailer.add(tb); scene.add(TW.trailer);
  if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('700 40px "Barlow Semi Condensed"'), document.fonts.load('30px "Gochi Hand"')]).then(() => TW.redraw.forEach(f => f())).catch(() => {});
}

// ---- the duck pond park, between First Avenue and Beach Road ----
function twPark(P, flat, round, tree) {
  const cx = 1200, cz = 1770, rx = 118, rz = 150;
  const disc = (sx, sz, m, y, layer) => {
    const g = new THREE.CircleGeometry(1, 40); g.rotateX(-Math.PI / 2);
    Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -layer, polygonOffsetUnits: -4 * layer });
    const d = new THREE.Mesh(g, m); d.scale.set(sx, 1, sz); d.position.set(cx, y, cz); d.receiveShadow = true; P.add(d);
  };
  disc(rx + 44, rz + 44, mat(0xd9c9a0, { roughness: 1 }), 0.3, 1);       // the path round it
  disc(rx + 14, rz + 14, mat(0x8f8a7c, { roughness: 1 }), 0.7, 2);
  disc(rx, rz, waterMat(0x3f7f86), 1.1, 3);
  const rnd = seeded(31), stone = mat(0xb4ada0, { roughness: 0.9 }), green = mat(0x4f8f34, { roughness: 1 }), reed = mat(0x6e8a2e), blooms = [0xe2574c, 0xf2c230, 0xf4f1ea, 0xb06ad8].map(c => mat(c));
  for (let i = 0; i < 30; i++) { const a = i / 30 * 6.283; addMesh(new THREE.IcosahedronGeometry(6 + rnd() * 6, 0), stone, cx + Math.cos(a) * (rx + 8), 2, cz + Math.sin(a) * (rz + 8), P); }
  for (const a of [0.5, 2.4, 4.1]) for (let i = 0; i < 9; i++) addMesh(new THREE.CylinderGeometry(0.5, 0.9, 20 + rnd() * 14, 5), reed, cx + Math.cos(a) * (rx - 12) + rnd() * 26 - 13, 12, cz + Math.sin(a) * (rz - 12) + rnd() * 26 - 13, P);
  for (const [fx, fz] of [[1080, 1500], [1330, 1500], [1090, 2080], [1340, 2060]]) for (let i = 0; i < 16; i++) {
    const x = fx + rnd() * 70 - 35, z = fz + rnd() * 34 - 17;
    addMesh(new THREE.IcosahedronGeometry(6, 1), green, x, 4, z, P); addMesh(new THREE.IcosahedronGeometry(3, 0), blooms[i % 4], x + 1, 10, z + 1, P);
  }
  const wood = mat(0x9a7446), iron = mat(0x2f3a36, { roughness: 0.5, metalness: 0.6 });
  for (const [x, z, turn] of [[1200, 1568, 0], [1200, 1972, Math.PI], [1036, 1770, Math.PI / 2], [1364, 1770, -Math.PI / 2]]) {
    const b = new THREE.Group(); b.position.set(x, 0, z); b.rotation.y = turn; P.add(b);
    addMesh(new RoundedBoxGeometry(46, 4, 14, 1, 1), wood, 0, 16, 0, b); addMesh(new RoundedBoxGeometry(46, 14, 3, 1, 1), wood, 0, 27, -7, b);
    for (const dx of [-19, 19]) addMesh(new THREE.BoxGeometry(3, 16, 12), iron, dx, 8, 0, b);
    round(x, z, 16);
  }
  for (const [x, z, r] of [[1060, 1440, 26], [1340, 1420, 22], [1030, 1940, 24], [1350, 1930, 28], [1080, 2150, 30], [1310, 2150, 24]]) tree(x, z, r, false);
  for (const dz of [-95, -32, 32, 95]) round(cx, cz + dz, dz * dz > 4000 ? 82 : 112);       // the truck stays out of the water
  // five ducks
  const white = mat(0xf6f3ea, { roughness: 0.8 }), brown = mat(0x7a5a3a, { roughness: 0.8 }), bill = mat(0xf09a1a);
  TW.ducks = Array.from({ length: 5 }, (_, i) => {
    const g = new THREE.Group(), body = i % 2 ? brown : white;
    addMesh(new THREE.SphereGeometry(7, 10, 8), body, 0, 4, 0, g).scale.set(1.4, 0.8, 1);
    addMesh(new THREE.SphereGeometry(4, 10, 8), i % 2 ? mat(0x2f6f4a) : white, 8, 11, 0, g);
    addMesh(new THREE.ConeGeometry(1.8, 5, 6), bill, 13.5, 10.5, 0, g).rotation.z = -Math.PI / 2;
    addMesh(new THREE.ConeGeometry(3, 7, 6), body, -10, 7, 0, g).rotation.z = Math.PI / 2.6;
    twGlue(g); twNoShadow(g); g.userData.live = true; P.add(g);
    return { g, a: i * 1.3, r: 0.3 + (i % 3) * 0.22, way: i % 4 === 3 ? -1 : 1 };
  });
  TW.pond = { cx, cz, rx, rz };
}

// ---- life in the town: neighbors out for a walk and birds going over (looks only, nothing to bump into) ----
const TW_WALKS = [           // a stretch of pavement each: from, to
  [460, 1224, 790, 1224], [1010, 1376, 1400, 1376], [1600, 1224, 1990, 1224], [2200, 1376, 2700, 1376],
  [1010, 524, 1400, 524], [1900, 2040, 2650, 2040], [3000, 2240, 3700, 2240], [1424, 1420, 1424, 1660]
];
function twPerson(shirt, legs, hair, small) {
  const g = new THREE.Group(), body = new THREE.Group(), skin = mat(0xe0a982, { roughness: 0.8 }), sh = mat(shirt, { roughness: 0.85 }), lg = mat(legs, { roughness: 0.9 });
  const limb = (w, h, m, x, y) => { const p = new THREE.Group(); p.position.set(x, y, 0); addMesh(new THREE.CylinderGeometry(w, w * 0.85, h, 7), m, 0, -h / 2, 0, p); g.add(p); return p; };
  addMesh(new RoundedBoxGeometry(13, 19, 9, 1, 3), sh, 0, 30, 0, body);
  addMesh(new THREE.SphereGeometry(6.2, 12, 9), skin, 0, 46.5, 0, body);
  addMesh(new THREE.SphereGeometry(6.6, 12, 9, 0, Math.PI * 2, 0, Math.PI * 0.55), mat(hair, { roughness: 0.9 }), 0, 47.3, -0.6, body).rotation.x = -0.25;
  for (const x of [-2.2, 2.2]) addMesh(new THREE.SphereGeometry(0.7, 6, 4), mat(0x1d1a18), x, 47, 5.9, body);
  g.add(body);
  const parts = { legs: [limb(2.8, 21, lg, -3.4, 21), limb(2.8, 21, lg, 3.4, 21)], arms: [limb(2, 17, sh, -8.4, 38), limb(2, 17, sh, 8.4, 38)] };
  twGlue(body);
  twNoShadow(g); g.add(twBlob(24, 24));
  g.scale.setScalar(small ? 0.78 : 1); g.userData.live = true;
  return { g, ...parts };
}
function twLifeBuild(P) {
  const looks = [[0xd9544d, 0x2f3f5c, 0x4a2f1e], [0x3f7fb5, 0x5a4a3a, 0x1f1a17], [0xf2c230, 0x3a3a40, 0x8a5a2a], [0x5d9a52, 0x2b3550, 0xd8c08a],
                 [0x8a5fb0, 0x333333, 0x2b1b12], [0xf4f1ea, 0x4a6a8a, 0x9a3b1e], [0xe8833a, 0x3c4a32, 0x1f1a17], [0x49b0a8, 0x5a3a4a, 0x6b4a2a]];
  TW.walkers = TW_WALKS.map(([ax, az, bx, bz], i) => {
    const w = twPerson(...looks[i % looks.length], i % 3 === 1);
    const len = Math.hypot(bx - ax, bz - az);
    Object.assign(w, { ax, az, dx: (bx - ax) / len, dz: (bz - az) / len, len, at: (i * 137) % len, way: i % 2 ? -1 : 1, step: i, speed: 24 + (i * 5) % 11, side: 0, face: 0 });
    P.add(w.g); return w;
  });
  TW.birds = Array.from({ length: 7 }, (_, i) => {
    const b = buildBird(BIRD_LOOKS[i % BIRD_LOOKS.length]); b.g.scale.setScalar(2.1); for (const wg of b.wings) wg.userData.live = true;
    twGlue(b.g); twNoShadow(b.g); b.g.userData.live = true; P.add(b.g);   // (buildBird gives it to the yard's flock; it moves to ours)
    return Object.assign(b, { a: i * 0.9, r: 260 + (i % 3) * 55, y: 230 + (i % 4) * 16, cx: i < 4 ? 1500 : 3000, cz: i < 4 ? 1000 : 1900, flap: i * 2 });
  });
  // smoke from a few chimneys on Maple Lane (one drawing order for all the puffs)
  TW.chimneys = [[1158, 364], [1330, 370], [1630, 350]];
  TW.smoke = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(6, 1), new THREE.MeshLambertMaterial({ color: 0xe9e7e2, transparent: true, opacity: 0.38, depthWrite: false }), TW.chimneys.length * 6);
  TW.smoke.userData.live = true; TW.smoke.frustumCulled = false; P.add(TW.smoke);
  twLife(0);
}
const twPuff = new THREE.Matrix4(), twPuffAt = new THREE.Vector3(), twPuffSize = new THREE.Vector3(), twNoTurn = new THREE.Quaternion();
function twLife(dt) {
  if (!TW.walkers) return;
  const t = TW.truck || { x: -9999, z: -9999 };
  for (const w of TW.walkers) {
    let x = w.ax + w.dx * w.at, z = w.az + w.dz * w.at;
    const near = Math.hypot(t.x - x, t.z - z), hello = near < 450 && performance.now() - (TW.honked || -1e9) < 2500, stop = near < 130 || hello;
    if (!stop) { w.at += w.way * w.speed * dt; if (w.at > w.len || w.at < 0) { w.way *= -1; w.at = clamp(w.at, 0, w.len); } w.step += dt * w.speed / 7; }
    // the truck came close: stop and wave; closer still: hop out of its way
    const want = near < 75 ? ((t.x - x) * -w.dz + (t.z - z) * w.dx > 0 ? -46 : 46) : 0;
    w.side += (want - w.side) * (1 - Math.exp(-dt * 7));
    x += -w.dz * w.side; z += w.dx * w.side;
    const face = stop ? Math.atan2(t.x - x, t.z - z) : Math.atan2(w.dx * w.way, w.dz * w.way);
    w.face += Math.atan2(Math.sin(face - w.face), Math.cos(face - w.face)) * (dt ? 1 - Math.exp(-dt * 8) : 1);
    const sw = stop ? 0 : Math.sin(w.step) * 0.55;
    w.g.position.set(x, stop ? 0 : Math.abs(Math.cos(w.step)) * 1.2, z); w.g.rotation.y = w.face;
    w.legs[0].rotation.x = sw; w.legs[1].rotation.x = -sw; w.arms[0].rotation.x = -sw * 0.8;
    const wave = stop && (near > 75 || hello);
    w.arms[1].rotation.x = wave ? 0 : sw * 0.8; w.arms[1].rotation.z = wave ? 2.6 + Math.sin(performance.now() / 130) * 0.35 : 0;
  }
  const clock = performance.now() / 1000;
  TW.chimneys.forEach(([x, z], c) => {
    for (let i = 0; i < 6; i++) {
      const k = (clock * 0.16 + i / 6 + c * 0.37) % 1, s = (0.4 + k * 1.5) * Math.min(1, (1 - k) * 3);
      twPuffAt.set(x + k * k * 60 + Math.sin(clock + i * 2) * 4 * k, 166 + k * 95, z + k * 14);
      TW.smoke.setMatrixAt(c * 6 + i, twPuff.compose(twPuffAt, twNoTurn, twPuffSize.set(s, s, s)));
    }
  });
  TW.smoke.instanceMatrix.needsUpdate = true;
  for (const d of TW.ducks || []) {
    d.a += dt * 0.22 * d.way;
    const P2 = TW.pond, x = P2.cx + Math.cos(d.a) * P2.rx * d.r * 1.3, z = P2.cz + Math.sin(d.a) * P2.rz * d.r * 1.3;
    d.g.position.set(x, 1.4 + Math.sin(clock * 3 + d.a * 9) * 0.5, z);
    d.g.rotation.y = Math.atan2(-Math.cos(d.a) * P2.rz * d.way, -Math.sin(d.a) * P2.rx * d.way);
  }
  if (TW.foam) { const f = 1 + Math.sin(performance.now() / 1100) * 0.012; TW.foam.scale.set(f, 1, f); }
  // somewhere a bird sings, now and then
  TW.chirp = (TW.chirp || 4) - dt;
  if (TW.chirp <= 0 && !document.hidden) { TW.chirp = 5 + Math.random() * 9; if (SFX.amb.birds) SFX.chirp(0.018, Math.random() * 1.6 - 0.8); }
  for (const b of TW.birds) {
    b.a += dt * 62 / b.r; b.flap += dt;
    b.g.position.set(b.cx + Math.cos(b.a) * b.r * 1.5, b.y + Math.sin(b.a * 3) * 9, b.cz + Math.sin(b.a) * b.r);
    b.g.rotation.y = Math.atan2(-Math.cos(b.a), -Math.sin(b.a) * 1.5);
    const glide = Math.sin(b.flap * 0.9) > 0.35;
    for (const wg of b.wings) wg.rotation.x = wg.userData.side * (glide ? 0.12 : Math.sin(b.flap * 15) * 0.8);
  }
}

// ---- dressing the streets: lines, crossings, lamps, shop awnings and planters, driveways and gardens ----
// (all of it is still, so it gets glued into a few pieces with the rest of the town; drawn with code)
function twStripes(a, b) {
  const c = canvas2d(64, 16), g = c.getContext('2d');
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect(i * 8, 0, 8, 16); }
  return new THREE.MeshStandardMaterial({ map: texFrom(c, [1, 1]), roughness: 0.85, side: THREE.DoubleSide, envMapIntensity: ENV });
}
function twDress(P, flat, round, signs) {
  const paint = mat(0xe9e6da, { roughness: 0.8 });
  const crosses = (x, z, self) => TW_ROADS.some(o => o !== self && x > o.x - 14 && x < o.x + o.w + 14 && z > o.z - 14 && z < o.z + o.h + 14);
  // a white line down each side of every street, and zebra crossings where streets meet
  for (const r of TW_ROADS) {
    const along = r.w > r.h, len = along ? r.w : r.h;
    for (const side of [7, (along ? r.h : r.w) - 7]) {
      let from = null;
      for (let d = 0; d <= len; d += 10) {
        const x = along ? r.x + d : r.x + side, z = along ? r.z + side : r.z + d;
        const open = d < len && !crosses(x, z, r);
        if (open && from === null) from = d;
        if (!open && from !== null) {
          const n = d - from, m = from + n / 2;
          if (n > 30) flat(along ? n : 3, along ? 3 : n, paint, along ? r.x + m : r.x + side, along ? r.z + side : r.z + m, 0.3);
          from = null;
        }
      }
    }
    for (const o of TW_ROADS) {
      if (o === r || (o.w > o.h) === along) continue;
      const lo = along ? o.x : o.y === undefined ? o.z : o.y, wide = along ? o.w : o.h;
      const touches = along ? (o.z < r.z + r.h && o.z + o.h > r.z) : (o.x < r.x + r.w && o.x + o.w > r.x);
      if (!touches) continue;
      for (const d of [lo - 34, lo + wide + 34]) {
        if (d < (along ? r.x : r.z) + 20 || d > (along ? r.x + r.w : r.z + r.h) - 20) continue;
        for (let k = 16; k < (along ? r.h : r.w) - 12; k += 18) flat(along ? 30 : 9, along ? 9 : 30, paint, along ? d : r.x + k, along ? r.z + k : d, 0.31);
      }
    }
  }
  // street lamps along the pavements
  const iron = mat(0x2f3a36, { roughness: 0.5, metalness: 0.6 });
  const glow = new THREE.MeshStandardMaterial({ color: 0xfff1c4, emissive: 0x8a7440, roughness: 0.3 });
  for (const r of TW_ROADS) {
    const along = r.w > r.h, len = along ? r.w : r.h;
    for (let d = 150, k = 0; d < len - 80; d += 340, k++) {
      const far = k % 2, side = far ? (along ? r.h : r.w) + 20 : -20;
      const x = along ? r.x + d : r.x + side, z = along ? r.z + side : r.z + d;
      if (crosses(x, z, r) || TW_SITES.some(s => Math.hypot(s.x - x, s.z - z) < 110)) continue;
      const tx = along ? 0 : far ? -1 : 1, tz = along ? (far ? -1 : 1) : 0;         // the arm reaches over the street
      addMesh(new THREE.CylinderGeometry(2.2, 3, 96, 8), iron, x, 48, z, P);
      barC([x, 94, z], [x + tx * 18, 100, z + tz * 18], 1.6, iron, P, true);
      addMesh(new THREE.CylinderGeometry(4, 7, 9, 8), iron, x + tx * 18, 98, z + tz * 18, P);
      addMesh(new THREE.SphereGeometry(4.4, 10, 8), glow, x + tx * 18, 93, z + tz * 18, P);
      round(x, z, 3);
    }
  }
  // Main Street: striped awnings over the shop windows, and planters by the doors
  const soil = mat(0x6b4a2c), green = mat(0x4f8f34, { roughness: 1 }), blooms = [0xe2574c, 0xf2c230, 0xf4f1ea, 0xb06ad8].map(c => mat(c));
  const awning = (x, z, w, out, a, b) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 2.5, 34), twStripes(a, b));
    m.position.set(x, 60, z + out * 15); m.rotation.x = out * 0.38; m.castShadow = true; P.add(m); signs.push(m);
    const hem = new THREE.Mesh(new THREE.BoxGeometry(w, 7, 1.5), twStripes(a, b)); hem.position.set(x, 50, z + out * 31); P.add(hem); signs.push(hem);
  };
  const planter = (x, z, n = 4) => {
    addMesh(new RoundedBoxGeometry(14 * n, 11, 15, 2, 2), soil, x, 5.5, z, P);
    for (let i = 0; i < n; i++) {
      const px = x - 7 * (n - 1) + 14 * i;
      addMesh(new THREE.IcosahedronGeometry(7.5, 1), green, px, 13, z, P);
      addMesh(new THREE.IcosahedronGeometry(3, 0), blooms[(i + Math.round(x / 50)) % 4], px + 2, 19, z + 2, P);
    }
  };
  awning(1130, 1190, 130, 1, '#2f6f9f', '#f6eed6'); awning(1420, 1190, 110, 1, '#4f7a3a', '#f6eed6');
  awning(1640, 1190, 150, 1, '#b3362e', '#f6eed6'); awning(1865, 1190, 110, 1, '#d9a400', '#f6eed6');
  awning(2010, 1400, 160, -1, '#a8457a', '#fff6e8');
  for (const x of [1045, 1340, 1545, 1735, 1945]) planter(x, 1208);
  for (const x of [1925, 2095]) planter(x, 1386, 3);
  // a bench and a fire hydrant or two
  const wood = mat(0x9a7446), red = mat(0xc4372b, { roughness: 0.45 });
  for (const [x, z, a] of [[1240, 1214, 0], [1840, 1214, 0], [700, 686, 0], [1980, 686, 0]]) {
    addMesh(new RoundedBoxGeometry(46, 4, 14, 1, 1), wood, x, 16, z, P); addMesh(new RoundedBoxGeometry(46, 14, 3, 1, 1), wood, x, 27, z - 7, P);
    for (const dx of [-19, 19]) addMesh(new THREE.BoxGeometry(3, 16, 12), iron, x + dx, 8, z, P);
    round(x, z, 14);
  }
  for (const [x, z] of [[985, 1214], [2185, 1214], [815, 900], [1590, 1680]]) {
    addMesh(new THREE.CylinderGeometry(7, 8, 20, 10), red, x, 10, z, P); addMesh(new THREE.SphereGeometry(7, 10, 8), red, x, 20, z, P);
    addMesh(new THREE.CylinderGeometry(3, 3, 20, 8), red, x, 13, z, P).rotation.z = Math.PI / 2;
    round(x, z, 7);
  }
}
// one customer's front garden: a driveway to the garage, bushes and flowers under the windows

// ---------------------------------------------------------------------
//  DRIVING ROUND THE TOWN
// ---------------------------------------------------------------------
// a heavy pickup: it gathers speed, rolls on when you lift off, and needs room to stop
const TRUCK = { speed: 330, reverse: 80, pull: 185, brake: 330, coast: 55, lock: 0.74, wheelbase: 92, axle: 42, grass: 0.6, r: 27, half: 40 };     // r: the two circles (front, back) that stand for the truck
const truckSpotHits = (x, z, r) => x < 40 || x > TW.w - 40 || z < 40 || z > TW.h - 60
  || TW.blocks.some(b => circleHitsRect(x, z, r, b)) || TW.rounds.some(t => (x - t.x) ** 2 + (z - t.y) ** 2 < (t.r + r) ** 2);
function truckHits(x, z, rot) {
  const c = Math.cos(rot), s = Math.sin(rot);
  for (const k of [-1, 1]) {
    const px = x + c * TRUCK.half * k, pz = z + s * TRUCK.half * k;
    if (px < 60 || px > TW.w - 60 || pz < 60 || pz > TW.h - 60) return true;
    for (const b of TW.blocks) if (circleHitsRect(px, pz, TRUCK.r, b)) return true;
    for (const t of TW.rounds) if ((px - t.x) ** 2 + (pz - t.y) ** 2 < (t.r + TRUCK.r) ** 2) return true;
  }
  return false;
}
const onRoad = (x, z) => TW_ROADS.some(r => x > r.x - 20 && x < r.x + r.w + 20 && z > r.z - 20 && z < r.z + r.h + 20);

function enterTown(spot) {
  if (W3_ONLY) return leafMenu();
  buildTown();
  if (TW.mode === 'leaf') leafLeave();
  TW.mode = 'town';
  document.title = 'Odd Jobs Town';
  RUN = { paid: false, tall: false, payFactor: 1, town: true };
  if (TITLE.on) { TITLE.on = false; $('title').classList.add('hidden'); document.body.classList.remove('intitle'); }
  for (const id of ['hub', 'results', 'intro', 'pauseCard']) $(id).classList.add('hidden');
  document.body.classList.remove('inhub', 'inleaf', 'paused'); document.body.classList.add('intown');
  $('notes').innerHTML = ''; $('pullBtn').classList.add('hidden'); finder.visible = false; guide.visible = false;
  PAUSE.on = false;
  Object.assign(G, { inHub: false, finished: false, started: false, trimming: false, throttle: 0, stalled: null, shake: 0 });
  clearPets(); clearRun();
  if (grassMesh) grassMesh.visible = false; if (outerGrass) outerGrass.visible = false;
  TW.group.visible = true; TW.truckG.visible = true; TW.trailer.visible = true;
  const s = spot ? twSite(spot) : null;
  if (!TW.truck) TW.truck = { x: 860, z: 630, rot: 0, v: 0 };
  if (s) { TW.truck.x = s.x; TW.truck.z = s.z + (onRoad(s.x, s.z + 30) ? 30 : 0); TW.truck.v = 0; }
  G.mower = { x: TW.ox + TW.truck.x, y: TW.oz + TW.truck.z, rot: TW.truck.rot };
  if (!TW.fog) TW.fog = [scene.fog.near, scene.fog.far];
  skyLook('sun'); scene.fog.color.set(SKY_LOOK.sun.low);             // the town is always a sunny day
  scene.fog.near = 1500; scene.fog.far = 4600;
  camera.near = 20; camera.updateProjectionMatrix();       // nothing is ever that close here, and road paint stops flickering
  SFX.setProfile('tractor42');
  if (isPhone && ctrl.mode !== 'touch') setMode('touch');
  twSoundBtn();
  $('twFs').classList.toggle('hidden', !FS.can || FS.app || FS.on());
  TW.near = null; $('twGo').classList.remove('show');
  TW.skyAt = TW.skyAt || sky.position.clone(); sky.position.set(TW.ox + TW.w / 2, 0, TW.oz + TW.h / 2);
  renderer.shadowMap.autoUpdate = false;
  if (!TW.light) TW.light = [hemi.intensity, renderer.toneMappingExposure];
  hemi.intensity = 0.62; renderer.toneMappingExposure = 0.93;          // a sunnier day than a single yard's evening light
  townSun(true);
  if (s) TW.job = s.id;
  twLoad(TW.job || 'grass');
  placeModel(TW.truckG, G.mower.x, G.mower.y, TW.truck.rot); TW.truck.steer = 0; twTow(!!s || TW.trailRot === undefined);
  updateCamera(0, true);
}
function leaveTown() {
  TW.mode = null;
  document.body.classList.remove('intown');
  $('twGo').classList.remove('show');
  if (TW.group) { TW.group.visible = false; TW.truckG.visible = false; TW.trailer.visible = false; }
  if (TW.skyAt) sky.position.copy(TW.skyAt);
  if (TW.fog) { [scene.fog.near, scene.fog.far] = TW.fog; TW.fog = null; }
  camera.near = 1; camera.updateProjectionMatrix();
  renderer.shadowMap.autoUpdate = true;
  if (TW.light) { [hemi.intensity, renderer.toneMappingExposure] = TW.light; TW.light = null; }
  if (grassMesh) grassMesh.visible = true; if (outerGrass) outerGrass.visible = true;
  SFX.engine(false);
}
// the sun's shadows follow the truck (the town is far too big for one shadow picture)
function townSun(force) {
  const t = TW.truck, x = TW.ox + t.x, z = TW.oz + t.z;
  if (!force && Math.hypot(x - sun.target.position.x, z - sun.target.position.z) < 220) return;
  sun.target.position.set(x, 0, z);
  sun.position.set(x, 0, z).addScaledVector(SUN_DIR, 1400);
  Object.assign(sun.shadow.camera, { left: -800, right: 800, top: 800, bottom: -800, near: 100, far: 3200 });
  sun.shadow.camera.updateProjectionMatrix();
  renderer.shadowMap.needsUpdate = true;
}

function townUpdate(dt) {
  const t = TW.truck;
  let turn = 0, drive = 0;
  if (!twCardOpen() && !TW.frame) {
    if (down('ArrowLeft', 'KeyA')) turn -= 1;
    if (down('ArrowRight', 'KeyD')) turn += 1;
    if (down('ArrowUp', 'KeyW')) drive = 1; else if (down('ArrowDown', 'KeyS')) drive = -1;
    const ph = phoneInput(dt), gp = padDrive();
    if (gp) { turn = gp.turn; drive = gp.drive; } else if (ph) { turn = ph.turn; drive = ph.drive; }
  }
  if (drive !== 0 && !TW.drove) { TW.drove = true; SFX.init(); }
  const road = onRoad(t.x, t.z), top = TRUCK.speed * (road ? 1 : TRUCK.grass), v0 = t.v;
  const toward = (goal, rate) => t.v < goal ? Math.min(goal, t.v + rate * dt) : Math.max(goal, t.v - rate * dt);
  if (drive > 0.02) {
    if (t.v < -1) t.v = toward(0, TRUCK.brake);                                       // GO while backing up is the brake
    else if (t.v > top * drive) t.v = toward(top * drive, TRUCK.coast + 90);
    else t.v = toward(top * drive, TRUCK.pull * (1.15 - 0.75 * t.v / TRUCK.speed) * (0.4 + 0.6 * drive));
    TW.stopped = 0;
  } else if (drive < -0.02) {
    if (t.v > 1) t.v = toward(0, TRUCK.brake * -drive);                               // REV while rolling is the brake
    else if ((TW.stopped = (TW.stopped || 0) + dt) > 0.22) t.v = toward(TRUCK.reverse * drive, 90);   // a beat, to find reverse
  } else {
    t.v = toward(0, TRUCK.coast + 0.3 * Math.abs(t.v));
    if (Math.abs(t.v) < 3) { t.v = 0; TW.stopped = 1; }
  }
  // the wheel takes a moment to come round, and at speed you only need a little of it
  const lock = t.v < 0 ? TRUCK.lock * 0.8 : TRUCK.lock - 0.45 * Math.min(1, Math.abs(t.v) / TRUCK.speed);
  t.steer = (t.steer || 0) + (turn * lock - (t.steer || 0)) * (1 - Math.exp(-dt * (turn ? 5.5 : 8)));
  if (TW.trailRot === undefined) TW.trailRot = t.rot;
  const steps = Math.max(1, Math.ceil(dt / 0.02));
  const px = t.x, pz = t.z;
  for (let i = 0; i < steps && t.v !== 0; i++) twDrive(t, dt / steps);
  // never wedged for good: keep trying for a moment and the trailer gives way
  TW.wedged = drive && Math.hypot(t.x - px, t.z - pz) < dt * 8 ? (TW.wedged || 0) + dt : 0;
  if (TW.wedged > 1.6) { TW.free = 1.5; TW.wedged = 0; }
  TW.free = Math.max(0, (TW.free || 0) - dt);
  if (!TW.jamAt || Math.hypot(t.x - TW.jamAt.x, t.z - TW.jamAt.z) > 45) { TW.jamAt = { x: t.x, z: t.z }; TW.jam = 0; }
  else if (drive) TW.jam += dt;
  if (TW.jam > 5) { TW.jam = 0; twRescue(t); }
  // the brake lights come on, as on any pickup
  TW.tail.emissiveIntensity = (drive < -0.02 && t.v > 1) || (drive > 0.02 && t.v < -1) ? 6 : 1;
  G.mower.x = TW.ox + t.x; G.mower.y = TW.oz + t.z; G.mower.rot = t.rot; G.throttle = Math.max(0, t.v / TRUCK.speed);
  placeModel(TW.truckG, G.mower.x, G.mower.y, t.rot);
  // the body rolls in a bend, dips its nose under braking and squats when you pull away
  const k5 = 1 - Math.exp(-dt * 5), side = t.v * t.v * Math.tan(t.steer || 0) / TRUCK.wheelbase;
  TW.lean = (TW.lean || 0) + (clamp(-side * 0.00012, -0.035, 0.035) - (TW.lean || 0)) * k5;
  TW.pitch = (TW.pitch || 0) + (clamp((t.v - v0) / Math.max(dt, 0.001) * 0.00009, -0.028, 0.018) - (TW.pitch || 0)) * (1 - Math.exp(-dt * 7));
  TW.truckG.rotation.z = TW.pitch;
  TW.truckG.rotation.x = TW.lean;
  TW.truckG.position.y = Math.abs(t.v) > 10 ? Math.sin(performance.now() / 70) * (road ? 0 : 0.45) : 0;
  SFX.engine(TW.drove && !twCardOpen() && !TW.frame, Math.min(1, Math.abs(t.v) / TRUCK.speed), 0, false);
  TW.spin = (TW.spin || 0) + t.v * dt / 14;
  TW.steer = t.steer || 0;
  for (const wl of TW.wheels) { wl.spin.rotation.x = TW.spin; if (wl.front) wl.turnG.rotation.y = -TW.steer; }
  twTow(false);
  twLife(dt);
  townSun(false);
  twFade(dt);
  // which job are you parked at?
  let near = null;
  for (const s of TW_SITES) {
    const d = Math.hypot(s.x - t.x, s.z - t.z);
    if (d < 150 && (!near || d < near.d)) near = { s, d };
    s.sprite.position.y = 215 + Math.sin(performance.now() / 500 + s.x) * 6; s.sprite.visible = d > 520 && d < 1500;                        // (close up it would cover the view)
    s.ring.material.opacity = d < 150 ? 1 : clamp((520 - d) / 220, 0, 1) * (0.6 + 0.25 * Math.sin(performance.now() / 300));
    s.ring.visible = d < 520;
  }
  const ns = near ? near.s : null;
  if (ns !== TW.near) {
    TW.near = ns;
    if (ns) { TW.job = ns.id; twLoad(ns.id); }              // pull up at a job and its gear is on the trailer
    const b = $('twGo');
    if (ns) { b.innerHTML = ns.locked ? `${twEsc(ns.name)}<small>${txt`when winter comes`}</small>` : `${twEsc(ns.name)}<small>${ns.go} ▶</small>`; if (TW.drove) SFX.tone(700, 0.06, 'sine', 0.05); }
    b.classList.toggle('show', !!ns);
  }
  if ((TW.miniT -= dt) < 0) { TW.miniT = 0.1; townMini(); }
}
function townCamera(dt, snap) {
  const t = TW.truck, m = G.mower, up = UPRIGHT.mq.matches;
  camYaw = snap ? t.rot : camYaw + wrapAngle(t.rot - camYaw) * (1 - Math.exp(-dt * 2.4));
  TW.back = snap ? 0 : (TW.back || 0) + ((t.v < 0 ? 1 : 0) - (TW.back || 0)) * (1 - Math.exp(-dt * 2.5));   // backing up: rise and see the trailer
  const fx = Math.cos(camYaw), fz = Math.sin(camYaw), dist = (up ? 500 : 400) + 60 * TW.back;       // back far enough to see the trailer
  const pos = new THREE.Vector3(m.x - fx * dist, (up ? 320 : 240) + 110 * TW.back, m.y - fz * dist), look = new THREE.Vector3(m.x + fx * (60 - 140 * TW.back), 20, m.y + fz * (60 - 140 * TW.back));
  const k = snap ? 1 : 1 - Math.exp(-dt * 6);
  camPos.lerp(pos, k); camLook.lerp(look, k);
  camera.position.copy(camPos);
  G.shake = (G.shake || 0) * Math.exp(-dt * 7);
  if (G.shake > 0.01) camera.position.add(tmpV.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(G.shake * 7));
  camera.lookAt(camLook);
  const fov = CAMERA.fov + (up ? 24 : 0) + 3 * (G.throttle || 0);
  if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
}
// the little map in the corner: the streets, a dot for every job, and you
function townMini() {
  const c = $('twMini'), g = c.getContext('2d'), k = c.width / TW.w;
  g.fillStyle = '#8fb36a'; g.fillRect(0, 0, c.width, c.height);
  for (const [r, col] of [[COVE.sand, '#e6d3a1'], [COVE.sea, '#4f9cc0']]) { g.fillStyle = col; g.beginPath(); g.arc(COVE.x * k, COVE.z * k, r * k, 0, 6.3); g.fill(); }
  if (typeof LOTS !== 'undefined') { g.fillStyle = '#7fa85a'; for (const l of LOTS) g.fillRect(l.x * k, l.z * k, l.w * k, l.h * k); }
  if (TW.pond) { g.fillStyle = '#4f9cc0'; g.beginPath(); g.ellipse(TW.pond.cx * k, TW.pond.cz * k, TW.pond.rx * k, TW.pond.rz * k, 0, 0, 6.3); g.fill(); }
  g.fillStyle = '#f4f1e6'; for (const r of TW_ROADS) g.fillRect(r.x * k, r.z * k, r.w * k, r.h * k);
  for (const s of TW_SITES) {
    g.fillStyle = s.locked ? '#d8dde2' : s.col; g.strokeStyle = '#2a2a33'; g.lineWidth = 2;
    g.beginPath(); g.arc(s.x * k, s.z * k, s === TW.near ? 9 : 6.5, 0, 6.3); g.fill(); g.stroke();
  }
  const t = TW.truck;
  g.save(); g.translate(t.x * k, t.z * k); g.rotate(t.rot);
  g.fillStyle = '#b3261e'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(13, 0); g.lineTo(-8, 8); g.lineTo(-4, 0); g.lineTo(-8, -8); g.closePath(); g.fill(); g.stroke();
  g.restore();
}

// ---------------------------------------------------------------------
//  2. THE JOBS: cards, the list, the tool shop, and the frame the 2D games open in
// ---------------------------------------------------------------------
function twOpenSite(s) {
  if (!s) return;
  if (TW.mode !== 'town') enterTown(s.id);
  if (s.id === 'leaf') return leafCard();
  const info = twInfo(s.id);
  const c = twCard(`<h1>${twEsc(s.name)}</h1><p>${info.what}</p>
    ${info.rows.length ? `<table>${info.rows.map(([a, b]) => `<tr><td>${a}</td><td>${twEsc(b)}</td></tr>`).join('')}</table>` : ''}
    <div class="btns">${s.locked ? `<span style="font-family:var(--hand);font-size:19px;color:var(--pencil)">${txt`Coming when winter comes to town.`}</span>` : `<button class="big" data-go>${s.go} ▶</button>`}</div>`);
  const go = c.querySelector('[data-go]');
  if (go) go.addEventListener('click', () => { twCloseCard(); if (s.id === 'grass') { TW.mowedAt = null; twGrass(); } else if (s.page) twPage(s); else twFrame(s); });
}
// Grass Routes is this very page: leave the town and open its clipboard (or its first lawn, for a new player)
function twGrass() {
  twTried('grass');
  leaveTown();
  SFX.init();
  yardsChanged = true;
  G.inHub = true; document.body.classList.add('inhub');
  updateCamera(0, true);
  playFromTitle();
}
// Snow Way Out is a 3D game of its own: the town makes way for it (two 3D worlds at once is too much for a phone). Its "Town" tab drives back.
function twPage(s) {
  twTried(s.id);
  try { sessionStorage.setItem('town_back', s.id); } catch (e) {}
  location.href = `games/${s.page}/index.html`;
}
// a 2D game: it opens in a frame over the town, with its own "Town" tab to come back
function twFrame(s) {
  twTried(s.id);
  const f = document.createElement('iframe');
  f.src = `games/${s.frame}/index.html`; f.allow = 'fullscreen; autoplay; gamepad'; f.title = s.name;
  $('twFrame').appendChild(f);
  TW.frame = { el: f, site: s };
  document.body.classList.add('twframe');
  PAUSE.on = true; PAUSE.drawn = 0;                      // the town stands still (and saves the battery) while you work
  SFX.engine(false); if (SFX.ctx) SFX.ctx.suspend();
  keys.clear(); touch.steer = 0; touch.gas = touch.rev = false;
  setTimeout(() => { try { f.contentWindow.focus(); } catch (e) {} }, 300);
}
function twFrameClose() {
  if (!TW.frame) return;
  const { el } = TW.frame;
  el.remove(); TW.frame = null;
  document.body.classList.remove('twframe');
  PAUSE.on = false; lastT = performance.now();
  if (SFX.ctx && !document.hidden) SFX.ctx.resume();
  window.focus();
}
window.addEventListener('message', (e) => { if (TW.frame && e.source === TW.frame.el.contentWindow && e.data && e.data.town === 'home') twFrameClose(); });
// the list of every job (so you never HAVE to drive): tap one to go straight there
function twJobs() {
  const c = twCard(`<h1>${txt`Jobs in town`}</h1>` + TW_SITES.map(s => `<div class="row"><i class="dot" style="background:${s.locked ? '#d8dde2' : s.col}"></i>
    <div class="nm">${twEsc(s.name)}<small>${s.locked ? txt`when winter comes` : s.go}</small></div>
    ${s.locked ? '' : `<button data-site="${s.id}">${txt`Go`}</button>`}</div>`).join('') +
    `<p style="font-size:13.5px;color:var(--pencil);margin-top:8px">${isPhone ? txt`Or drive there: hold GO and drag the pad to steer.` : txt`Or drive there: arrow keys or WASD. Enter opens the job you are parked at.`}</p>`);
  c.querySelectorAll('[data-site]').forEach(b => b.addEventListener('click', () => { const s = twSite(b.dataset.site); twCloseCard(); enterTown(s.id); twOpenSite(s); }));
}
$('twGo').addEventListener('click', () => twOpenSite(TW.near));
$('twJobs').addEventListener('click', () => twJobs());
$('twSound').addEventListener('click', () => { SFX.toggle(); twSoundBtn(); });
if (!FS.can || FS.app) $('twFs').classList.add('hidden');   // iPhones can't go full screen from a web page: no dead button
$('twFs').addEventListener('click', () => { toggleFullscreen(); setTimeout(() => $('twFs').classList.toggle('hidden', FS.on()), 400); });

// ---------------------------------------------------------------------
//  3. LEAF ME ALONE IN 3D: the same leaf rules as the 2D game (game/leaves.js in the leaf-me-alone repo),
//     in Grass Routes' yards. You walk the way you mow: GO, and steer. The rake trails behind you and pulls
//     the leaves along; the blower blows a steady stream ahead while you walk tarp-wards.
// ---------------------------------------------------------------------
const LEAF = {
  count: 300, doneAt: 0.92, blowerPrice: 40, medalBonus: { gold: 10, silver: 5, bronze: 0 },
  walk: 118, back: 70, turn: 3.3, body: 8,                 // the worker on foot
  blower: { range: 160, wide: 36, flare: 0.3, speed: 225, grip: 9, funnel: 3, nozzle: 14, hop: 170, ignore: 0.45, on: 0.2, off: -0.25 },   // one steady stream: same push everywhere in it
  rake: { reach: 28, half: 31, depth: 16, funnel: 4 },
  leaf: { radius: 5, drag: 3.3, bounce: 0.35, flutter: 0.9, gap: 9, fence: 22, slip: 520 },
  gust: { every: [24, 40], secs: 2.2, push: 130 }          // now and then the wind scatters the loose leaves
};
const LEAF_COLS = [0xd9a521, 0xe0782a, 0xc8452a, 0xb8862e, 0x9a6a2a, 0xe8b93a];
// the customers, in the order they call you, with what they pay and where the tarp lies (the 2D game's numbers)
const LEAF_YARDS = [
  { id: 'grandpa', pay: 15, tarp: { x: 185, y: 150, w: 110, h: 76 } },
  { id: 'peterson', pay: 25, tarp: { x: 335, y: 212, w: 150, h: 100 } },
  { id: 'alvarez', pay: 30, tarp: { x: 172, y: 185, w: 120, h: 88 } },
  { id: 'kowalski', pay: 36, tarp: { x: 250, y: 232, w: 140, h: 96 } },
  { id: 'daniels', pay: 55, tarp: { x: 380, y: 230, w: 150, h: 104 } },
  { id: 'henderson', pay: 85, tarp: { x: 540, y: 300, w: 170, h: 116 } },
  { id: 'whitmore', pay: 110, tarp: { x: 530, y: 290, w: 170, h: 116 } }
].filter(d => YARDS.some(y => y.id === d.id));
const LF = { sim: null, mesh: null, def: null, tool: 'rake', model: null, tarp: null, cone: null, gustT: 30, gust: null, medal: { gold: 0, silver: 0 } };

function lfTex() {
  if (LEAVES.tex) return LEAVES.tex;
  const c = canvas2d(64, 64), g = c.getContext('2d');
  g.translate(32, 32); g.rotate(-0.6);
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -26); g.bezierCurveTo(20, -16, 18, 14, 0, 24); g.bezierCurveTo(-18, 14, -20, -16, 0, -26); g.fill();
  g.strokeStyle = 'rgba(120,90,60,0.55)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -22); g.lineTo(0, 30); g.stroke();
  LEAVES.tex = new THREE.CanvasTexture(c); LEAVES.tex.colorSpace = THREE.SRGBColorSpace;
  return LEAVES.tex;
}
// the leaf business is saved where the 2D game saves it ("leafme_career"), so the two agree
function leafCareer() { return { money: 0, owned: ['rake'], done: [], tool: 'rake', ...(twJson('leafme_career') || {}) }; }
function leafSave(c) { try { localStorage.setItem('leafme_career', JSON.stringify({ ...c, money: c.money })); } catch (e) {} }
function leafBuyBlower() {
  const c = leafCareer();
  if (c.owned.includes('blower')) return false;
  if (c.money < LEAF.blowerPrice) return false; c.money -= LEAF.blowerPrice;
  c.owned.push('blower'); c.tool = 'blower'; leafSave(c);
  return true;
}
const leafOpen = (i, c = leafCareer()) => i <= 0 || c.done.includes(LEAF_YARDS[i - 1].id);
const leafBest = (id, tool) => { const b = twJson('leaf3d_best_' + id); return b && b[tool] ? b[tool] : null; };
function leafMedals(y, tool) {
  // generous on purpose (finishing always earns bronze); to be tuned once John has played
  const area = (y.w || 640) * (y.h || 448), gold = Math.round(150 + area / 1200);                       // the same for rake and blower
  return { gold, silver: Math.round(gold * 1.5) };
}
// the leaf game on its own: no town, so its list of customers is the menu (over a view of the last yard)
function leafMenu() {
  if (TW.mode === 'leaf') leafLeave();
  TW.mode = null;
  if (TITLE.on) { TITLE.on = false; $('title').classList.add('hidden'); document.body.classList.remove('intitle'); }
  for (const id of ['hub', 'results', 'intro', 'pauseCard']) $(id).classList.add('hidden');
  PAUSE.on = false; document.body.classList.remove('paused');
  Object.assign(G, { inHub: true, finished: false, started: false });
  document.body.classList.add('inhub');
  $('notes').innerHTML = '';
  leafCard();
}
function leafCard() {
  const c = leafCareer(), tool = c.owned.includes('blower') && c.tool === 'blower' ? 'blower' : 'rake';
  const medalCol = { gold: '#d9a400', silver: '#a9b0b8', bronze: '#b0703a' };
  const rows = LEAF_YARDS.map((d, i) => {
    const y = YARDS.find(v => v.id === d.id), open = leafOpen(i, c), best = leafBest(d.id, tool), md = leafMedals(y, tool);
    const medal = best ? (best <= md.gold ? 'gold' : best <= md.silver ? 'silver' : 'bronze') : null;
    return `<div class="row"><div class="nm">${twEsc(y.name)}<small>${open ? (best ? `<i class="medal" style="background:${medalCol[medal]}"></i>${txt`best ${Math.round(best)}s`}` : c.done.includes(d.id) ? txt`cleared` : txt`the leaves are waiting`) : txt`opens after ${YARDS.find(v => v.id === LEAF_YARDS[i - 1].id).name}`}</small></div>
      <div class="pr">$${d.pay}</div>${open ? `<button data-yard="${d.id}">${tool === 'blower' ? txt`Blow` : txt`Rake`}</button>` : ''}</div>`;
  }).join('');
  const el = twCard(`<h1>Leaf Me Alone</h1><p>${tool === 'blower' ? txt`Turn with your left thumb and hold WALK with your right. The blower runs by itself while you face the tarp.`
      : txt`The rake trails behind you. Walk through the leaves and on across the blue tarp to drop them there.`}</p>${rows}
    <div class="btns">${c.owned.includes('blower') ? `<button data-tool>${tool === 'blower' ? txt`Use the rake instead` : txt`Use the leaf blower`}</button>`
      : `<button data-buyb ${twMoney() < LEAF.blowerPrice ? 'disabled' : ''}>${txt`Buy the leaf blower · $${LEAF.blowerPrice}`}</button>`}</div>`);
  el.querySelectorAll('[data-yard]').forEach(b => b.addEventListener('click', () => { twCloseCard(); leafStart(b.dataset.yard); }));
  const t = el.querySelector('[data-tool]'); if (t) t.addEventListener('click', () => { c.tool = tool === 'blower' ? 'rake' : 'blower'; leafSave(c); leafCard(); });
  const bb = el.querySelector('[data-buyb]'); if (bb) bb.addEventListener('click', () => { if (leafBuyBlower()) SFX.medal('gold'); leafCard(); });
  if (W3_ONLY) {       // (on its own there is nothing behind this card to go back to)
    el.querySelector('[data-x]').classList.add('hidden');
    el.querySelector('.btns').insertAdjacentHTML('beforeend', `<span style="font-family:var(--print);font-weight:700;color:var(--green);margin-left:auto">$${twMoney()}</span><button class="quiet" data-snd>${SFX.on ? ic('sound') : ic('mute')}</button>`);
    el.querySelector('[data-snd]').addEventListener('click', () => { SFX.toggle(); leafCard(); });
  }
}

// ---- the leaves themselves: a few hundred, each a handful of numbers in flat lists ----
const lfPushOut = (o, r, rad) => {
  const l = r.x - rad, rt = r.x + r.w + rad, t = r.y - rad, b = r.y + r.h + rad;
  if (o.x <= l || o.x >= rt || o.y <= t || o.y >= b) return '';
  const dl = o.x - l, dr = rt - o.x, dt = o.y - t, db = b - o.y, m = Math.min(dl, dr, dt, db);
  if (m === dl) { o.x = l; return 'x'; } if (m === dr) { o.x = rt; return 'x'; }
  if (m === dt) { o.y = t; return 'y'; } o.y = b; return 'y';
};
class Leaf3Sim {
  constructor(yard, n, seed) {
    const W = yard.w, H = yard.h, rnd = seeded(seed * 104729 + 7), T = yard.tarp, R = LEAF.leaf.fence;
    this.n = n; this.yard = yard; this.time = 0; this.tarped = 0; this.caught = 0; this.raked = 0;
    for (const k of ['x', 'y', 'vx', 'vy', 'rot', 'light', 'phase', 'rest']) this[k] = new Float32Array(n);
    this.state = new Uint8Array(n);
    this.cell = 12; this.cols = Math.ceil(W / this.cell) + 1; this.rows = Math.ceil(H / this.cell) + 1;
    this.head = new Int16Array(this.cols * this.rows); this.next = new Int16Array(n);
    const heaps = yard.heaps.slice();
    while (heaps.length < 4) heaps.push({ x: rnd.range(70, W - 70), y: rnd.range(60, H - 60), r: rnd.range(45, 90) });
    const inR = (x, y, r, pad) => x > r.x - pad && x < r.x + r.w + pad && y > r.y - pad && y < r.y + r.h + pad;
    for (let i = 0; i < n; i++) {
      let x = 0, y = 0;
      for (let tries = 0; tries < 400; tries++) {
        if (i < n * 0.6 && tries < 20) { const h = heaps[i % heaps.length], a = rnd() * 6.283, d = Math.sqrt(rnd()) * h.r; x = h.x + Math.cos(a) * d; y = h.y + Math.sin(a) * d; }
        else { x = rnd.range(R, W - R); y = rnd.range(R, H - R); }
        if (x > R && x < W - R && y > R && y < H - R && !inR(x, y, T, 36) && !yard.blocks.some(b => inR(x, y, b, R + 2))
          && !yard.trunks.some(t => Math.hypot(x - t.x, y - t.y) < t.r + R) && Math.hypot(x - yard.start.x, y - yard.start.y) > 50) break;
      }
      this.x[i] = x; this.y[i] = y; this.rot[i] = rnd() * 6.283; this.light[i] = rnd.range(0.8, 1.2); this.phase[i] = rnd() * 6.283;
    }
  }
  get fraction() { return this.tarped / this.n; }
  step(dt, p, wind) {
    const { x, y, vx, vy, rot, light, phase, state, rest, n, yard } = this, B = LEAF.blower, L = LEAF.leaf, RK = LEAF.rake, T = yard.tarp;
    this.time += dt; this.caught = 0; this.raked = 0;
    const time = this.time, c = Math.cos(p.angle), s = Math.sin(p.angle), nx = p.x + c * B.nozzle, ny = p.y + s * B.nozzle;
    const range = B.range, R2 = 2 * range * range, blowing = p.blow, raking = p.rake;
    const keep = Math.exp(-L.drag * dt), keepTarp = Math.exp(-5 * dt), tcx = T.x + T.w / 2, tcy = T.y + T.h / 2;
    const x0 = L.fence, x1 = yard.w - L.fence, y0 = L.fence, y1 = yard.h - L.fence, bodyR = LEAF.body + 3, o = this._o || (this._o = { x: 0, y: 0 });
    const wx = wind ? wind.ax : 0, wy = wind ? wind.ay : 0, windy = wx !== 0 || wy !== 0;
    const stepX = this._px !== undefined ? p.x - this._px : 0, stepY = this._px !== undefined ? p.y - this._py : 0;
    this._px = p.x; this._py = p.y;
    const forward = stepX * c + stepY * s, pvx = dt > 0 ? stepX / dt : 0, pvy = dt > 0 ? stepY / dt : 0;
    for (let i = 0; i < n; i++) {
      const st = state[i];
      if (st === 2) continue;
      if (st === 1) {                           // landed: slide on towards the middle and stop; a caught leaf never leaves the tarp
        vx[i] = (vx[i] + (tcx - x[i]) * 5 * dt) * keepTarp; vy[i] = (vy[i] + (tcy - y[i]) * 5 * dt) * keepTarp;
        x[i] = clamp(x[i] + vx[i] * dt, T.x + 6, T.x + T.w - 6); y[i] = clamp(y[i] + vy[i] * dt, T.y + 6, T.y + T.h - 6);
        if ((rest[i] -= dt) <= 0) state[i] = 2;
        continue;
      }
      let ax = 0, ay = 0, blown = false;
      const dx = x[i] - nx, dy = y[i] - ny, d2 = dx * dx + dy * dy;
      if (rest[i] > 0) rest[i] -= dt;            // (just bounced off the fence: the air leaves it alone for a moment)
      else if (blowing && d2 < R2) {             // the blower: every leaf in the stream slides the way you face, all at one speed
        const along = dx * c + dy * s;
        if (along > -30 && along < range && Math.abs(dy * c - dx * s) < B.wide + B.flare * Math.max(0, along)) {
          const k = Math.min(1, B.grip * dt);
          const in_ = (dy * c - dx * s) * B.funnel;                     // and drifts in towards the middle of the stream, so it can be aimed
          vx[i] += ((c * B.speed + s * in_) / keep - vx[i]) * k; vy[i] += ((s * B.speed - c * in_) / keep - vy[i]) * k; blown = true;
        }
      }
      if (windy) { const w = light[i] * (0.8 + 0.2 * Math.sin(phase[i] + time * 6)); ax += wx * w; ay += wy * w; }
      const sp2 = vx[i] * vx[i] + vy[i] * vy[i];
      if (sp2 > 500 && !blown) { const side = Math.sin(phase[i] + time * 8) * L.flutter; ax += -vy[i] * side; ay += vx[i] * side; }
      if (blown || ax !== 0 || ay !== 0 || sp2 > 1) {
        vx[i] = (vx[i] + ax * dt) * keep; vy[i] = (vy[i] + ay * dt) * keep;
        x[i] += vx[i] * dt; y[i] += vy[i] * dt;
        rot[i] += (vx[i] * 0.016 + vy[i] * 0.011) * dt * (i % 2 ? 1 : -1) * 3;
      }
      if (raking) {                             // the rake's head trails behind you: a leaf it reaches comes along at your pace
        const rx = x[i] - p.x, ry = y[i] - p.y, lx = rx * c + ry * s, ly = ry * c - rx * s;
        if (forward > 0 && lx < -RK.reach && lx > -RK.reach - RK.depth && Math.abs(ly) < RK.half) {
          const push = -RK.reach - lx, pull = ly * Math.min(1, RK.funnel * dt);
          x[i] += c * push + s * pull; y[i] += s * push - c * pull; vx[i] = pvx; vy[i] = pvy; this.raked++;
        }
      }
      const bx = x[i] - p.x, by = y[i] - p.y, b2 = bx * bx + by * by;      // your feet nudge leaves out of the way
      if (b2 < bodyR * bodyR && b2 > 0.01) { const b = Math.sqrt(b2); x[i] = p.x + bx / b * bodyR; y[i] = p.y + by / b * bodyR; }
      // blown into the fence, a leaf hops back out a little, so it is never stuck where you cannot get behind it
      if (blown && (x[i] < x0 || x[i] > x1 || y[i] < y0 || y[i] > y1)) {
        if (x[i] < x0 || x[i] > x1) { vx[i] = (x[i] < x0 ? 1 : -1) * B.hop; x[i] = clamp(x[i], x0, x1); }
        if (y[i] < y0 || y[i] > y1) { vy[i] = (y[i] < y0 ? 1 : -1) * B.hop; y[i] = clamp(y[i], y0, y1); }
        rest[i] = B.ignore;
      }
      if (x[i] < x0) { x[i] = x0; vx[i] = Math.abs(vx[i]) * L.bounce; } else if (x[i] > x1) { x[i] = x1; vx[i] = -Math.abs(vx[i]) * L.bounce; }
      if (y[i] < y0) { y[i] = y0; vy[i] = Math.abs(vy[i]) * L.bounce; } else if (y[i] > y1) { y[i] = y1; vy[i] = -Math.abs(vy[i]) * L.bounce; }
      for (let b = 0; b < yard.blocks.length; b++) {
        o.x = x[i]; o.y = y[i];
        const hit = lfPushOut(o, yard.blocks[b], L.radius);
        if (hit) {
          x[i] = o.x; y[i] = o.y;
          const slip = blown || ax !== 0 || ay !== 0 ? L.slip * dt : 0;   // blown against a wall it slips along it towards the tarp, so it never stays pinned
          if (hit === 'x') { vx[i] *= -L.bounce; vy[i] += Math.sign(tcy - y[i]) * slip; } else { vy[i] *= -L.bounce; vx[i] += Math.sign(tcx - x[i]) * slip; }
        }
      }
      for (let b = 0; b < yard.trunks.length; b++) {
        const t = yard.trunks[b], ex = x[i] - t.x, ey = y[i] - t.y, rr = t.r + L.radius;
        if (ex * ex + ey * ey < rr * rr) {
          const d = Math.sqrt(ex * ex + ey * ey) || 1; x[i] = t.x + ex / d * rr; y[i] = t.y + ey / d * rr;
          const vn = (vx[i] * ex + vy[i] * ey) / d; if (vn < 0) { vx[i] -= vn * ex / d; vy[i] -= vn * ey / d; }
        }
      }
      if (x[i] > T.x && x[i] < T.x + T.w && y[i] > T.y && y[i] < T.y + T.h) { state[i] = 1; rest[i] = 0.25 + (phase[i] % 1) * 0.6; this.tarped++; this.caught++; }
    }
    this.separate();
  }
  separate() {      // keep loose leaves from sitting exactly on top of each other, so heaps look like heaps
    const { x, y, vx, vy, state, n, head, next, cell, cols, rows } = this, gap = LEAF.leaf.gap, gap2 = gap * gap;
    head.fill(-1);
    for (let i = 0; i < n; i++) {
      if (state[i]) continue;
      const k = clamp((y[i] / cell) | 0, 0, rows - 1) * cols + clamp((x[i] / cell) | 0, 0, cols - 1); next[i] = head[k]; head[k] = i;
    }
    for (let i = 0; i < n; i++) {
      if (state[i]) continue;
      const awake = vx[i] * vx[i] + vy[i] * vy[i] > 5, cx = (x[i] / cell) | 0, cy = (y[i] / cell) | 0;
      for (let gy = Math.max(0, cy - 1); gy <= Math.min(rows - 1, cy + 1); gy++) for (let gx = Math.max(0, cx - 1); gx <= Math.min(cols - 1, cx + 1); gx++)
        for (let j = head[gy * cols + gx]; j !== -1; j = next[j]) {
          if (j <= i || (!awake && vx[j] * vx[j] + vy[j] * vy[j] <= 5)) continue;
          const dx = x[j] - x[i], dy = y[j] - y[i], d2 = dx * dx + dy * dy;
          if (d2 >= gap2 || d2 < 0.0001) continue;
          const d = Math.sqrt(d2), push = (gap - d) * 0.3 / d;
          x[i] -= dx * push; y[i] -= dy * push; x[j] += dx * push; y[j] += dy * push;
        }
    }
  }
}

// what the leaves need to know about a Grass Routes yard
function leafYard(def) {
  const W = YARD_W, H = YARD_H, gapMin = 34;
  const stretch = (r) => {            // close a gap to the fence that is too narrow to be worth walking into (behind the house)
    const o = { x: r.x, y: r.y, w: r.w, h: r.h };
    if (o.x < gapMin) { o.w += o.x; o.x = 0; }
    if (W - (o.x + o.w) < gapMin) o.w = W - o.x;
    if (o.y < gapMin) { o.h += o.y; o.y = 0; }
    if (H - (o.y + o.h) < gapMin) o.h = H - o.y;
    return o;
  };
  const blocks = [stretch(YARD.house), ...YARD.beds.map(stretch), ...(YARD.props || []).filter(p => p.kind !== 'swing').map(stretch)];
  const trunks = YARD.trees.map(t => ({ x: t.x, y: t.y, r: t.r }));
  // the tarp: where the 2D game has it, or the nearest free spot to that
  const free = (t) => { for (let x = t.x; x <= t.x + t.w; x += 10) for (let y = t.y; y <= t.y + t.h; y += 10) if (obstacleHit(x, y, 14) || x < 30 || y < 30 || x > W - 30 || y > H - 30) return false; return !blocks.some(b => t.x < b.x + b.w + 12 && t.x + t.w > b.x - 12 && t.y < b.y + b.h + 12 && t.y + t.h > b.y - 12); };
  let tarp = def && def.tarp ? { ...def.tarp } : { x: W / 2 - 70, y: H / 2 - 48, w: 140, h: 96 }, found = free(tarp);
  for (let d = 20; d < 400 && !found; d += 20) for (let a = 0; a < 6.28 && !found; a += 0.4) {
    const t = { ...tarp, x: tarp.x + Math.cos(a) * d, y: tarp.y + Math.sin(a) * d };
    if (free(t)) { tarp = t; found = true; }
  }
  const heaps = YARD.trees.filter(t => !t.kind).map(t => ({ x: t.x, y: t.y, r: t.r + 60 }));
  const st = YARD.start;
  return { w: W, h: H, blocks, trunks, tarp, heaps, start: { x: st.x, y: st.y } };
}

function leafStart(id) {
  if (!W3_ONLY) twTried('leaf');
  const def = LEAF_YARDS.find(d => d.id === id) || LEAF_YARDS[0], c = leafCareer();
  LF.air = false;
  LF.def = def; LF.tool = c.owned.includes('blower') && c.tool === 'blower' ? 'blower' : 'rake';
  twCloseCard();
  if (TW.mode === 'town') leaveTown();
  TW.mode = 'leaf';
  SFX.init();
  // the yard in autumn: the trees have turned, the lawn is mown
  LF.autumn = true; loadYard(def.id); LF.autumn = false;
  yardsChanged = true;                               // (so Grass Routes builds its summer yard again next time)
  if (LEAVES.mesh) LEAVES.mesh.visible = false;      // Grass Routes' own fallen leaves make way for the ones you rake
  setWeather('sun'); clearPets(); clearTrailer();
  for (let i = 0; i < maskData.length; i += 4) { maskData[i] = 255; maskData[i + 1] = (Math.floor((i / 4 % MW) / 16) % 2) * 255; }
  maskTex.needsUpdate = true;
  RUN = { paid: false, tall: false, payFactor: 1, leaf: true };
  Object.assign(MOWER, { speed: LEAF.walk, reverseSpeed: LEAF.back, turnSpeed: LEAF.turn, deckRadius: 10, bodyRadius: LEAF.body });
  const yard = leafYard(def);
  LF.sim = new Leaf3Sim(yard, LEAF.count, YARD.seed ?? 3);
  LF.medal = leafMedals(YARD, LF.tool);
  LF.best = leafBest(def.id, LF.tool);
  // the leaves
  if (LF.mesh) { scene.remove(LF.mesh); LF.mesh.geometry.dispose(); LF.mesh.material.dispose(); }
  const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
  const mesh = LF.mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ map: lfTex(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8 }), LEAF.count);
  const rnd = seeded(99), col = new THREE.Color();
  LF.size = new Float32Array(LEAF.count);
  for (let i = 0; i < LEAF.count; i++) { LF.size[i] = 10 + rnd() * 5; mesh.setColorAt(i, col.setHex(rnd.pick(LEAF_COLS)).multiplyScalar(0.85 + rnd() * 0.3)); }
  mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = true; mesh.userData.noAO = true; scene.add(mesh);
  // the tarp
  if (LF.tarp) { scene.remove(LF.tarp); disposeModel(LF.tarp); }
  {
    const T = yard.tarp, g = LF.tarp = new THREE.Group(), cv = canvas2d(128, 96), x = cv.getContext('2d');
    x.fillStyle = '#2f6fb3'; x.fillRect(0, 0, 128, 96);
    x.strokeStyle = 'rgba(255,255,255,0.10)'; for (let k = 0; k < 128; k += 8) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k, 96); x.stroke(); }
    for (let k = 0; k < 96; k += 8) { x.beginPath(); x.moveTo(0, k); x.lineTo(128, k); x.stroke(); }
    x.strokeStyle = '#1f4f86'; x.lineWidth = 5; x.strokeRect(2.5, 2.5, 123, 91);
    x.fillStyle = '#d9dde2'; for (const [gx, gy] of [[7, 7], [121, 7], [7, 89], [121, 89], [64, 7], [64, 89]]) { x.beginPath(); x.arc(gx, gy, 3, 0, 6.3); x.fill(); }
    const p = new THREE.PlaneGeometry(T.w, T.h); p.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(p, new THREE.MeshStandardMaterial({ map: texFrom(cv), roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.set(T.x + T.w / 2, 0.9, T.y + T.h / 2); m.receiveShadow = true; g.add(m);
    scene.add(g);
  }
  leafModel();
  const st = safeStart();
  G.mower = { x: st.x, y: st.y, rot: YARD.start.angle };
  Object.assign(G, { inHub: false, finished: false, started: false, trimming: true, elapsed: 0, throttle: 0, walk: 0, shake: 0, stalled: null, slideSide: 0, bumpCD: 0 });
  mowerMesh.visible = false; trimMesh.visible = false; ghostMesh.visible = false; finder.visible = false; guide.visible = false;
  LF.gustT = LEAF.gust.every[0] + Math.random() * (LEAF.gust.every[1] - LEAF.gust.every[0]); LF.gust = null; LF.tick = 0; LF.said = false;
  document.body.classList.remove('intown', 'inhub', 'twcard', 'intitle'); document.body.classList.add('inleaf');
  for (const id of ['hub', 'results', 'intro', 'title']) $(id).classList.add('hidden');
  $('notes').innerHTML = '';
  if (isPhone && ctrl.mode !== 'touch') setMode('touch');
  $('gasBtn').textContent = txt`WALK`;
  SFX.setProfile('trimmer'); SFX.engine(false);
  leafHud(); leafDraw(0);
  updateCamera(0, true);
  note(LF.tool === 'blower' ? txt`Turn to aim and hold WALK to move. Face the blue tarp and the blower runs by itself.` : txt`Walk through the leaves and on across the blue tarp. The rake pulls them along behind you.`, '#fff3a0');
}
// the worker with a rake or a leaf blower (Grass Routes' own worker, the one who holds the string trimmer)
function leafModel() {
  if (LF.model) { disposeModel(LF.model); LF.model = null; }
  const g = LF.model = buildMower(false, 'trimmer', scene), mg = g.userData.mower;
  while (mg.children.length) { const o = mg.children[0]; mg.remove(o); if (o.geometry) o.geometry.dispose(); }
  g.userData.spinner = null;
  const wood = mat(0xb98a4e, { roughness: 0.8 }), steel = mat(0x8a9098, { roughness: 0.4, metalness: 0.7 }), orange = mat(0xf07a1a, { roughness: 0.5 }), black = mat(0x1a1a1a, { roughness: 0.8 });
  if (LF.tool === 'rake') {
    // a leaf rake: a long handle from the hands down to a wide fan of springy tines on the ground
    barC([0, 2, 0], [-24, 44, 3], 1.1, wood, mg, true);
    barC([1, 3, -9], [1, 3, 9], 1, steel, mg, true);
    for (let k = -6; k <= 6; k++) barC([-1, 4, k * 1.5], [9, 0.8, k * 4.6], 0.5, steel, mg, false);
  } else {
    // a leaf blower: the motor at the hip, a fat tube pointing at the ground ahead
    addMesh(new RoundedBoxGeometry(11, 11, 9, 2, 2), orange, -22, 33, 7, mg);
    barC([-18, 31, 7], [-1, 13, 6], 2.6, black, mg, true);
    barC([-1, 13, 6], [4, 9, 6], 3.1, black, mg, true);
    barC([-22, 40, 5], [-14, 41, 8], 1.2, black, mg, true);
    // the stream of air, drawn as a pale fan on the grass
    const B = LEAF.blower, sh = new THREE.Shape(), far = B.wide + B.flare * B.range;       // exactly the area that moves leaves
    sh.moveTo(0, -B.wide); sh.lineTo(B.range, -far); sh.lineTo(B.range, far); sh.lineTo(0, B.wide);
    const fan = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.1, depthWrite: false }));
    fan.rotation.x = Math.PI / 2; fan.position.set(4, 1.6, 0); mg.add(fan); LF.cone = fan;
  }
}
function leafLeave() {
  if (LF.mesh) { scene.remove(LF.mesh); LF.mesh.geometry.dispose(); LF.mesh.material.dispose(); LF.mesh = null; }
  if (LF.tarp) { scene.remove(LF.tarp); disposeModel(LF.tarp); LF.tarp = null; }
  if (LF.model) { disposeModel(LF.model); LF.model = null; }
  LF.sim = null; G.trimming = false;
  $('gasBtn').textContent = 'GO';
  mowerMesh.visible = true;
  document.body.classList.remove('inleaf');
  SFX.engine(false);
}
const _lm4 = new THREE.Matrix4(), _lq = new THREE.Quaternion(), _le = new THREE.Euler(), _lv = new THREE.Vector3(), _ls = new THREE.Vector3();
function leafDraw() {
  const s = LF.sim, m = LF.mesh, t = s.time;
  for (let i = 0; i < s.n; i++) {
    const sp = Math.hypot(s.vx[i], s.vy[i]), st = s.state[i];
    const lift = st ? 0 : Math.min(15, sp * 0.06) * (0.5 + 0.5 * Math.sin(s.phase[i] + t * 11));
    const y = st ? 1.3 + (i % 9) * 0.28 : 1.1 + (i % 5) * 0.12 + lift;
    _le.set(lift * 0.07 * Math.sin(s.phase[i] * 3 + t * 9), s.rot[i], lift * 0.07 * Math.cos(s.phase[i] * 2 + t * 7)); _lq.setFromEuler(_le);
    _lm4.compose(_lv.set(s.x[i], y, s.y[i]), _lq, _ls.set(LF.size[i], 1, LF.size[i])); m.setMatrixAt(i, _lm4);
  }
  m.instanceMatrix.needsUpdate = true;
}
// the pause card on a leaf job (Grass Routes' own would restart a lawn, or open its clipboard)
function leafPause() {
  if (PAUSE.on || !LF.sim || twCardOpen()) return;
  PAUSE.on = true; PAUSE.drawn = 0;
  keys.clear(); pointer.active = false; touch.id = null; touch.steer = 0; touch.gas = touch.rev = false;
  for (const id of ['gasBtn', 'revBtn']) $(id).classList.remove('on');
  $('knob').style.transform = '';
  if (SFX.ctx) SFX.ctx.suspend();
  document.body.classList.add('paused');
  const card = $('pauseCard'), sound = () => SFX.on ? ic('sound') + txt` Sound on` : ic('mute') + txt` Sound off`;
  card.innerHTML = `<h1>${txt`Paused`}</h1><div class="btns"><button id="resumeBtn" class="big">▶ ${txt`Keep going`}</button>
    <button id="pSoundBtn" class="quiet">${sound()}</button><button id="pRestartBtn" class="quiet">⟲ ${txt`Start yard over`}</button>
    <button id="pTownBtn" class="quiet">${W3_ONLY ? txt`Customers` : txt`Back to town`}</button></div>`;
  card.classList.remove('hidden');
  clickBtn('resumeBtn', resumeGame);
  clickBtn('pSoundBtn', () => { SFX.toggle(); if (SFX.ctx) SFX.ctx.suspend(); $('pSoundBtn').innerHTML = sound(); });
  clickBtn('pRestartBtn', () => { const id = LF.def.id; resumeGame(); leafStart(id); });
  clickBtn('pTownBtn', () => { resumeGame(); enterTown('leaf'); });
}
function leafHud() {
  const s = LF.sim, f = s.fraction / LEAF.doneAt, t = G.elapsed;
  $('cutFill').style.width = Math.min(100, f * 100) + '%';
  $('cutTxt').textContent = txt`${Math.min(100, Math.floor(f * 100))}% done`;
  $('timerTxt').textContent = dec(`${t.toFixed(1)}s`);
  const next = t <= LF.medal.gold ? 'gold' : t <= LF.medal.silver ? 'silver' : 'bronze';
  $('medalNext').style.display = ''; $('medalIcon').className = 'medal ' + next; $('medalTxt').className = next;
  $('medalTxt').textContent = next === 'bronze' ? txt`finish` : `${LF.medal[next]}s`;
}
function leafUpdate(dt) {
  const m = G.mower, s = LF.sim, T = s.yard.tarp;
  let turn = 0, drive = 0;
  if (!twCardOpen()) {
    if (down('ArrowLeft', 'KeyA')) turn -= 1;
    if (down('ArrowRight', 'KeyD')) turn += 1;
    if (down('ArrowUp', 'KeyW')) drive = 1; else if (down('ArrowDown', 'KeyS')) drive = -1;
    const ph = phoneInput(dt), gp = padDrive();
    if (gp) { turn = gp.turn; drive = gp.drive; } else if (ph) { turn = ph.turn; drive = ph.drive; }
  }
  if ((turn !== 0 || drive !== 0) && !G.started) G.started = true;
  if (G.started) G.elapsed += dt;
  G.throttle += (drive - G.throttle) * (1 - Math.exp(-dt / 0.09));
  if (Math.abs(G.throttle) < 0.01 && drive === 0) G.throttle = 0;
  const th = G.throttle, px = m.x, py = m.y;
  m.rot += turn * LEAF.turn * dt;
  if (th !== 0) {
    // on foot you glide along fences, walls and trees (the same way the string trimmer does)
    const sp = th > 0 ? LEAF.walk * th : LEAF.back * th, want = Math.abs(sp * dt), dir = Math.sign(sp);
    let nx = m.x + Math.cos(m.rot) * sp * dt, ny = m.y + Math.sin(m.rot) * sp * dt;
    if (collides(nx, ny)) {
      let found = false;
      for (const deg of [15, 30, 45, 60, 70, 80, 90]) {
        for (const side of [G.slideSide || 1, -(G.slideSide || 1)]) {
          const a = m.rot + side * deg * toRad, step = want * Math.max(0.45, Math.cos(deg * toRad));
          const tx = m.x + Math.cos(a) * step * dir, ty = m.y + Math.sin(a) * step * dir;
          if (!collides(tx, ty)) { nx = tx; ny = ty; G.slideSide = side; found = true; break; }
        }
        if (found) break;
      }
      if (!found) { nx = m.x; ny = m.y; }
    } else G.slideSide = 0;
    m.x = nx; m.y = ny;
  }
  const moved = Math.hypot(m.x - px, m.y - py);
  // the tool: the rake pulls while you walk forward; the blower blows straight ahead
  // no button (John's call): it blows by itself while you face the tarp's side of the yard and a thumb is down, so you can
  // stand still and swing it from side to side (John, 2026-12-26). It rests when you face away. Two thresholds, so no flicker.
  const facing = Math.cos(wrapAngle(Math.atan2(T.y + T.h / 2 - m.y, T.x + T.w / 2 - m.x) - m.rot));
  if (facing > LEAF.blower.on) LF.air = true; else if (facing < LEAF.blower.off) LF.air = false;
  const thumb = drive > 0 || turn !== 0 || touch.id !== null;
  const blow = LF.tool === 'blower' && G.started && thumb && LF.air;
  // a gust of wind now and then
  let wind = null;
  if (G.started && LF.tool === 'rake' && (LF.gustT -= dt) < 0) {
    if (!LF.gust) { const a = Math.random() * 6.283; LF.gust = { ax: Math.cos(a) * LEAF.gust.push, ay: Math.sin(a) * LEAF.gust.push, t: LEAF.gust.secs }; note(txt`A gust of wind!`, '#ffab7a'); SFX.noiseHit(1.8, 500, 0.12); }
    wind = LF.gust;
    if ((LF.gust.t -= dt) <= 0) { LF.gust = null; LF.gustT = LEAF.gust.every[0] + Math.random() * (LEAF.gust.every[1] - LEAF.gust.every[0]); }
  }
  // (two small steps a frame, so fast leaves do not jump through the tarp's edge)
  const sub = dt / 2;
  for (let k = 0; k < 2; k++) {
    s.step(sub, { x: m.x - (px - m.x) * 0, y: m.y, angle: m.rot, blow, rake: LF.tool === 'rake' }, wind);
    if (s.caught) { LF.tick += s.caught; }
  }
  if (LF.tick > 0 && (LF.tickT = (LF.tickT || 0) - dt) <= 0) { SFX.tone(520 + Math.min(600, s.fraction * 600), 0.05, 'triangle', 0.05); LF.tick = Math.max(0, LF.tick - 3); LF.tickT = 0.07; }
  if (LF.tool === 'rake' && s.raked > 0 && moved > 0.2 && (LF.scrapeT = (LF.scrapeT || 0) - dt) <= 0) { SFX.noiseHit(0.16, 2400, 0.05 + Math.min(0.05, s.raked * 0.004)); LF.scrapeT = 0.22; }
  SFX.engine(LF.tool === 'blower' && G.started, blow ? 0.9 : 0.15, 0, false);
  // the worker: with the rake he walks backwards, pulling it; with the blower he faces the way he blows
  const g = LF.model, ud = g.userData, rake = LF.tool === 'rake', face = rake ? m.rot + Math.PI : m.rot;
  placeModel(g, m.x + Math.cos(face) * 28, m.y + Math.sin(face) * 28, face);
  G.walk += moved * (th < 0 ? -1 : 1) * (rake ? -1 : 1);
  const swing = moved > 0.1 ? Math.sin(G.walk * 0.12) * 0.45 : 0;
  ud.legs[0].rotation.z = swing; ud.legs[1].rotation.z = -swing;
  ud.knees[0].rotation.z = moved > 0.1 ? -Math.max(0, Math.cos(G.walk * 0.12)) * 0.75 : 0;
  ud.knees[1].rotation.z = moved > 0.1 ? -Math.max(0, -Math.cos(G.walk * 0.12)) * 0.75 : 0;
  ud.worker.position.y = moved > 0.1 ? Math.abs(Math.cos(G.walk * 0.12)) * 1.1 : 0;
  if (rake) ud.mower.rotation.z = moved > 0.1 && s.raked ? Math.sin(performance.now() / 90) * 0.02 : 0;
  if (LF.cone) LF.cone.material.opacity = blow ? 0.2 + 0.04 * Math.sin(performance.now() / 45) : 0.05;     // clear while it blows, faint while it rests
  leafDraw(); leafHud();
  updateFading(dt);
  if (!LF.said && s.fraction > 0.8 * LEAF.doneAt) { LF.said = true; note(txt`Nearly there: fetch the last few leaves.`, '#fff3a0'); }
  if (s.fraction >= LEAF.doneAt) leafFinish();
}
// the yard is clear: a swirl of leaves jumps off the tarp before the results card (only something to look at)
function leafCheer(T) {
  const n = 70, geo = new THREE.PlaneGeometry(1, 1), rnd = Math.random;
  const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ map: lfTex(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8 }), n);
  m.frustumCulled = false; scene.add(m);
  const yardSim = LF.sim;                    // (gone as soon as the next yard starts)
  const bits = Array.from({ length: n }, (_, i) => {
    m.setColorAt(i, new THREE.Color(LEAF_COLS[i % LEAF_COLS.length]));
    const a = rnd() * 6.283, v = 20 + rnd() * 80;
    return { x: T.x + T.w * (0.2 + rnd() * 0.6), z: T.y + T.h * (0.2 + rnd() * 0.6), vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 150 + rnd() * 170, spin: rnd() * 6, s: 9 + rnd() * 7 };
  });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), at = new THREE.Vector3(), size = new THREE.Vector3(), t0 = performance.now();
  const tick = () => {
    const t = (performance.now() - t0) / 1000;
    if (t > 2.6 || LF.sim !== yardSim || TW.mode !== 'leaf') { scene.remove(m); geo.dispose(); m.material.dispose(); return; }
    bits.forEach((b, i) => {
      const k = (1 - Math.exp(-1.6 * t)) / 1.6;                      // the air slows them, then they flutter down
      at.set(b.x + b.vx * k + Math.sin(t * 6 + b.spin) * 8 * t, Math.max(2, b.vy * k - 55 * t * t + 8), b.z + b.vz * k);
      q.setFromEuler(e.set(t * b.spin, t * 3 + b.spin, t * 2)); const s = b.s * Math.min(1, (2.6 - t) * 2);
      m.setMatrixAt(i, m4.compose(at, q, size.set(s, s, s)));
    });
    m.instanceMatrix.needsUpdate = true;
    requestAnimationFrame(tick);
  };
  tick();
}
function leafFinish() {
  if (G.finished) return;
  G.finished = true; SFX.engine(false);
  const def = LF.def, t = G.elapsed, md = LF.medal, medal = t <= md.gold ? 'gold' : t <= md.silver ? 'silver' : 'bronze';
  const tip = LEAF.medalBonus[medal], earned = def.pay + tip, c = leafCareer(), first = !c.done.includes(def.id);
  if (first) c.done.push(def.id);
  c.money += earned;
  leafSave(c);
  const best = twJson('leaf3d_best_' + def.id) || {}, newBest = !best[LF.tool] || t < best[LF.tool];
  if (newBest) { best[LF.tool] = Math.round(t * 10) / 10; try { localStorage.setItem('leaf3d_best_' + def.id, JSON.stringify(best)); } catch (e) {} }
  SFX.medal(medal);
  leafCheer(LF.sim.yard.tarp);
  const i = LEAF_YARDS.indexOf(def), nxt = LEAF_YARDS[i + 1], nextY = nxt && YARDS.find(y => y.id === nxt.id), money = twMoney();
  const canBlow = !c.owned.includes('blower');
  const medalCol = { gold: '#d9a400', silver: '#a9b0b8', bronze: '#b0703a' }, medalName = { gold: txt`Gold`, silver: txt`Silver`, bronze: txt`Bronze` };
  setTimeout(() => {
    if (TW.mode !== 'leaf' || !G.finished) return;
    const el = twCard(`<h1>${txt`Yard cleared!`}</h1>
      <table><tr><td>${twEsc(YARD.name)}</td><td>${dec(t.toFixed(1))}s${newBest && LF.best ? ' · ' + txt`new best` : ''}</td></tr>
      <tr><td><i class="medal" style="background:${medalCol[medal]}"></i>${medalName[medal]}</td><td>${medal === 'gold' ? '' : txt`gold under ${md.gold}s`}</td></tr>
      <tr><td>${txt`Pay`}${tip ? ' + ' + txt`tip` : ''}</td><td style="color:var(--green)">+$${earned}</td></tr>
      <tr><td>${txt`Wallet`}</td><td>$${money}</td></tr></table>
      ${canBlow ? `<p>${money >= LEAF.blowerPrice ? txt`You can afford the leaf blower now.` : txt`Saving for the leaf blower: $${money} of $${LEAF.blowerPrice}.`}</p>` : ''}
            <div class="btns">${canBlow && money >= LEAF.blowerPrice ? `<button class="big" data-buyb>${txt`Buy the leaf blower · $${LEAF.blowerPrice}`}</button>` : nextY ? `<button class="big" data-next>${txt`Next: ${nextY.name}`} ▶</button>` : `<button class="big" data-again>${txt`Again`} ▶</button>`}
      ${nextY && !(canBlow && money >= LEAF.blowerPrice) ? `<button data-again>${txt`Again`}</button>` : ''}<button data-town>${W3_ONLY ? txt`Customers` : txt`Back to town`}</button></div>`, () => enterTown('leaf'));
    const on = (sel, fn) => { const b = el.querySelector(sel); if (b) b.addEventListener('click', fn); };
    on('[data-next]', () => { twCloseCard(); leafStart(nxt.id); });
    on('[data-again]', () => { twCloseCard(); leafStart(def.id); });
    on('[data-town]', () => { twCloseCard(); enterTown('leaf'); });
    on('[data-buyb]', () => { leafBuyBlower(); SFX.medal('gold'); twCloseCard(); enterTown('leaf'); leafCard(); });
  }, 1700);
}

// ---------------------------------------------------------------------
//  Joining it to Grass Routes: the game's own functions step aside while you are in town or raking
// ---------------------------------------------------------------------
{
  const _update = update, _camera = updateCamera, _mini = drawMini, _finish = finish, _newRun = newRun, _hub = showHub, _title = showTitle, _save = saveRun, _autumn = autumnNow;
  update = function (dt) { return TW.mode === 'town' ? townUpdate(dt) : TW.mode === 'leaf' ? (G.finished ? updateFading(dt) : leafUpdate(dt)) : _update(dt); };
  updateCamera = function (dt, snap) { return TW.mode === 'town' && TW.truck ? townCamera(dt, snap) : _camera(dt, snap); };
  drawMini = function () { if (!TW.mode) _mini(); };
  finish = function (r) { if (TW.mode === 'town') { if (TW.near && !twCardOpen()) twOpenSite(TW.near); return; } if (TW.mode === 'leaf') return; return _finish(r); };
  newRun = function () { if (TW.mode === 'town') return; if (TW.mode === 'leaf') { twCloseCard(); return leafStart(LF.def.id); } return _newRun(); };
  showHub = function () {
    if (TW.mode === 'town') return twJobs();
    if (TW.mode === 'leaf') { twCloseCard(); return enterTown('leaf'); }
    _hub();
    const b = $('hub').querySelector('[data-menu]'); if (b) b.textContent = '← ' + txt`Town`;
  };
  // Grass Routes' own title menu is not used in the town: "Menu" goes back to the street
  showTitle = function (page = 'main') { if (page === 'main') return enterTown('grass'); return _title(page); };
  saveRun = function () { if (!TW.mode) _save(); };
  autumnNow = function (y) { return LF.autumn ? 1 : _autumn(y); };
}
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && twCardOpen()) { e.stopPropagation(); if (!W3_ONLY || TW.mode === 'leaf') twCloseCard(true); }
  else if (TW.mode === 'town' && (e.code === 'Space') && TW.near && !twCardOpen()) twOpenSite(TW.near);
}, true);
// sound (and full screen on phones) may only start after a tap or a key press
{
  const EV = ['pointerdown', 'pointerup', 'touchend', 'keydown'];
  const wake = () => { if (SFX.ctx && SFX.ctx.state === 'running') { EV.forEach(n => window.removeEventListener(n, wake, true)); return; } if (!TW.frame) SFX.init(); };
  EV.forEach(n => window.addEventListener(n, wake, true));
}
window.__town = { TW, LF, LEAF, enterTown, leafStart, twOpenSite, twSite, twFrame, twFrameClose, twJobs, leafCard, get sim() { return LF.sim; }, get autumn() { return AUTUMN; }, step: (dt) => update(dt), stats: () => { const i = renderer.info; i.autoReset = false; i.reset(); renderer.render(scene, camera); const r = { calls: i.render.calls, tris: i.render.triangles, q: qLevel }; i.autoReset = true; return r; }, get career() { return career; } };   // for testing
// start in town (unless the page came back in the middle of a lawn)
if (W3_ONLY) { document.title = 'Leaf Me Alone'; leafMenu(); }
else if (G.inHub) {
  let back = null; try { back = sessionStorage.getItem('town_back'); sessionStorage.removeItem('town_back'); } catch (e) {}
  enterTown(back || undefined);                          // (coming back from Snow Way Out: the truck is up by the pond)
  const hello = W3_first && !twJson('town_welcomed');     // once, not on every visit until the first lawn is mown
  if (hello) try { localStorage.setItem('town_welcomed', '1'); } catch (e) {}
  if (hello) twCard(`<h1>${txt`Welcome to Odd Jobs Town`}</h1><p>${txt`Every sign in town is a little game of its own. New here? Start by mowing Grandpa's lawn.`}</p>
    <p>${isPhone ? txt`Hold GO and drag the pad to steer. REV backs up.` : txt`Arrow keys or WASD to drive. Enter opens the job you are parked at.`}</p>
    <div class="btns"><button class="big" data-first>${txt`Mow Grandpa's lawn`} ▶</button><button data-ok>${txt`Drive around`}</button><button data-jobs>${txt`Show me the jobs`}</button></div>`);
  $('twCard').querySelector('[data-first]')?.addEventListener('click', () => { twCloseCard(); TW.lastLot = 'at_grandpa'; lotMow('grandpa'); });
  const ok = $('twCard').querySelector('[data-ok]'), jb = $('twCard').querySelector('[data-jobs]');
  if (ok) ok.addEventListener('click', () => { twCloseCard(); note(txt`Follow the yellow arrows to your first job.`); });
  if (jb) jb.addEventListener('click', twJobs);
}
