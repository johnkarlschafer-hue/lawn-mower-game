// Grass Routes — the Daily Yard board (a Cloudflare Pages Function, runs on grass-routes.pages.dev/api/daily).
// Needs a D1 database bound to the Pages project as "DB" (Settings > Bindings). The table makes itself.
//
//   GET  /api/daily?day=23&player=abc…   today's top 10, how many played, and your own place
//   POST /api/daily  { day, player, name: [adjective, animal, number], score, time, cut, parts, raw, mower, v }
//   DELETE /api/daily?day=23&player=abc…   "Leave the board": takes your line off that day's board
//
// To try it on your own computer: npx wrangler pages dev . --d1 DB=local-board   (then open
// http://localhost:8788/index-3d.html?board). On the real site it runs by itself once the database is bound.
//
// Players never type a name: it's three numbers that the game turns into words ("Speedy Badger 27", in English
// or Spanish), so there's nothing rude or personal to filter. One line per player per day: their best result.
// No IP addresses are kept: only a scrambled code that changes every day, to stop one computer flooding the board.

const DAILY_START = Date.UTC(2026, 11, 1);      // Daily Yard #1 (same as the game)
const NAMES = { adj: 20, animal: 20, num: 99 };  // how many words the game has (see BOARD_WORDS in index-3d.html)
const PER_IP = 40;                                // new players a day from one internet connection (a school has many)
const TOP = 10;

