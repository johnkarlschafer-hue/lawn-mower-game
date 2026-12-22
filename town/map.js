// Odd Jobs Town: the town map, the job cards and the tool shop.
// The map is drawn here in code (one SVG, 1600 x 900 units). Four parts of town are games; the snowy corner is
// the winter update. TOWN (town.js) holds the shared wallet; each game's own save is read for its progress.
import { openGrownUps } from './grownups.js';
const T = window.TOWN, W = T.wallet;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---- seeded random, so the trees and leaves land in the same places every time ----
function seeded(n) { return () => { n = (n * 16807) % 2147483647; return (n - 1) / 2147483646; }; }
const R = seeded(20261222), rr = (a, b) => a + R() * (b - a), pick = (a) => a[Math.floor(R() * a.length)];

// ---- how far you are in each game (read from the games' own saves) ----
const countKeys = (prefix) => { let n = 0; try { for (let i = 0; i < localStorage.length; i++) if (localStorage.key(i).startsWith(prefix)) n++; } catch (e) {} return n; };
const MOWERS = [   // Grass Routes' shop (copied from MOWERS in index-3d.html: id, name, price, tank)
  { id: 'walk36', name: 'Badgerline Pro 36', what: '36" walk-behind', price: 180, tank: 2.5 },
  { id: 'walk48', name: 'Badgerline Pro 48', what: '48" walk-behind', price: 600, tank: 3.4 },
  { id: 'tractor42', name: 'Meadowfield LT42', what: '42" lawn tractor', price: 1400, tank: 4 },
  { id: 'standon48', name: 'Ironhorn S48', what: '48" stand-on', price: 3200, tank: 6 },
  { id: 'zt54', name: 'Kestrel Z54', what: '54" zero-turn', price: 5500, tank: 8 },
  { id: 'zt61', name: 'Kestrel Z61', what: '61" zero-turn, from summer 3', price: 8400, tank: 10, summer: 3 }
];
const mowerName = (id) => id === 'walk30' ? "Dad's 30\" mower" : (MOWERS.find(m => m.id === id) || { name: id }).name;

const INFO = {
  grass: () => { const c = T.json('lmg3d_career'); return {
    title: 'Grass Routes', go: 'Go mowing', area: 'The lawns',
    what: 'Mow the neighbors\' lawns in long straight stripes, with little overlap and gas left.',
    rows: c ? [['Lawns mowed', c.jobsDone || 0], ['Your mower', mowerName(c.mower)], ['Summer', c.summer || 1]] : [['Lawns mowed', 'none yet: Grandpa is waiting']],
    sub: c ? `${c.jobsDone || 0} lawns mowed` : 'start here' }; },
  pane: () => { const n = countKeys('panerelief_scores_'); return {
    title: 'Pane Relief', go: 'Clean windows', area: 'Main Street',
    what: 'Squeegee the shop windows. Dirty water drips onto clean glass, so wipe from the top.',
    rows: [['Buildings cleaned', `${n} of 6`], ['Pays into the wallet', '$35 a new building, $15 again']],
    sub: `${n} of 6 buildings` }; },
  leaf: () => { const c = T.json('leafme_career') || {}; const done = (c.done || []).length; return {
    title: 'Leaf Me Alone', go: 'Clear leaves', area: 'Maple Lane',
    what: 'Rake the autumn leaves onto the tarp, then buy a leaf blower. Gusts of wind scatter them again.',
    rows: [['Yards cleared', `${done} of 11`], ['Tool', (c.owned || []).includes('blower') ? 'Leaf blower' : 'Rake']],
    sub: `${done} of 11 yards` }; },
  bale: () => { const n = countKeys('baleout_scores_'); return {
    title: 'Bale Out', go: 'Haul hay', area: 'Hillside Farm',
    what: 'Stack the hay bales on the trailer and drive them to the barn without losing the load.',
    rows: [['Fields delivered', `${n} of 8`], ['Pays into the wallet', '$20 a new field, $8 again, +$3 a bale']],
    sub: `${n} of 8 fields` }; },
  snow: () => ({
    title: 'Snow Way Out', area: 'Frozen Pond', locked: true,
    what: 'Plow the driveways and push the snow onto the lawns, then shovel the edges. Nine jobs, from Grandpa\'s yard to the skating pond.',
    rows: [], sub: 'winter update' })
};

