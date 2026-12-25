// An autopilot drives to every place in town by touch, following the yellow arrows.
const IDS = ['grass', 'leaf', 'pane', 'dough', 'bale', 'at_grandpa', 'at_peterson', 'at_alvarez', 'at_kowalski', 'at_whitmore', 'at_henderson', 'at_daniels', 'tide', 'weed'];
exports.drive = async ({ phone, check }) => {
  const g = await phone(667, 375), { p, T } = g;
  await g.open(); await g.still(); await g.tap('#twCard [data-ok]');
  const pad = await g.center('#steerPad'), gas = await g.center('#gasBtn'), rev = await g.center('#revBtn');
  let pedal = null;
  const press = async (which) => { if (pedal === which) return; if (pedal) await T.up(2); pedal = which; if (which) { const c = which === 'gas' ? gas : rev; await T.down(2, c.x, c.y); } };
  const state = () => p.evaluate(() => { const W = window.__town.TW, t = W.truck; return { x: t.x, z: t.z, rot: t.rot, v: t.v, near: W.near && W.near.id, path: (W.path || []).slice(0, 40) }; });
  for (const id of IDS) {
    await press(null); await T.up(1);
    await g.tap('#twJobs');
    if (!(await g.card())) { await p.waitForTimeout(800); await g.tap('#twJobs'); }
    const has = await p.evaluate((id) => { const b = document.querySelector(`#twCard [data-way="${id}"]`); if (b) b.scrollIntoView({ block: 'center' }); return !!b; }, id);
    if (!check(has, `drive: arrows button for ${id}`)) continue;
    await g.tap(`#twCard [data-way="${id}"]`);
    await T.down(1, pad.x, pad.y);
    const dest = await p.evaluate((id) => { const s = window.__town.twSite(id); return [s.x, s.z]; }, id);
    let t, last = null, backing = 0, backs = 0, s, tries = 0;
    const go = async () => {
    last = null; backing = 0;
    for (t = 0; t < 90; t += 0.2) {
      s = await state();
      const dd = Math.hypot(dest[0] - s.x, dest[1] - s.z);
      if (s.near === id && dd < 140) break;
      let aim = { x: dest[0], z: dest[1] };
      if (s.path.length > 1) {
        let near = 0, best = 1e9;
        s.path.forEach((q, i) => { const d = Math.hypot(q.x - s.x, q.z - s.z); if (d < best) { best = d; near = i; } });
        for (let i = near; i < s.path.length; i++) { aim = s.path[i]; if (Math.hypot(aim.x - s.x, aim.z - s.z) > 130) break; }
      }
      let err = Math.atan2(aim.z - s.z, aim.x - s.x) - s.rot; err = Math.atan2(Math.sin(err), Math.cos(err));
      let turn = Math.max(-1, Math.min(1, err * 2)), want = 'gas';
      if (last && t % 2 < 0.2) { if (Math.hypot(s.x - last.x, s.z - last.z) < 40 && backing <= 0) { backing = 2.4; backs++; } last = { x: s.x, z: s.z }; }
      if (!last) last = { x: s.x, z: s.z };
      if (backing > 0) { backing -= 0.2; want = 'rev'; turn = err > 0 ? -1 : 1; }
      else if (Math.abs(err) > 0.7 && Math.abs(s.v) > 140) want = null;
      else if (dd < 320 && s.v > 150) want = 'rev';
      else if (dd < 320 && s.v > 90) want = null;
      else if (Math.abs(err) > 0.35 && s.v > 220) want = null;
      await press(want);
      await T.move(1, pad.x + 70 * Math.sign(turn) * Math.pow(Math.abs(turn), 1 / 1.6), pad.y);
      await g.step(6);
    }
    await press(null); await g.step(30); s = await state();
    };
    await go();
    if (s.near !== id) {
      // the robot is a clumsy driver: is the truck really trapped, or did the robot just lose its way?
      const moved = [];
      await p.evaluate(() => { const W = window.__town.TW; window.__at = { ...W.truck, tr: W.trailRot }; });
      await T.up(1);
      for (const which of ['gas', 'rev']) for (const turn of [-1, 0, 1]) {
        await p.evaluate(() => { const W = window.__town.TW, S = window.__at; Object.assign(W.truck, S); W.trailRot = S.tr; });
        await T.down(1, pad.x, pad.y); await T.move(1, pad.x + 70 * turn, pad.y); await press(which); await g.step(75); await press(null); await T.up(1);
        moved.push(await p.evaluate(() => Math.round(Math.hypot(window.__town.TW.truck.x - window.__at.x, window.__town.TW.truck.z - window.__at.z))));
      }
      check(Math.max(...moved) > 60, `drive: the truck is trapped on the way to ${id}`, { at: [Math.round(s.x), Math.round(s.z)], moved });
      console.log(`  note: the robot lost its way to ${id} at ${Math.round(s.x)},${Math.round(s.z)} (the truck can move ${Math.max(...moved)}); trying again`);
      await T.down(1, pad.x, pad.y); await go();
    }
    check(s.near === id, `drive: arrives at ${id}`, { secs: Math.round(t), backs, at: [Math.round(s.x), Math.round(s.z)] });
    if (process.env.VERBOSE) console.log('  ', id, Math.round(t), 's', backs, 'backups');
    if (s.near !== id) await g.shot(`d-fail-${id}`); else if (id === 'at_peterson' || id === 'pane') await g.shot(`d-${id}`);
  }
  await g.done('drive');
};