let ready = false;
async function setup(db) {
  if (ready) return;
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS daily (
      day INTEGER NOT NULL, player TEXT NOT NULL, a INTEGER, b INTEGER, n INTEGER,
      score INTEGER NOT NULL, time REAL NOT NULL, cut REAL, parts TEXT, raw TEXT, mower TEXT, v INTEGER,
      ip TEXT, at INTEGER, PRIMARY KEY (day, player))`),
    db.prepare(`CREATE INDEX IF NOT EXISTS daily_rank ON daily (day, score DESC, time)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS daily_ip ON daily (day, ip)`),
  ]);
  ready = true;
}
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const today = () => Math.floor((Date.now() - DAILY_START) / 864e5) + 1;
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const num = (v, lo, hi) => typeof v === 'number' && isFinite(v) && v >= lo && v <= hi;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
async function ipCode(request, day) {
  const ip = request.headers.get('CF-Connecting-IP') || 'none';
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('grass-routes|' + day + '|' + ip));
  return [...new Uint8Array(h)].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('');
}

async function board(db, day, player) {
  const top = await db.prepare(`SELECT player, a, b, n, score, time FROM daily WHERE day = ? ORDER BY score DESC, time ASC LIMIT ?`).bind(day, TOP).all();
  const total = (await db.prepare(`SELECT COUNT(*) AS c FROM daily WHERE day = ?`).bind(day).first()).c;
  let me = null;
  if (player) {
    const row = await db.prepare(`SELECT score, time, a, b, n FROM daily WHERE day = ? AND player = ?`).bind(day, player).first();
    if (row) {
      const ahead = (await db.prepare(`SELECT COUNT(*) AS c FROM daily WHERE day = ? AND (score > ? OR (score = ? AND time < ?))`)
        .bind(day, row.score, row.score, row.time).first()).c;
      me = { rank: ahead + 1, score: row.score, time: row.time, name: [row.a, row.b, row.n] };
    }
  }
  return {
    day, total, me,
    top: top.results.map(r => ({ name: [r.a, r.b, r.n], score: r.score, time: Math.round(r.time * 10) / 10, me: !!player && r.player === player })),
  };
}

export async function onRequest({ request, env }) {
  if (!env.DB) return json({ error: 'The board is not set up yet' }, 503);
  const db = env.DB;
  try {
    await setup(db);
    const t = today();
    if (request.method === 'GET') {
      const u = new URL(request.url), day = +u.searchParams.get('day'), player = u.searchParams.get('player') || '';
      if (!int(day, 1, t + 1)) return json({ error: 'Which day?' }, 400);
      return json(await board(db, day, /^[a-z0-9]{10,24}$/.test(player) ? player : ''));
    }
    if (request.method === 'DELETE') {
      // "Leave the board": take your line off that day's board
      const u = new URL(request.url), day = +u.searchParams.get('day'), player = u.searchParams.get('player') || '';
      if (!int(day, 1, t + 1) || !/^[a-z0-9]{10,24}$/.test(player)) return json({ error: 'Which day, and who?' }, 400);
      await db.prepare(`DELETE FROM daily WHERE day = ? AND player = ?`).bind(day, player).run();
      return json(await board(db, day, ''));
    }
    if (request.method !== 'POST') return json({ error: 'GET, POST or DELETE' }, 405);
    const len = +(request.headers.get('content-length') || 0);
    if (len > 2000) return json({ error: 'Too big' }, 413);
    let r; try { r = await request.json(); } catch (e) { return json({ error: 'Not JSON' }, 400); }
    // the checks: today's yard (give or take a day for time zones), a made-up name, and numbers that add up
    const p = r && r.parts, w = r && r.raw;
    const ok = r && int(r.day, t - 1, t + 1) && typeof r.player === 'string' && /^[a-z0-9]{10,24}$/.test(r.player)
      && Array.isArray(r.name) && int(r.name[0], 0, NAMES.adj - 1) && int(r.name[1], 0, NAMES.animal - 1) && int(r.name[2], 1, NAMES.num)
      && int(r.score, 0, 100) && num(r.time, 10, 3600) && num(r.cut, 0.95, 1)
      && p && int(p.cut, 0, 60) && int(p.lines, 0, 20) && int(p.overlap, 0, 10) && int(p.speed, 0, 10)
      && p.cut + p.lines + p.overlap + p.speed === r.score
      && w && num(w.gold, 10, 2000) && num(w.lines, 0, 1) && num(w.over, 0, 1)
      && typeof r.mower === 'string' && /^[a-z0-9]{2,16}$/.test(r.mower) && int(r.v, 1, 99);
    if (!ok) return json({ error: 'That result does not look right' }, 400);
    // the parts must match the raw numbers (the same sums the game does, version 2 of the score)
    if (r.v >= 2) {
      const want = {
        cut: Math.round(60 * clamp((r.cut - 0.8) / 0.2, 0, 1)),
        lines: Math.round(20 * clamp(w.lines / 0.6, 0, 1)),
        overlap: Math.round(10 * (1 - clamp((w.over - 0.05) / 0.3, 0, 1))),
        speed: Math.round(10 * clamp(w.gold / r.time, 0, 1)),
      };
      for (const k in want) if (Math.abs(want[k] - p[k]) > 1) return json({ error: 'That result does not look right' }, 400);
    }
    const ip = await ipCode(request, r.day);
    const old = await db.prepare(`SELECT score, time FROM daily WHERE day = ? AND player = ?`).bind(r.day, r.player).first();
    if (!old) {
      const n = (await db.prepare(`SELECT COUNT(*) AS c FROM daily WHERE day = ? AND ip = ?`).bind(r.day, ip).first()).c;
      if (n >= PER_IP) return json({ error: 'Too many players from here today' }, 429);
    }
    const better = !old || r.score > old.score || (r.score === old.score && r.time < old.time);
    const args = [r.name[0], r.name[1], r.name[2]];
    if (better) {
      await db.prepare(`INSERT INTO daily (day, player, a, b, n, score, time, cut, parts, raw, mower, v, ip, at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)
        ON CONFLICT (day, player) DO UPDATE SET a = excluded.a, b = excluded.b, n = excluded.n, score = excluded.score, time = excluded.time,
        cut = excluded.cut, parts = excluded.parts, raw = excluded.raw, mower = excluded.mower, v = excluded.v, at = excluded.at`)
        .bind(r.day, r.player, ...args, r.score, r.time, r.cut, JSON.stringify(p), JSON.stringify(w), r.mower, r.v, ip, Date.now()).run();
    } else {
      await db.prepare(`UPDATE daily SET a = ?, b = ?, n = ? WHERE day = ? AND player = ?`).bind(...args, r.day, r.player).run();   // (a new name still shows)
    }
    return json({ ...(await board(db, r.day, r.player)), saved: better });
  } catch (e) {
    return json({ error: 'The board is having a rest' }, 500);
  }
}
