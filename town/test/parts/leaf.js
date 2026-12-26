// The leaf job: rake, pause, switch away, restart, finish, and the lawn job at the same door.
exports.leaf = async ({ phone, check }) => {
  for (const [w, h] of [[844, 390], [667, 320]]) {
    const g = await phone(w, h), { p, T } = g;
    await g.open(); await g.still(); await g.tap('#twCard [data-ok]');
    const paused = () => p.evaluate(() => document.body.classList.contains('paused'));
    const sim = () => p.evaluate(() => window.__town.sim && { tarped: window.__town.sim.tarped, n: window.__town.sim.n });
    const door = async () => { await g.tap('#twJobs'); await g.tap('#twCard [data-site="at_grandpa"]'); await g.tap('#twCard [data-leaf]'); await g.step(20); };
    await door(); await g.shot('l1-start');
    const pad = await g.center('#steerPad'), gas = await g.center('#gasBtn');
    const at = () => p.evaluate(() => [window.__game.G.mower.x, window.__game.G.mower.y]);
    const a = await at(); await T.down(1, pad.x, pad.y); await T.down(2, gas.x, gas.y); await g.step(60); await T.up(2); await T.up(1); await g.step(5); const b = await at();
    check(Math.hypot(a[0] - b[0], a[1] - b[1]) > 30, 'leaf: GO walks the kid', [a, b]);
    // the blower: stand still, swing from side to side with the left thumb only, and leaves move
    await p.evaluate(() => localStorage.setItem('leafme_career', JSON.stringify({ money: 0, owned: ['rake', 'blower'], tool: 'blower', done: [] })));
    await g.tap('#pauseBtn'); await g.tap('#pRestartBtn'); await g.step(5);
    check(await p.evaluate(() => document.getElementById('gasBtn').textContent) === 'WALK', 'leaf: the forward button says WALK');
    await p.evaluate(() => { const G = window.__game.G, s = window.__town.sim, T = s.yard.tarp; G.mower.rot = Math.atan2(T.y + T.h / 2 - G.mower.y, T.x + T.w / 2 - G.mower.x);
      for (let i = 0; i < 40; i++) { s.x[i] = G.mower.x + Math.cos(G.mower.rot) * (40 + i); s.y[i] = G.mower.y + Math.sin(G.mower.rot) * (40 + i); s.state[i] = 0; } });
    const was = await p.evaluate(() => ({ x: Array.from(window.__town.sim.x.slice(0, 40)), at: [window.__game.G.mower.x, window.__game.G.mower.y] }));
    await T.down(1, pad.x, pad.y); await T.move(1, pad.x + 12, pad.y); await g.step(4); await T.move(1, pad.x - 12, pad.y); await g.step(4); await T.move(1, pad.x, pad.y); await g.step(20);
    await g.shot('l1-blow'); await T.up(1);
    const now = await p.evaluate(() => ({ x: Array.from(window.__town.sim.x.slice(0, 40)), at: [window.__game.G.mower.x, window.__game.G.mower.y] }));
    check(Math.hypot(now.at[0] - was.at[0], now.at[1] - was.at[1]) < 3, 'leaf: swivelling does not walk', [was.at, now.at]);
    check(now.x.filter((x, i) => Math.abs(x - was.x[i]) > 8).length > 5, 'leaf: the blower blows while standing', now.x.filter((x, i) => Math.abs(x - was.x[i]) > 8).length);
    await p.evaluate(() => localStorage.removeItem('leafme_career'));
    await g.tap('#pauseBtn'); await g.tap('#pRestartBtn'); await g.step(5);
    check(await p.evaluate(() => document.getElementById('gasBtn').textContent) === 'WALK', 'leaf: WALK with the rake too');
    await p.evaluate(() => { Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); Object.defineProperty(document, 'hidden', { get: () => false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await g.step(5); check(await paused(), 'leaf: switching away pauses'); await g.shot('l2-pause');
    await g.tap('#resumeBtn'); await g.step(5); check(!(await paused()), 'leaf: Keep going resumes');
    await g.tap('#pauseBtn'); await g.tap('#pRestartBtn'); await g.step(5);
    check(!(await paused()) && (await sim())?.tarped === 0, 'leaf: start the yard over', await sim());
    await g.tap('#pauseBtn'); await g.tap('#pTownBtn'); await g.step(10);
    check(await p.evaluate(() => document.body.classList.contains('intown') && !document.body.classList.contains('inleaf')), 'leaf: back to town from pause');
    check(await p.evaluate(() => document.getElementById('gasBtn').textContent) === 'GO', 'leaf: the truck button says GO again');
    await door(); await T.down(2, gas.x, gas.y); await g.step(5); await T.up(2);
    await p.evaluate(() => { const s = window.__town.sim; s.tarped = s.n; }); await g.step(5); await p.waitForTimeout(2200);
    check(!!(await g.card()), 'leaf: finish card'); await g.shot('l3-done');
    await g.tap('#twCard [data-town]'); await g.step(10);
    check(await p.evaluate(() => document.body.classList.contains('intown')), 'leaf: finish card goes to town');
    await g.done('leaf');
  }
};