// ---- drawing ----
// sideways (the normal way to hold it): the map fills the screen; upright: the whole map, small, over the "turn sideways" note
const upright = matchMedia('(orientation: portrait)');
upright.addEventListener?.('change', () => draw());
const S = [];   // svg pieces
const tree = (x, y, r, cols, snow) => {
  let s = `<ellipse cx="${x + r * .35}" cy="${y + r * .45}" rx="${r * 1.05}" ry="${r * .8}" fill="rgba(30,50,20,.28)"/>`;
  for (let i = 0; i < 5; i++) s += `<circle cx="${x + rr(-r, r) * .45}" cy="${y + rr(-r, r) * .4}" r="${r * rr(.55, .8)}" fill="${pick(cols)}"/>`;
  s += `<circle cx="${x - r * .25}" cy="${y - r * .3}" r="${r * .32}" fill="rgba(255,255,230,.18)"/>`;
  return s;
};
const fir = (x, y, h) => `<ellipse cx="${x + 8}" cy="${y + 4}" rx="${h * .35}" ry="${h * .12}" fill="rgba(70,100,140,.25)"/>
  <path d="M${x} ${y - h} L${x + h * .32} ${y} L${x - h * .32} ${y}Z" fill="#2f5a3e"/>
  <path d="M${x} ${y - h} L${x + h * .16} ${y - h * .5} L${x - h * .16} ${y - h * .5}Z" fill="#f4f8fb"/>`;
const roof = (x, y, w, h, a, b) => `<rect x="${x + 6}" y="${y + 8}" width="${w}" height="${h}" fill="rgba(0,0,0,.22)"/>
  <rect x="${x}" y="${y}" width="${w}" height="${h / 2}" fill="${a}"/><rect x="${x}" y="${y + h / 2}" width="${w}" height="${h / 2}" fill="${b}"/>
  <line x1="${x}" y1="${y + h / 2}" x2="${x + w}" y2="${y + h / 2}" stroke="rgba(0,0,0,.25)" stroke-width="2"/>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#2b2a26" stroke-width="2"/>`;

function grassPattern() {
  return `<defs>
    <pattern id="turf" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="40" fill="#7fae4e"/>
      <path d="M6 10l2-5 2 5M26 30l2-5 2 5M30 8l1.5-4 1.5 4M12 32l1.5-4 1.5 4" stroke="#6f9c42" stroke-width="1.6" fill="none"/></pattern>
    <pattern id="mown" width="44" height="10" patternUnits="userSpaceOnUse"><rect width="22" height="10" fill="#8fc45d"/><rect x="22" width="22" height="10" fill="#7bb04b"/></pattern>
    <pattern id="tall" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="16" height="16" fill="#6c9a40"/>
      <path d="M3 13l2-7 2 7M10 9l2-6 2 6" stroke="#5c8a36" stroke-width="1.4" fill="none"/></pattern>
    <pattern id="field" width="30" height="30" patternUnits="userSpaceOnUse"><rect width="30" height="30" fill="#e2c26a"/><rect y="0" width="30" height="6" fill="#d4b15a"/></pattern>
    <pattern id="snowp" width="60" height="60" patternUnits="userSpaceOnUse"><rect width="60" height="60" fill="#eef3f7"/><path d="M5 40 q15 -8 30 0" stroke="#d7e2ec" stroke-width="3" fill="none"/></pattern>
  </defs>`;
}

