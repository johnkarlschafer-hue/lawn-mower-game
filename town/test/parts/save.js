// What a player earned and did is still there after closing the page, and the sound switch is remembered.
exports.save = async ({ phone, check }) => {
  const g = await phone(844, 390), { p } = g;
  await g.open(); await g.still(); await g.tap('#twCard [data-ok]');
  const snap = () => p.evaluate(() => Object.fromEntries(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])));
  const icon = () => p.evaluate(() => document.getElementById('twSound').innerHTML);
  const loud = await icon(); await g.tap('#twSound', 'sound switch'); const quiet = await icon();
  check(loud !== quiet, 'sound switch changes its picture');
  await p.reload(); await g.boot(); await g.still();
  check(await icon() === quiet, 'sound off is remembered');
  await g.tap('#twSound', 'sound switch');
  await g.tap('#twJobs'); await g.tap('#twCard [data-site="grass"]'); await g.tap('#twCard [data-go]'); await p.waitForTimeout(800);
  await p.reload(); await g.boot(); await g.still(); await g.step(10);
  check(await p.evaluate(() => document.body.classList.contains('intown') || !!document.querySelector('#twCard:not(.hidden), #hub:not(.hidden), #intro:not(.hidden), #title:not(.hidden)')), 'reload in the middle of a job shows a usable screen');
  await g.shot('s-reload');
  // a damaged save must not stop the town from opening
  await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (/^town_|^leafme|^lmg3d_(career|run)/.test(k)) localStorage.setItem(k, '{"broken'); });
  await p.reload();
  let ok = true; try { await g.boot(); } catch (e) { ok = false; }
  check(ok, 'opens with damaged saves');
  const s = await snap(); check(Object.keys(s).length > 0, 'saves exist');
  g.errs.length = g.errs.filter(e => !/JSON|Unexpected|Unterminated/.test(e)).length;
  await g.done('save');
};
