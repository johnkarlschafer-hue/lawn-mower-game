// A copy of kit/grownups.js from the game-kit repo (change it there first, then copy it here again).
// "For grown-ups": a small page behind a parent gate, with the link to John's Ko-fi page (an optional coffee).
// Children play these games, so the link is never on a results card, never during play, and never one tap away:
//   menu -> small grey "For grown-ups" -> a sum written in words -> only then the Ko-fi link.
// One wrong answer goes back to the menu, and every visit asks a new sum. Nothing in a game changes if someone pays.
//
// In a menu, as the last button (nothing is added where a game site does not allow the link, see portal.js):
//   KIT.grownUps(() => this.showMenu())
// A game's own words and mug picture: config.support = { line, mug, art }. config.support = null switches it off.
// This file needs nothing from the rest of the kit, so the town map uses a copy of it too.

export const KOFI = 'https://ko-fi.com/johnschafer';

const TENS = { 2: 'twenty', 3: 'thirty' }, ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const TEENS = ['ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
export const inWords = (n) => n < 10 ? ONES[n] : n < 20 ? TEENS[n - 10] : TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '');

// a sum a grown-up can do in their head and a young child cannot: 13 to 29 times 6 to 9, in words, never a round number
export function makeQuestion(rnd = Math.random) {
  let a;
  do a = 13 + Math.floor(rnd() * 17); while (a % 10 === 0);
  const b = 6 + Math.floor(rnd() * 4);
  return { text: `${inWords(a)} times ${inWords(b)}`, answer: a * b };
}

// the mug, drawn in code. mug = its colour; art = a small drawing on its side (SVG, inside 24 x 24)
const HEART = '<path d="M12 20C4 14 3 10 5 7c2-3 6-2 7 1 1-3 5-4 7-1 2 3 1 7-7 13z" fill="#fffdf6"/>';
const mugSvg = (mug = '#b5532a', art = HEART) => `<svg class="gu-mug" viewBox="0 0 90 84" aria-hidden="true">
  <path d="M30 20c-5-6 5-9 0-16M46 20c-5-6 5-9 0-16" fill="none" stroke="#9a9184" stroke-width="3" stroke-linecap="round"/>
  <path d="M64 38h8a11 11 0 0 1 0 24h-9" fill="none" stroke="#26323a" stroke-width="9"/><path d="M64 38h8a11 11 0 0 1 0 24h-9" fill="none" stroke="${mug}" stroke-width="4"/>
  <path d="M12 28h54v36a14 14 0 0 1-14 14H26a14 14 0 0 1-14-14z" fill="${mug}" stroke="#26323a" stroke-width="3" stroke-linejoin="round"/>
  <ellipse cx="39" cy="28" rx="27" ry="5" fill="#5a3a26" stroke="#26323a" stroke-width="3"/><g transform="translate(25 40) scale(1.18)">${art}</g></svg>`;

// show = puts a card on the screen and returns it: show({ title, html, back }) (back = what its Back button does)
export function openGrownUps({ show, back, say = () => {}, track = () => {}, support = {} }) {
  const q = makeQuestion();
  let typed = '';
  const leave = () => { window.removeEventListener('keydown', onKey, true); back(); };
  const keys = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(n => `<button type="button" class="kit-btn gu-key" data-n="${n}">${n}</button>`).join('');
  const card = show({
    title: 'For grown-ups', back: leave,
    html: `<p class="gu-ask">To open this page, what is <b>${q.text}</b>?</p><output class="gu-answer" aria-live="polite">&nbsp;</output>
      <div class="gu-keys">${keys}<button type="button" class="kit-btn gu-key" data-n="x">Clear</button><button type="button" class="kit-btn gu-key gu-ok" data-n="ok">OK</button></div>`
  });
  const out = card.querySelector('.gu-answer');
  if (!matchMedia('(pointer: coarse)').matches) card.querySelector('.gu-ok').focus({ preventScroll: true });
  const press = (k) => {
    if (k === 'ok') {
      if (!typed) return;
      if (+typed !== q.answer) { say('That is not it.'); leave(); return; }
      window.removeEventListener('keydown', onKey, true);
      track('grownups-open'); page(); return;
    }
    typed = k === 'x' ? '' : k === 'back' ? typed.slice(0, -1) : (typed + k).slice(0, 4);
    out.textContent = typed || '\u00a0';
  };
  function onKey(e) {
    if (!out.getClientRects().length) { window.removeEventListener('keydown', onKey, true); return; }
    const k = /^[0-9]$/.test(e.key) ? e.key : e.key === 'Backspace' ? 'back' : '';
    if (!k) return;
    e.preventDefault(); e.stopPropagation(); press(k);
    card.querySelector('.gu-ok').focus();                   // so Enter answers, whatever was pressed last
  }
  window.addEventListener('keydown', onKey, true);
  card.querySelectorAll('.gu-key').forEach(b => b.addEventListener('click', () => press(b.dataset.n)));

  function page() {
    const c = show({
      title: 'For grown-ups', back,
      html: `<div class="gu-page">${mugSvg(support.mug, support.art)}<div><p>${support.line || 'If your family enjoys this game, you can buy its maker a coffee.'}</p>
        <p class="gu-small">It is real money, paid on the Ko-fi website, and completely optional. Nothing in the game changes either way. Made by John Schafer.</p></div></div>
        <a class="kit-btn gu-link" href="${KOFI}" target="_blank" rel="noopener">Buy John a coffee on Ko-fi</a>`
    });
    c.querySelector('.gu-link').addEventListener('click', () => track('coffee-link'));
  }
}
