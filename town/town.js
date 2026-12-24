// Odd Jobs Town: the bridge every game page loads first (before its own scripts), so all the games share
// ONE wallet. The games are not changed: this file watches what each game saves and keeps the wallet in step.
//   Games with their own money (Grass Routes, Leaf Me Alone): their saved money IS the wallet. When a game
//   page opens, its saved money is set to the wallet; every time the game saves, the change goes to the wallet.
//   Games without money (Pane Relief, Bale Out): every finished job (a score saved) pays into the wallet.
// The town map (index.html at the top) reads and spends the same wallet in its tool shop.
// Saved in localStorage key 'town_wallet': { money, log: [[game, amount, what], ...] }.
(function () {
  const LS = window.localStorage, rawGet = Storage.prototype.getItem, rawSet = Storage.prototype.setItem;
  const get = (k) => { try { return rawGet.call(LS, k); } catch (e) { return null; } };
  const set = (k, v) => { try { rawSet.call(LS, k, v); } catch (e) {} };
  const json = (k) => { try { return JSON.parse(get(k)); } catch (e) { return null; } };

  // ---- the games the town knows. home = the page that opens the game; key = where it keeps its money ----
  const GAMES = {
    grass: { name: 'Grass Routes', home: 'games/grass-routes/index.html', money: 'lmg3d_career' },
    leaf:  { name: 'Leaf Me Alone', home: 'games/leaf-me-alone/index.html', money: 'leafme_career' },
    dough: { name: 'Dough Nut', home: 'games/dough-nut/index.html', money: 'doughnut_career' },
    weed:  { name: 'Weed It and Reap', home: 'games/weed-it-and-reap/index.html', money: 'weedit_career' },
    tide:  { name: 'Tide and Seek', home: 'games/tide-and-seek/index.html', scores: 'tideseek_scores_',
             pay: (first) => first ? 25 : 10 },                          // a beach: $25 the first time, $10 again
    pane:  { name: 'Pane Relief', home: 'games/pane-relief/index.html', scores: 'panerelief_scores_',
             pay: (first) => first ? 35 : 15 },                          // a window job: $35 the first time, $15 again
    bale:  { name: 'Bale Out', home: 'games/bale-out/index.html', scores: 'baleout_scores_',
             pay: (first, e) => (first ? 20 : 8) + 3 * ((e && e.bales) || 0) }   // a delivery: $20 / $8 + $3 a bale
  };

  const W = Object.assign({ money: 0, log: [], seen: {}, earned: {} }, json('town_wallet') || {});
  const save = () => set('town_wallet', JSON.stringify(W));
  // In the 3D town a 2D game runs in a frame on top of the town page, so two pages hold the wallet at once.
  // Each one reads the saved wallet again before it changes it, so neither overwrites the other's pay.
  const fresh = () => { const s = json('town_wallet'); if (s) { W.money = s.money || 0; W.log = s.log || []; W.seen = s.seen || {}; W.earned = s.earned || {}; } };
  const framed = (() => { try { return window.parent !== window; } catch (e) { return true; } })();
  const note = (game, amount, what) => {
    if (!amount) return;
    if (amount > 0 && what !== 'start money') W.earned[game] = (W.earned[game] || 0) + amount;   // (the town's daily jobs watch this)
    const last = W.log[0];
    if (what === 'coins on the road' && last && last[0] === game && last[2] === what) { last[1] += amount; return; }   // (one line, not fourteen)
    W.log.unshift([game, amount, what || '']); W.log.length = Math.min(W.log.length, 12);
  };

  // which game is this page? (games/<folder>/...)
  // (the 3D town page is Grass Routes itself: it says so with window.__TOWN_HERE)
  const here = window.__TOWN_HERE || Object.keys(GAMES).find(id => location.pathname.includes('/' + GAMES[id].home.split('/')[1] + '/')) || null;

  // ---- a game with its own money: start it with the wallet's money, then follow its saves ----
  const g = here && GAMES[here];
  if (g && g.money) {
    const c = json(g.money);
    if (c && typeof c.money === 'number') { c.money = W.money; set(g.money, JSON.stringify(c)); W.seen[g.money] = W.money; }
    else if (here !== 'grass') { set(g.money, JSON.stringify({ money: W.money })); W.seen[g.money] = W.money; }   // (the game fills in the rest itself)
    else delete W.seen[g.money];        // a brand-new Grass Routes business: its first save sets the starting point
    save();
  }

  // every save of every game passes through here
  Storage.prototype.setItem = function (k, v) {
    const before = this === LS && here ? rawGet.call(this, k) : null;
    rawSet.call(this, k, v);
    if (this !== LS || !here) return;
    try {
      fresh();
      if (g.money && k === g.money) {
        const m = (JSON.parse(v) || {}).money;
        if (typeof m !== 'number') return;
        if (k in W.seen) { const d = m - W.seen[k]; W.money += d; note(here, d, d > 0 ? 'pay' : 'bought'); }
        else if (m > W.money) { note(here, m - W.money, 'start money'); W.money = m; }   // (only if TOWN.startMoney was not used)
        W.seen[k] = m; save(); bump();
        // the saved copy always holds the wallet (the game's screen catches up the next time it opens)
        if (W.money !== m) { const c = JSON.parse(v); c.money = W.money; rawSet.call(this, k, JSON.stringify(c)); }
      } else if (g.scores && k.startsWith(g.scores)) {
        const level = k.slice(g.scores.length), firstKey = here + ':' + level;
        const old = (JSON.parse(before) || []).map(e => JSON.stringify(e));
        const entry = (JSON.parse(v) || []).find(e => !old.includes(JSON.stringify(e))) || null;   // the run just saved
        const first = !W.seen[firstKey];
        const pay = g.pay(first, entry);
        W.seen[firstKey] = 1; W.money += pay; note(here, pay, first ? 'first ' + level : level); save();
        toast(g.name + ' paid $' + pay + ' into your town wallet');
        bump();
      }
    } catch (e) {}
  };

  // ---- the little "Town" tab in every game, and the wallet toasts ----
  let tab = null;
  function bump() { if (tab) tab.querySelector('b').textContent = '$' + W.money; }
  function toast(text) {
    const t = document.createElement('div');
    t.className = 'town-toast'; t.textContent = text;
    document.body.appendChild(t);
    setTimeout(() => t.classList.add('go'), 3200); setTimeout(() => t.remove(), 4000);
  }
  function addTab() {
    if (!here || tab) return;
    const css = document.createElement('style');
    css.textContent = `
      .town-tab { position: fixed; left: 0; top: 42%; z-index: 2147483000; display: flex; flex-direction: column;
        align-items: center; gap: 2px; padding: 9px 7px 9px 5px; border: 2px solid #2b2a26; border-left: 0;
        border-radius: 0 10px 10px 0; background: #f4ecd8; color: #2b2a26; font: 600 13px/1.1 'Barlow Semi Condensed', system-ui, sans-serif;
        box-shadow: 2px 2px 0 rgba(0,0,0,.25); cursor: pointer; -webkit-tap-highlight-color: transparent; }
      .town-tab b { font-weight: 800; font-size: 12px; color: #2f6b2f; }
      .town-tab:active { transform: translateX(-2px); }
      .town-toast { position: fixed; left: 50%; bottom: 14px; transform: translateX(-50%); z-index: 2147483001;
        background: #f4ecd8; color: #2b2a26; border: 2px solid #2b2a26; border-radius: 8px; padding: 7px 14px;
        font: 600 15px/1.2 'Barlow Semi Condensed', system-ui, sans-serif; box-shadow: 2px 2px 0 rgba(0,0,0,.25);
        transition: opacity .6s, transform .6s; pointer-events: none; }
      .town-toast.go { opacity: 0; transform: translate(-50%, 10px); }`;
    document.head.appendChild(css);
    tab = document.createElement('button');
    tab.className = 'town-tab'; tab.title = 'Back to Odd Jobs Town';
    tab.innerHTML = '<svg width="20" height="18" viewBox="0 0 20 18" aria-hidden="true"><path d="M2 9 L10 2 L18 9 M4.5 7.5 V16 H15.5 V7.5" fill="none" stroke="#2b2a26" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path d="M8.5 16 V11.5 H11.5 V16" fill="none" stroke="#2b2a26" stroke-width="1.6"/></svg><span>Town</span><b></b>';
    tab.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      if (framed) { try { window.parent.postMessage({ town: 'home' }, '*'); return; } catch (err) {} }
      location.href = '../../index.html';
    });
    tab.addEventListener('pointerdown', (e) => e.stopPropagation());
    tab.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
    document.body.appendChild(tab); bump();
  }
  if (here && !window.__TOWN_HERE) (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', addTab) : addTab());

  // ---- for the town map ----
  window.TOWN = {
    GAMES, wallet: W, save, json, set, note, fresh,
    spend(n, game, what) { fresh(); if (W.money < n) return false; W.money -= n; note(game, -n, what); save(); return true; },
    earn(n, game, what) { fresh(); W.money += n; note(game, n, what); save(); return W.money; },
    // the page that holds a money game in memory (the 3D town holds Grass Routes) took the wallet's money as its own
    adopt(id) { const k = GAMES[id].money; if (k) { W.seen[k] = W.money; save(); } },
    // a brand-new business starts with the wallet's money (at least the game's own start money, n).
    // build.py makes Grass Routes' newCareer() call this, so its money counter matches the wallet from the first visit.
    startMoney(n) {
      fresh();
      if (W.money < n) { note(here, n - W.money, 'start money'); W.money = n; }
      if (g && g.money) W.seen[g.money] = W.money;
      save(); return W.money;
    },
    // keep a game's own saved money equal to the wallet after the town changed it
    syncGame(id) { const k = GAMES[id].money, c = k && json(k); if (c && typeof c.money === 'number') { c.money = W.money; set(k, JSON.stringify(c)); W.seen[k] = W.money; save(); } }
  };
  window.__PORTAL = window.__PORTAL || 'town';
})();
