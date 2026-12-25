// Every job board in town: open the game, poke at it like a player, pause, go back with the Town tab.
const IDS = ['pane', 'dough', 'weed', 'tide', 'bale'];
exports.games = async ({ phone, check }) => {
  for (const [w, h] of [[844, 390], [667, 320]]) {
    const g = await phone(w, h), { p } = g;
    await g.open(); await g.tap('#twCard [data-ok]');
    for (const id of IDS) {
      await g.tap('#twJobs'); await g.tap(`#twCard [data-site="${id}"]`); await g.tap('#twCard [data-go]'); await p.waitForTimeout(5000);
      const f = p.frames().find(f => /games\//.test(f.url()));
      if (!check(!!f, `${id} opens`)) continue;
      await g.shot(`g-${id}-1`);
      const play = await f.$('button:has-text("Play")'); if (play && await play.isVisible()) { await play.tap().catch(() => {}); await p.waitForTimeout(1500); }
      let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 50; i++) {
        const x = 70 + rnd() * (w - 150), y = 60 + rnd() * (h - 80);
        if (i % 3) await p.touchscreen.tap(x, y);
        else { await g.T.down(7, x, y); for (let k = 1; k < 5; k++) await g.T.move(7, x + (rnd() - 0.5) * 60 * k, y + (rnd() - 0.5) * 40 * k); await g.T.up(7); }
        await p.waitForTimeout(150);
      }
      await g.shot(`g-${id}-2`);
      const size = await f.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight]);
      check(size[0] <= 1 && size[1] <= 1, `${id}: the page does not scroll`, size);
      const tab = await f.$('.town-tab'), vis = tab && await tab.isVisible();
      if (check(vis, `${id}: the Town tab is there`)) await tab.tap();
      await p.waitForTimeout(800);
      check(await p.evaluate(() => !document.querySelector('#twFrame iframe') && !document.body.classList.contains('twframe')), `${id}: back in town`);
      await p.evaluate(() => window.__town.twFrameClose()); await p.waitForTimeout(300);
    }
    await g.done('games');
  }
};