function street() {
  let s = `<rect x="0" y="404" width="1600" height="112" fill="#d9d3c4"/><rect x="754" y="0" width="102" height="900" fill="#d9d3c4"/>
    <rect x="0" y="420" width="1600" height="80" fill="#5d5d61"/><rect x="770" y="0" width="70" height="900" fill="#5d5d61"/>`;
  for (let x = 20; x < 1600; x += 70) if (x < 740 || x > 860) s += `<rect x="${x}" y="457" width="38" height="6" fill="#e8c547"/>`;
  for (let y = 20; y < 900; y += 70) if (y < 400 || y > 520) s += `<rect x="802" y="${y}" width="6" height="38" fill="#e8c547"/>`;
  for (let i = 0; i < 6; i++) s += `<rect x="${776 + i * 11}" y="410" width="6" height="8" fill="#f4f1e8"/><rect x="${776 + i * 11}" y="502" width="6" height="8" fill="#f4f1e8"/>`;
  return s;
}

function lawns() {   // three houses: one mown in stripes, one half done with the mower on it, one long and waiting
  let s = '';
  for (let i = 0; i < 9; i++) s += tree(30 + i * 82 + rr(-10, 10), 46 + rr(-8, 14), rr(28, 38), ['#4f7f35', '#5b8c3a', '#466f2f']);
  s += `<path d="M0 104 H740" stroke="#f4f1e8" stroke-width="4" stroke-dasharray="3 6"/>`;
  const lots = [[14, 'mown', '#9a4b3b', '#b25d4a'], [262, 'half', '#56606b', '#6b7681'], [510, 'tall', '#3f5f85', '#557599']];
  lots.forEach(([x, kind], i) => {
    s += `<rect x="${x}" y="112" width="232" height="292" fill="url(#${kind === 'tall' ? 'tall' : kind === 'mown' ? 'mown' : 'tall'})"/>`;
    if (kind === 'half') s += `<rect x="${x}" y="230" width="232" height="174" fill="url(#mown)"/>
      <g transform="translate(${x + 120} 236)"><rect x="-17" y="-9" width="34" height="18" rx="4" fill="#8c2f39" stroke="#2b2a26" stroke-width="2"/>
      <rect x="-6" y="-14" width="12" height="7" fill="#c9c4b8" stroke="#2b2a26" stroke-width="1.5"/><circle cx="0" cy="-24" r="7" fill="#e7b48f" stroke="#2b2a26" stroke-width="1.5"/>
      <path d="M-8 -28 q8 -8 16 0" fill="#d5402f"/></g>`;
    s += `<rect x="${x + 176}" y="200" width="44" height="204" fill="#c9c4b8"/>` + roof(x + 30, 136, 150, 84, lots[i][2], lots[i][3]);
    s += `<rect x="${x + 96}" y="220" width="12" height="184" fill="#d8d2c2"/>`;
    s += `<circle cx="${x + 18}" cy="${130}" r="9" fill="#c8546b"/><circle cx="${x + 30}" cy="${134}" r="8" fill="#e7b62e"/>`;
  });
  return s;
}

