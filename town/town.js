// Odd Jobs Town: every game page loads this first. The town is only the map: each game keeps its own money and
// progress, exactly as it does on its own. All this file adds is a little "Town" tab to drive on to another game.
(function () {
  const GAMES = ['pane-relief', 'bale-out', 'tide-and-seek', 'dough-nut', 'weed-it-and-reap', 'snow-way-out'];
  const here = GAMES.find(id => location.pathname.includes('/' + id + '/')) || null;
  const es = (() => { try { return (localStorage.getItem('lmg3d_lang') || navigator.language || '').slice(0, 2).toLowerCase() === 'es'; } catch (e) { return false; } })();      // the same choice as in the games
  const framed = (() => { try { return window.parent !== window; } catch (e) { return true; } })();

  // ---- the little "Town" tab in every game, and the wallet toasts ----
  let tab = null;
  function addTab() {
    if (!here || tab) return;
    const css = document.createElement('style');
    css.textContent = `
      .town-tab { position: fixed; left: 0; top: 42%; z-index: 2147483000; display: flex; flex-direction: column;
        align-items: center; gap: 2px; padding: 9px 7px 9px 5px; border: 2px solid #2b2a26; border-left: 0;
        border-radius: 0 10px 10px 0; background: #f4ecd8; color: #2b2a26; font: 600 13px/1.1 'Barlow Semi Condensed', system-ui, sans-serif;
        box-shadow: 2px 2px 0 rgba(0,0,0,.25); cursor: pointer; -webkit-tap-highlight-color: transparent; }
      .town-tab:active { transform: translateX(-2px); }`;
    document.head.appendChild(css);
    tab = document.createElement('button');
    tab.className = 'town-tab'; tab.title = es ? 'Volver a Odd Jobs Town' : 'Back to Odd Jobs Town';
    tab.innerHTML = '<svg width="20" height="18" viewBox="0 0 20 18" aria-hidden="true"><path d="M2 9 L10 2 L18 9 M4.5 7.5 V16 H15.5 V7.5" fill="none" stroke="#2b2a26" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path d="M8.5 16 V11.5 H11.5 V16" fill="none" stroke="#2b2a26" stroke-width="1.6"/></svg><span>' + (es ? 'Pueblo' : 'Town') + '</span>';
    tab.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      if (framed) { try { window.parent.postMessage({ town: 'home' }, '*'); return; } catch (err) {} }
      location.href = '../../index.html';
    });
    tab.addEventListener('pointerdown', (e) => e.stopPropagation());
    tab.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
    document.body.appendChild(tab);
  }
  if (here) (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', addTab) : addTab());
  window.__PORTAL = window.__PORTAL || 'town';
})();
