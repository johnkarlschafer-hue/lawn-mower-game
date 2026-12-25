// A first-time player: welcome, Grandpa's lawn, back to town, one "try next" hint after another.
exports.newbie = async ({ phone, check }) => {
  for (const [w, h] of [[844, 390], [667, 320]]) {
    const g = await phone(w, h), { p } = g;
    await g.open(); await g.still();
    check((await g.card()).includes('Welcome to Odd Jobs Town'), 'welcome card on a first visit');
    await g.shot('n1-welcome'); await g.tap('#twCard [data-first]'); await g.step(10); await p.waitForTimeout(400); await g.shot('n2-who');
    await p.getByText('A girl').tap(); await p.waitForTimeout(1500); await g.boot(); await g.still(); await g.step(20);
    check(await p.evaluate(() => document.body.className.includes('firstlawn')), 'lands on the first lawn');
    await g.shot('n3-lawn');
    await p.evaluate(() => { const G = window.__game; G.G.started = true; for (let x = 0; x < G.YARD.w; x += 6) for (let y = 0; y < G.YARD.h; y += 6) G.mowAt(x, y); });
    for (let i = 0; i < 8; i++) { await g.step(30); await p.waitForTimeout(400); }
    await g.shot('n4-results');
    await p.getByText('← Town').tap(); await g.step(10);
    check((await g.chip()).startsWith('Try next: Pane Relief'), 'after the lawn: try Pane Relief', await g.chip());
    await g.shot('n5-town');
    await g.tap('#twJobs'); await g.tap('#twCard [data-site="pane"]'); await g.tap('#twCard [data-go]'); await p.waitForTimeout(2500);
    await p.evaluate(() => window.__town.twFrameClose()); await g.step(10);
    check((await g.chip()).startsWith('Try next: Dough Nut'), 'after Pane Relief: try Dough Nut', await g.chip());
    await g.tap('#twGoal', 'the hint'); await g.step(10);
    check(!(await g.chip()), 'a tap hides the hint');
    await p.reload(); await g.boot(); await g.still(); await g.step(10);
    check(!(await g.card()), 'no welcome card the second time', await g.card());
    check(await p.evaluate(() => window.__town.TW.mode !== null && document.body.classList.contains('intown')), 'reload comes back to town');
    await g.done('newbie');
  }
};