function mainStreet() {   // the shops of Pane Relief, seen from the street, with Sky Tower behind
  let s = `<rect x="856" y="0" width="744" height="404" fill="#9fb98a"/>`;
  s += `<rect x="1390" y="10" width="140" height="394" fill="#6d8aa6" stroke="#2b2a26" stroke-width="2"/>`;
  for (let y = 26; y < 380; y += 30) for (let x = 1402; x < 1520; x += 30) s += `<rect x="${x}" y="${y}" width="22" height="22" fill="#bfe3f2"/><path d="M${x + 3} ${y + 15} l10 -11" stroke="#fff" stroke-width="2.5" opacity=".8"/>`;
  const shops = [
    [868, 130, 200, '#f1ece0', '#7a5b3a', 'Cottage', 3], [1004, 140, 250, '#a9533f', '#3e6b8a', 'Corner Shop', 2],
    [1150, 128, 220, '#efb8a8', '#e0809b', 'Ice Cream', 2], [1284, 104, 280, '#cfc6b0', '#4d5a64', 'Old Bank', 2],
    [1536, 64, 330, '#8aa3b8', '#2b2a26', 'Hotel', 2]
  ];
  shops.forEach(([x, w, h, wall, awn, name, cols]) => {
    const top = 404 - h;
    s += `<rect x="${x}" y="${top}" width="${w}" height="${h}" fill="${wall}" stroke="#2b2a26" stroke-width="2"/>`;
    s += `<rect x="${x - 4}" y="${top - 10}" width="${w + 8}" height="12" fill="#4a4640" stroke="#2b2a26" stroke-width="2"/>`;
    const ww = (w - 18 - (cols - 1) * 10) / cols;
    for (let row = top + 22; row < 404 - 110; row += 58) for (let c = 0; c < cols; c++) {
      const wx = x + 9 + c * (ww + 10);
      s += `<rect x="${wx}" y="${row}" width="${ww}" height="40" fill="#bfe3f2" stroke="#2b2a26" stroke-width="2"/><path d="M${wx + 4} ${row + 30} l${Math.min(18, ww - 6)} -22" stroke="#fff" stroke-width="3" opacity=".85"/>`;
    }
    s += `<rect x="${x + 8}" y="${404 - 92}" width="${w - 16}" height="20" fill="#f4ecd8" stroke="#2b2a26" stroke-width="1.5"/>
      <text x="${x + w / 2}" y="${404 - 77}" text-anchor="middle" font-family="Barlow Semi Condensed" font-weight="800" font-size="14" fill="#2b2a26">${name}</text>`;
    for (let i = 0; i < w - 10; i += 16) s += `<path d="M${x + 5 + i} ${404 - 70} h16 v14 q-8 6 -16 0z" fill="${i / 16 % 2 ? '#f4ecd8' : awn}" stroke="#2b2a26" stroke-width="1"/>`;
    s += `<rect x="${x + 10}" y="${404 - 50}" width="${w * .48}" height="44" fill="#9ccbe0" stroke="#2b2a26" stroke-width="2"/><path d="M${x + 16} ${404 - 14} l26 -30" stroke="#fff" stroke-width="3" opacity=".8"/>
      <rect x="${x + w * .62}" y="${404 - 52}" width="${w * .26}" height="52" fill="#5a3d2a" stroke="#2b2a26" stroke-width="2"/>`;
  });
  // a smear of grime on one window, and a little window cleaner on a ladder
  s += `<ellipse cx="1060" cy="${404 - 250 + 38}" rx="22" ry="10" fill="rgba(110,90,60,.55)"/>
    <path d="M1108 404 L1124 250 M1128 404 L1144 250" stroke="#8a6a3a" stroke-width="4"/>${[0, 1, 2, 3, 4, 5].map(i => `<path d="M${1110 + i * 2.6} ${390 - i * 26} h20" stroke="#8a6a3a" stroke-width="3"/>`).join('')}
    <circle cx="1130" cy="262" r="8" fill="#e7b48f" stroke="#2b2a26" stroke-width="1.5"/><path d="M1123 258 q7 -9 14 0" fill="#3d6fb0"/>`;
  return s;
}

