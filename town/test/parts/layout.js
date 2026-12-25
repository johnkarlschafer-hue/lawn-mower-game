// Nothing off the screen and nothing on top of anything else, at the screen shapes phones really have.
const SIZES = [[844, 390], [844, 340], [667, 375], [667, 320], [932, 430], [1024, 768], [390, 844], [375, 560]];
exports.layout = async ({ phone, check }) => {
  for (const [w, h] of SIZES) {
    const g = await phone(w, h), { p } = g;
    await g.open(); await g.still();
    const look = async (n) => {
      await g.shot(`y-${n}`);
      const bad = await p.evaluate(() => {
        const W = innerWidth, H = innerHeight, out = [], card = !document.getElementById('twCard').classList.contains('hidden');
        const seen = (e) => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return r.width > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !e.closest('.hidden') && +s.opacity > 0.05; };
        const name = (b) => b.id || b.textContent.trim().slice(0, 18);
        for (const b of document.querySelectorAll('button, .pedal, #steerPad, #twGoal.show, #twMini')) {
          if (!seen(b) || (card && !b.closest('#twCard'))) continue;
          let sc = false; for (let a = b.parentElement; a && a !== document.body; a = a.parentElement) if (a.scrollHeight > a.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(a).overflowY)) sc = true;
          if (sc) continue;
          const r = b.getBoundingClientRect();
          if (r.right > W + 2 || r.bottom > H + 2 || r.left < -2 || r.top < -2) out.push('OFF ' + name(b));
          else for (const [fx, fy] of [[0.5, 0.5], [0.15, 0.5], [0.85, 0.5]]) {
            const e = document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy);
            if (e && e !== b && !b.contains(e)) { out.push('COVERED ' + name(b) + ' by ' + (e.id || e.className || e.tagName)); break; }
          }
        }
        return out;
      });
      check(!bad.length, `layout ${w}x${h} ${n}`, bad);
    };
    const tap = async (s) => { await g.tap(s); await g.step(3); };
    await look('welcome'); await tap('#twCard [data-ok]'); await g.step(30); await look('town');
    await tap('#twJobs'); await look('jobs'); await tap('#twCard [data-way="at_daniels"]'); await g.step(20); await look('arrows');
    await tap('#twJobs'); await tap('#twCard [data-site="at_grandpa"]'); await g.step(20); await look('door');
    await tap('#twCard [data-leaf]'); await g.step(20); await look('leaf'); await tap('#pauseBtn'); await look('leafpause'); await tap('#pTownBtn'); await g.step(10);
    for (const id of ['grass', 'pane']) { await tap('#twJobs'); await tap(`#twCard [data-site="${id}"]`); await look(`${id}card`); await p.evaluate(() => document.querySelector('#twCard .x')?.click()); await g.step(3); }
    await g.done('layout');
  }
};
