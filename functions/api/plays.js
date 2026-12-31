// The play log: how far players get in each of John's games, and where they stop.
// A Cloudflare Pages Function, runs on grass-routes.pages.dev/api/plays, in the same D1 database as the Daily Yard board (DB).
//
//   POST /api/plays   one visit, sent again as it goes on (kit/playlog.js in the 2D games, the <playlog> part here and in Snow Way Out, js/playlog.js in the Haunted House)
//   GET  /api/plays?days=30   with the header "x-key": everything, for the page plays.html
//
// What is kept: the game, the site, phone or computer, the language, first visit or not, seconds played, and the steps.
// No names, no internet addresses, no cookies. Visits older than 400 days are deleted.
// The key is not in here, only its fingerprint (this repo is public). John has the link with the key.
//
// Free plan: 100,000 written lines a day for the whole database, and the board needs some of them. One message writes
// two or three, so the log stops listening for the day after PER_DAY messages.
//
// To try it: npx wrangler pages dev . --d1 DB=local-board --binding PLAYS_TEST=1   (then localhost may send too)

const KEY_PRINT = '0edbbb5cdccfa8a1b61ed06ad16df1a5b98da96b406af926aa4f512462aa28e6';
const GAMES = ['grassroutes', 'snowwayout', 'baleout', 'doughnut', 'leafme', 'panerelief', 'stopmotion', 'tideseek', 'weedit', 'hauntedhouse'];
const SITES = ['own', 'itch', 'town', 'copy', 'other'];      // copy: a downloaded one, opened as a file; other: somebody else's site
const FROM = [/^https:\/\/[a-z0-9-]+\.pages\.dev$/, /^https:\/\/[a-z0-9-]+\.johnkarlschafer\.workers\.dev$/, /^https:\/\/[a-z0-9.-]+\.itch\.zone$/];
// The Haunted House will be open source, so it is counted wherever people put it: any https site, or a file on somebody's computer (its origin is the word null).
const ANYWHERE = ['hauntedhouse'], ANY = /^(https:\/\/[^/]+|null)$/;
const PER_DAY = 25000, MOST = 5000, KEEP_DAYS = 400;

let ready = false;
async function setup(db) {
  if (ready) return;
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS plays (
      id TEXT PRIMARY KEY, day INTEGER NOT NULL, at INTEGER NOT NULL, game TEXT NOT NULL, site TEXT NOT NULL, v TEXT,
      lang TEXT, device TEXT, seen INTEGER, since INTEGER, secs INTEGER NOT NULL, n INTEGER NOT NULL, steps TEXT NOT NULL) WITHOUT ROWID`),
    db.prepare(`CREATE INDEX IF NOT EXISTS plays_day ON plays (day)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS plays_count (day INTEGER PRIMARY KEY, n INTEGER NOT NULL)`),
  ]);
  ready = true;
}
const answer = (o, status = 200) => new Response(o === null ? null : JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
async function print(word) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(word));
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function onRequest({ request, env }) {
  if (!env.DB) return answer({ error: 'No database' }, 503);
  const db = env.DB, today = Math.floor(Date.now() / 864e5);
  try {
    if (request.method === 'POST') {
      const from = request.headers.get('origin') || '';
      const known = !!env.PLAYS_TEST || FROM.some(r => r.test(from));
      if (!known && !ANY.test(from)) return answer({ error: 'Not from here' }, 403);
      const text = await request.text();
      if (text.length > 8000) return answer({ error: 'Too big' }, 413);
      let r; try { r = JSON.parse(text); } catch (e) { return answer({ error: 'Not JSON' }, 400); }
      const ok = r && GAMES.includes(r.g) && SITES.includes(r.s) && typeof r.id === 'string' && /^[0-9a-f]{16}$/.test(r.id)
        && typeof r.v === 'string' && /^[\w.-]{0,16}$/.test(r.v) && typeof r.l === 'string' && /^[a-z]{0,2}$/.test(r.l)
        && ['phone', 'computer'].includes(r.d) && int(r.n, 0, 1) && int(r.day, -1, 5000) && int(r.t, 0, 86400)
        && Array.isArray(r.steps) && r.steps.length <= 80
        && r.steps.every(s => Array.isArray(s) && s.length === 2 && typeof s[0] === 'string' && /^[a-z0-9-]{1,40}$/.test(s[0]) && int(s[1], 0, 86400));
      if (!ok) return answer({ error: 'That does not look right' }, 400);
      if (!known && !ANYWHERE.includes(r.g)) return answer({ error: 'Not from here' }, 403);
      await setup(db);
      const c = await db.prepare(`INSERT INTO plays_count (day, n) VALUES (?, 1) ON CONFLICT (day) DO UPDATE SET n = n + 1 WHERE n < ? RETURNING n`).bind(today, PER_DAY).first();
      if (!c) return answer({ error: 'Enough for today' }, 429);
      // messages can arrive in the wrong order: an older one never replaces a newer one
      await db.prepare(`INSERT INTO plays (id, day, at, game, site, v, lang, device, seen, since, secs, n, steps) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
        ON CONFLICT (id) DO UPDATE SET secs = excluded.secs, n = excluded.n, steps = excluded.steps
        WHERE excluded.secs >= plays.secs AND excluded.n >= plays.n AND excluded.game = plays.game`)
        .bind(r.id, today, Date.now(), r.g, r.s, r.v, r.l, r.d, r.n, r.day, r.t, r.steps.length, JSON.stringify(r.steps)).run();
      return answer(null, 204);
    }
    if (request.method !== 'GET') return answer({ error: 'GET or POST' }, 405);
    if (await print(request.headers.get('x-key') || '') !== KEY_PRINT) return answer({ error: 'Wrong key' }, 401);
    await setup(db);
    const days = Math.min(KEEP_DAYS, Math.max(1, Math.floor(+new URL(request.url).searchParams.get('days')) || 30));
    await db.prepare(`DELETE FROM plays WHERE day < ?`).bind(today - KEEP_DAYS).run();
    const rows = await db.prepare(`SELECT day, at, game, site, v, lang, device, seen, since, secs, steps FROM plays WHERE day > ? ORDER BY day DESC LIMIT ?`).bind(today - days, MOST).all();
    return answer({ today, days, most: MOST, rows: rows.results });      // (steps stay text: the page unpacks them)
  } catch (e) {
    return answer({ error: 'The play log is having a rest' }, 500);
  }
}