function mapleLane() {   // Leaf Me Alone: a big yard under autumn trees, leaves everywhere, a blue tarp
  let s = `<rect x="0" y="516" width="754" height="384" fill="url(#turf)"/>`;
  for (let i = 0; i < 260; i++) { const x = rr(10, 740), y = rr(530, 890); s += `<ellipse cx="${x}" cy="${y}" rx="5" ry="3" transform="rotate(${rr(0, 180)} ${x} ${y})" fill="${pick(['#e08a2e', '#c0452f', '#e8b83a', '#b8692a'])}"/>`; }
  s += roof(40, 700, 190, 120, '#7a4a3a', '#8e5a47') + `<rect x="230" y="740" width="200" height="40" fill="#c9c4b8"/>`;
  s += `<g transform="rotate(-4 520 760)"><rect x="440" y="712" width="150" height="96" fill="#3d6fb0" stroke="#2b2a26" stroke-width="2"/>`;
  for (const [x, y] of [[446, 718], [584, 718], [446, 802], [584, 802]]) s += `<circle cx="${x}" cy="${y}" r="3" fill="#d8dde3"/>`;
  for (let i = 0; i < 60; i++) { const x = rr(470, 560), y = rr(735, 790); s += `<ellipse cx="${x}" cy="${y}" rx="6" ry="3.5" transform="rotate(${rr(0, 180)} ${x} ${y})" fill="${pick(['#e08a2e', '#c0452f', '#e8b83a'])}"/>`; }
  s += `</g>`;
  for (const [x, y, r] of [[120, 600, 60], [330, 620, 54], [560, 600, 64], [690, 760, 50], [290, 860, 46], [640, 880, 40]]) s += tree(x, y, r, ['#d9822b', '#c0452f', '#e3a93a', '#b8542a']);
  s += `<g transform="translate(380 700)"><circle r="8" fill="#e7b48f" stroke="#2b2a26" stroke-width="1.5"/><path d="M-7 -4 q7 -9 14 0" fill="#2f6b2f"/>
    <path d="M6 6 L30 14" stroke="#2b2a26" stroke-width="5" stroke-linecap="round"/><path d="M30 14 l26 -10 l6 24 z" fill="rgba(255,255,255,.35)"/></g>`;
  return s;
}

function farm() {   // Bale Out: a golden field with bales, the red barn, a tractor and trailer on the track
  let s = `<rect x="856" y="516" width="520" height="384" fill="url(#turf)"/><rect x="880" y="610" width="300" height="276" fill="url(#field)" stroke="#b89a4a" stroke-width="2"/>`;
  for (let i = 0; i < 9; i++) { const x = 910 + (i % 3) * 95 + rr(-8, 8), y = 650 + Math.floor(i / 3) * 80 + rr(-6, 6);
    s += i % 2 ? `<circle cx="${x}" cy="${y}" r="17" fill="#d9b55a" stroke="#8f7232" stroke-width="2"/><path d="M${x} ${y} m-9 0 a9 9 0 1 0 9 -9" fill="none" stroke="#8f7232" stroke-width="1.6"/>`
      : `<rect x="${x - 20}" y="${y - 12}" width="40" height="24" fill="#e0c06a" stroke="#8f7232" stroke-width="2"/><path d="M${x - 8} ${y - 12} v24 M${x + 8} ${y - 12} v24" stroke="#8f7232" stroke-width="1.5"/>`; }
  s += `<path d="M1180 760 C1230 760 1230 640 1260 600" stroke="#b49b72" stroke-width="22" fill="none"/>`;
  s += `<rect x="1206" y="532" width="150" height="40" fill="#5a3b33" stroke="#2b2a26" stroke-width="2"/><rect x="1206" y="572" width="150" height="100" fill="#b8312f" stroke="#2b2a26" stroke-width="2"/>
    <rect x="1246" y="606" width="70" height="66" fill="#8a2422" stroke="#f4f1e8" stroke-width="4"/><path d="M1246 606 L1316 672 M1316 606 L1246 672" stroke="#f4f1e8" stroke-width="4"/>
    <rect x="1336" y="540" width="30" height="132" rx="14" fill="#c9c4b8" stroke="#2b2a26" stroke-width="2"/>`;
  s += `<g transform="translate(1190 800) rotate(-30)"><rect x="-46" y="-12" width="44" height="24" fill="#c9a24e" stroke="#2b2a26" stroke-width="2"/>
    <rect x="-42" y="-20" width="36" height="12" fill="#e0c06a" stroke="#8f7232" stroke-width="1.5"/><rect x="2" y="-11" width="30" height="22" rx="3" fill="#3f7d3a" stroke="#2b2a26" stroke-width="2"/>
    <rect x="18" y="-9" width="12" height="18" fill="#bfe3f2"/><circle cx="10" cy="-13" r="5" fill="#2b2a26"/><circle cx="10" cy="13" r="5" fill="#2b2a26"/></g>`;
  for (let x = 870; x < 1370; x += 26) s += `<path d="M${x} 600 v-12" stroke="#8a6a3a" stroke-width="3"/>`;
  s += `<path d="M866 594 H1196" stroke="#8a6a3a" stroke-width="2.5"/>`;
  for (const [x, y] of [[1300, 760], [1320, 790], [1280, 820]]) s += `<ellipse cx="${x}" cy="${y}" rx="13" ry="9" fill="#f4f1e8" stroke="#2b2a26" stroke-width="1.5"/><circle cx="${x + 12}" cy="${y - 3}" r="5" fill="#2b2a26"/>`;
  return s;
}

