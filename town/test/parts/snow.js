// Up to the snow pond: Snow Way Out opens as its own page, leaves the lawn saves alone, and the Town tab drives back.
exports.snow = async ({ phone, check }) => {
  const g = await phone(844, 390), { p } = g;
  await g.open(); await g.tap('#twCard [data-ok]');
  await p.evaluate(() => { localStorage.setItem('lmg3d_career', localStorage.getItem('lmg3d_career') || '{"money":77}'); localStorage.setItem('lmg3d_run', 'kept'); });
  const before = [await p.evaluate(() => localStorage.getItem('lmg3d_career')), 'kept'];
  await g.tap('#twJobs'); await g.tap('#twCard [data-site="snow"]'); await g.shot('w1-card');
  await p.evaluate(() => localStorage.setItem('lmg3d_run', 'kept'));
  await Promise.all([p.waitForURL(/snow-way-out/, { timeout: 30000 }), g.tap('#twCard [data-go]')]);
  await p.waitForTimeout(8000); await g.p.screenshot({ path: `${process.env.SHOTS || '/tmp/town-test'}/844x390-w2-snow.png` });
  const tab = await p.$('.town-tab');
  check(!!tab && await tab.isVisible(), 'snow: the Town tab is there');
  check(await p.evaluate(() => !!document.querySelector('canvas')), 'snow: the game draws');
  const inSnow = await p.evaluate(() => [localStorage['lmg3d_career'], localStorage['lmg3d_run'] || null]);   // (read directly: Snow's own reads go to its own drawer)
  check(inSnow[0] === before[0] && inSnow[1] === before[1], 'snow: lawn mowing saves untouched', [before, inSnow]);
  await Promise.all([p.waitForURL(u => !/snow-way-out/.test(String(u)), { timeout: 30000 }), tab.tap()]);
  await g.boot();
  check(await p.evaluate(() => document.body.classList.contains('intown') && window.__town.TW.near?.id === 'snow'), 'snow: back in town at the pond', await p.evaluate(() => [document.body.className, window.__town.TW.near?.id]));
  await g.shot('w3-back');
  await g.done('snow');
};