function frozenPond() {   // Snow Way Out, the winter update: still locked
  let s = `<rect x="1376" y="516" width="224" height="384" fill="url(#snowp)"/><ellipse cx="1490" cy="740" rx="92" ry="60" fill="#bcd9e8" stroke="#8fb3c8" stroke-width="3"/>
    <path d="M1440 720 q30 -14 60 4 M1470 770 q24 -10 50 2" stroke="#e6f2f8" stroke-width="3" fill="none"/>`;
  for (const [x, y, h] of [[1400, 590, 60], [1450, 580, 50], [1570, 600, 66], [1405, 860, 56], [1580, 860, 60], [1540, 590, 44]]) s += fir(x, y, h);
  s += `<rect x="1376" y="516" width="224" height="384" fill="rgba(60,70,90,.18)"/>`;
  return s;
}

const truck = `<g class="drive"><g transform="translate(0 438)"><rect x="0" y="0" width="64" height="30" rx="5" fill="#d5402f" stroke="#2b2a26" stroke-width="2"/>
  <rect x="40" y="4" width="16" height="22" fill="#bfe3f2" stroke="#2b2a26" stroke-width="1.5"/><rect x="4" y="5" width="30" height="20" fill="#a83226"/>
  <rect x="-40" y="3" width="36" height="24" fill="#6b7681" stroke="#2b2a26" stroke-width="2"/><rect x="-36" y="7" width="20" height="14" rx="3" fill="#8c2f39"/></g></g>`;

function sign(id, x, y, rot) {
  const info = INFO[id]();
  const w = Math.max(200, info.title.length * 17 + 70, (info.area + info.sub).length * 9.6 + 50);
  x = Math.min(x, 1592 - w / 2);                      // keep the sign on the map
  return `<g class="sign" transform="translate(${x} ${y}) rotate(${rot})" pointer-events="none">
    <rect x="${-w / 2 + 4}" y="-34" width="${w}" height="76" rx="4" fill="rgba(0,0,0,.25)"/>
    <rect x="${-w / 2}" y="-38" width="${w}" height="76" rx="4" fill="#f4ecd8" stroke="#2b2a26" stroke-width="2.5"/>
    <text y="-6" text-anchor="middle" font-size="36" fill="#2b2a26">${esc(info.title)}</text>
    <text class="sub" y="22" text-anchor="middle" font-size="21" fill="${info.locked ? '#b8312f' : '#6d675c'}">${esc(info.area + ' · ' + info.sub)}</text></g>`;
}

const PLACES = [   // id, the area that opens the card, the sign's spot
  ['grass', 'M0 0 H754 V404 H0Z', 420, 312, -2],
  ['pane', 'M856 0 H1600 V404 H856Z', 1160, 140, 2],
  ['leaf', 'M0 516 H754 V900 H0Z', 300, 572, 2],
  ['bale', 'M856 516 H1376 V900 H856Z', 1050, 560, -2],
  ['snow', 'M1376 516 H1600 V900 H1376Z', 1488, 660, 3]
];

function draw() {
  S.length = 0;
  S.push(grassPattern(), `<rect width="1600" height="900" fill="url(#turf)"/>`, lawns(), mainStreet(), mapleLane(), farm(), frozenPond(), street(), truck);
  for (const [id, d, x, y, rot] of PLACES) {
    const locked = INFO[id]().locked;
    S.push(`<g class="place${locked ? ' locked' : ''}" data-id="${id}" tabindex="0" role="button" aria-label="${esc(INFO[id]().title)}">
      <path d="${d}" fill="transparent"/><path class="glow" d="${d}"/></g>`);
  }
  for (const [id, , x, y, rot] of PLACES) {
    S.push(sign(id, x, y, rot));
    if (INFO[id]().locked) S.push(`<g transform="translate(${Math.min(x + 100, 1580)} ${y - 40})" pointer-events="none"><rect x="-13" y="-4" width="26" height="22" rx="3" fill="#6d675c" stroke="#2b2a26" stroke-width="2"/><path d="M-8 -4 v-7 a8 8 0 0 1 16 0 v7" fill="none" stroke="#2b2a26" stroke-width="3"/></g>`);
  }
  $('map').innerHTML = `<svg viewBox="0 0 1600 900" preserveAspectRatio="${upright.matches ? 'xMidYMin meet' : 'xMidYMid slice'}" xmlns="http://www.w3.org/2000/svg">
    <style>.drive{animation:drive 16s linear infinite}@keyframes drive{from{transform:translateX(-120px)}to{transform:translateX(1720px)}}</style>${S.join('')}</svg>`;
  $('map').querySelectorAll('.place').forEach(p => {
    p.addEventListener('click', () => openPlace(p.dataset.id));
    p.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPlace(p.dataset.id); } });
  });
}

// ---- the wallet in the corner ----
function showMoney() {
  const el = $('money'), before = +(sessionStorage.getItem('town_shown') || W.money);
  el.textContent = '$' + W.money;
  if (W.money !== before) { el.classList.remove('up'); void el.offsetWidth; el.classList.add('up'); }
  try { sessionStorage.setItem('town_shown', W.money); } catch (e) {}
}

// ---- cards ----
const card = $('card');
function openCard(html) {
  card.innerHTML = `<button class="close" aria-label="Close">&times;</button>` + html;
  card.hidden = false; $('hint').hidden = true;
  card.querySelector('.close').addEventListener('click', closeCard);
  const b = card.querySelector('.btn.go') || card.querySelector('.btn'); if (b) b.focus();
}
function closeCard() { card.hidden = true; $('hint').hidden = false; }
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeCard(); });

function openPlace(id) {
  const i = INFO[id]();
  const rows = i.rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');
  openCard(`<h2>${esc(i.title)}</h2><p class="what">${esc(i.what)}</p>${rows ? `<dl class="rows">${rows}</dl>` : ''}
    ${i.locked ? `<p class="soon">Comes to town in the winter update</p>` : `<p class="what">Your pay goes into the town wallet: <b>$${W.money}</b> now.</p>`}
    <div class="acts">${id === 'grass' || id === 'leaf' ? `<button class="btn" data-shop>Tool shop</button>` : ''}
    ${i.locked ? `<button class="btn" data-close>OK</button>` : `<button class="btn go" data-go="${id}">${esc(i.go)}</button>`}</div>`);
  card.querySelector('[data-go]')?.addEventListener('click', () => { location.href = T.GAMES[id].home; });
  card.querySelector('[data-close]')?.addEventListener('click', closeCard);
  card.querySelector('[data-shop]')?.addEventListener('click', openShop);
}

// ---- the tool shop: every game's machines, one wallet ----
function shopItems() {
  const g = T.json('lmg3d_career'), l = T.json('leafme_career') || { owned: ['rake'] };
  const grass = [{ id: 'blade', name: 'Sharp new blade', what: "Dad's mower walks 12% faster", price: 30, own: !!(g && g.upg && g.upg.blade) },
    ...MOWERS.map(m => ({ ...m, own: !!(g && g.owned.includes(m.id)), wait: m.summer && (!g || (g.summer || 1) < m.summer) ? 'summer ' + m.summer : '' }))];
  if (!g) grass.forEach(x => { x.wait = x.wait || 'mow a lawn first'; });
  return [
    ['Grass Routes', 'grass', grass],
    ['Leaf Me Alone', 'leaf', [{ id: 'blower', name: 'Leaf blower', what: 'blows leaves to the tarp, much faster than the rake', price: 40, own: (l.owned || []).includes('blower') }]],
    ['Pane Relief and Bale Out', null, []]
  ];
}
function buy(game, id) {
  const it = shopItems().find(s => s[1] === game)[2].find(x => x.id === id);
  if (!it || it.own || it.wait || !T.spend(it.price, game, it.name)) return;
  if (game === 'grass') {
    const c = T.json('lmg3d_career');
    if (id === 'blade') (c.upg = c.upg || {}).blade = true;
    else { c.owned.push(id); c.mower = id; (c.wearOf = c.wearOf || {})[id] = 0; c.tank = Math.min(c.tank, it.tank); }
    T.set('lmg3d_career', JSON.stringify(c)); T.syncGame('grass');
  } else if (game === 'leaf') {
    const c = Object.assign({ money: 0, owned: ['rake'], done: [], tool: 'rake' }, T.json('leafme_career') || {});
    c.owned.push('blower'); c.tool = 'blower'; T.set('leafme_career', JSON.stringify(c)); T.syncGame('leaf');
  }
  showMoney(); openShop();
}
function openShop() {
  const groups = shopItems().map(([title, game, items]) => `<h3>${esc(title)}</h3>` + (items.length ? items.map(it => `
    <div class="item"><div class="nm">${esc(it.name)}<small>${esc(it.what)}</small></div><div class="pr">$${it.price}</div>
    ${it.own ? `<div class="own">yours</div>` : it.wait ? `<div class="own" style="color:#6d675c">${esc(it.wait)}</div>`
      : `<button class="btn" data-buy="${game}:${it.id}" ${W.money < it.price ? 'disabled' : ''}>Buy</button>`}</div>`).join('')
    : `<p class="what">No tools to buy yet. Every job pays into the wallet.</p>`)).join('');
  const names = { grass: 'Grass Routes', leaf: 'Leaf Me Alone', pane: 'Pane Relief', bale: 'Bale Out' };
  const log = W.log.slice(0, 5).map(([g, n, what]) => `<li>${esc(names[g] || 'Town')}: <b class="${n < 0 ? 'minus' : ''}">${n < 0 ? '-' : '+'}$${Math.abs(n)}</b> ${esc(what)}</li>`).join('');
  openCard(`<div class="shop"><h2>Tool shop</h2><p class="what">One wallet for every job in town: <b>$${W.money}</b></p>${groups}
    ${log ? `<h3>Lately</h3><ul class="log">${log}</ul>` : ''}</div>`);
  card.querySelectorAll('[data-buy]').forEach(b => b.addEventListener('click', () => { const [g, id] = b.dataset.buy.split(':'); buy(g, id); }));
}
$('shopBtn').addEventListener('click', openShop);

draw(); showMoney();
if (location.hash && INFO[location.hash.slice(1)]) openPlace(location.hash.slice(1));

// ---- "For grown-ups": the optional coffee, behind a sum (grownups.js). Off in the Google Play copy: build.py --play ----
if (window.__COFFEE !== false) {
  const b = $('grownups'); b.hidden = false;
  b.addEventListener('click', () => openGrownUps({
    back: closeCard,
    show: ({ title, html }) => { openCard(`<h2>${title}</h2>` + html); return card; },
    say: (t) => { const h = $('hint'), was = h.textContent; h.textContent = t; setTimeout(() => { h.textContent = was; }, 1800); },
    support: { mug: '#b8312f', line: 'If your family likes it here, you can buy the maker of this town a coffee. Everyone in it works odd jobs.',
      art: '<path d="M2 12L12 3l10 9" fill="none" stroke="#f4ecd8" stroke-width="2.5" stroke-linejoin="round"/><path d="M5 11v10h14V11l-7-6z" fill="#f4ecd8"/><path d="M10 21v-6h4v6" fill="#b8312f"/>' }
  }));
}
