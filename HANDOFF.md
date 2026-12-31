# Grass Routes: handoff to Game Studio

Written 2026-12-23. From this date the **Game Studio** project owns Grass Routes, as the lawn part of a 3D "odd jobs town".
The old Lawn Mower Game project is paused and makes no more feature changes.
Read this first, then `CLAUDE.md` (rules for text, look and devices) and `DECISIONS.md` (reasons for the last polish pass).
Line numbers are for `index-3d.html` as of commit `c0e3079`; search for the name if they have moved.

## 1. What is live, and where

| Place | What is there | How it updates |
|---|---|---|
| https://grass-routes.pages.dev | The real game, including the Daily Yard board | Cloudflare Pages publishes about a minute after any push to `main`. There is no build step. |
| https://johnkarlschafer-hue.github.io/lawn-mower-game/ | The same files, without the board | GitHub Pages, from `main`. It has its own separate saves (saves are per web address). |
| https://grass-routes.itch.io | A window showing grass-routes.pages.dev | By itself |
| CrazyGames | A Basic Launch copy, from 21 December (code as of `b2ea27a`) | John uploads `dist/grass-routes-crazygames.zip` by hand |
| Newgrounds | Taken down by a moderator on 11 December, no reason received | Would need a hand upload. Get their answer first. |

- **`main` is the live site.** Anything pushed there reaches players, and every file in the repo can be opened on the
  site, except the notes and tools listed in `_redirects` and `_config.yml`. Try work in progress on a branch.
- The Daily Yard board is `functions/api/daily.js` (a Cloudflare Pages Function). It needs the D1 database
  `grass-routes-board` bound to the Pages project as `DB`. The table creates itself.
- **The play log (27 Dec 2026), for all of John's games:** `functions/api/plays.js` receives it, in the same D1 database as the board (it makes its own tables),
  and `plays.html` shows it at grass-routes.pages.dev/plays, only with the key from John's link (the repo holds just its fingerprint, `KEY_PRINT`).
  Here the game's part is the `<playlog>` block in `index-3d.html`: `play-`, `finish-` and `fail-` plus `runName()`. The same code is `kit/playlog.js` in the 2D games
  and a block in Snow Way Out: change all of them together. The Haunted House has a version of its own (`js/playlog.js` in haunted-house-game) that sends the same message and is counted on any site. `tools/portal_build.py` takes it out of copies for sites that don't allow outside counters. `/plays#demo` shows made-up numbers.
- Visitor counting is GoatCounter (`grass-routes.goatcounter.com`), only on pages.dev, never in portal copies.
- The game has not had a full launch anywhere yet. On 23 December CrazyGames declined it for full release. The figures are in the
  Game Studio Hub. In short, people leave after about two and a half minutes. They accept a clearly improved game later.

## 2. State of the work

Everything finished is on `main`. There were no unpushed commits, edits or stashes in John's folder when this was written.

**Branches**

- `claude/project-thread-oz2vky` (and `...avytsn`, the same commit): the first **Odd Jobs Town** web demo, in `town/` and `TOWN_PLAN.md`.
  It adds files only and changes no game code. It is **left off `main` on purpose**: merging would publish the unfinished demo.
  It started before the last polish pass, so bring `main` into it before going on.
- `claude/project-thread-n8rnzg`: already in `main`, nothing left in it.

**Planned next, not started: the new first ten minutes.** John chose this on 23 December ("new opening, then leaves") and then moved the
game to Game Studio before any code was written. The plan, as a separate test copy:

1. Start in the grass with one-thumb steering. On an upright phone the camera looks down at the lawn, not at the house and sky.
2. Money pops up as you cut. The first upgrade comes inside the first minute, bought on the lawn.
3. Walk straight on to the next yard, with no results card between the first few lawns.
4. Finish at about 80%; leftovers glow and the last bits cut themselves. Stars reward going further.
5. Something new about every minute: a new mower by minute 4, a first helper by minute 8.
6. Straight stripes become bonus cash. Gas, wear, weather and wages arrive later.
7. Then one 3D leaf-blowing job (from Leaf Me Alone) that players meet **within the first ten minutes**, not after a whole summer. Snow comes after that.

Only the order (opening first, then leaves) is John's decision. The details above are proposals. Suggested stop points: go on if strangers play
more than 5 minutes on average, stop if two test rounds stay under 4. The reasoning is in
"Grass Routes: where to go next" (https://claude.ai/artifact/AnJdfa4S8NZd9HaWqwBTGi, private to John).

**Later list**

- The "Later" part of `DECISIONS.md`: nose and tail collision for riders, folding the Teach buttons, new props in the Daily Yard.
- Tune the lawn score once the D1 board has real results. The sums are in the game (`lawnScore`, `SCORE_V`) **and** in `functions/api/daily.js`: change both.
- From Snow Way Out: smoother driving, a trimmer swing like its shovel, gluing scenery into fewer pieces (`batchStatic`), the fixes in section 3.
- Yard editor, step 3: your own house as a first yard, friends' shared yards as bonus customers.
- Rewarded ads that say honestly how much mowing they are worth. Trailer clip, Reddit posts. App stores wait until the web version holds players.

## 3. Known bugs and untuned things

- **Camera inside a neighbor's house:** fixed on 23 December 2026, see `DECISIONS.md` (`updateFading`).
- **Far haze on Low graphics:** fixed on 24 December 2026, see `DECISIONS.md`.
  Snow Way Out moves `fog_fragment` before `tonemapping_fragment` in `THREE.ShaderLib`. That fix is not in this game.
- **A held touch button no longer carries over into the next job:** fixed on 25 December 2026 (`letGo` in `newRun`).
- Riders' noses and tails can clip fences (collision is one circle). Left alone on purpose, see `DECISIONS.md`.
- **Medal times** come from a formula based on a robot, times 1.2 / 1.5 / 1.9 (`MEDALS`), with `medalEase` on some yards. The six yards added on 22 December match the others in a robot test (25 December), but have not been checked with real players.
- **Lawn score and Daily Yard** are tuned with robots only.
- Speed on a cheap Android phone has never been measured. Add `#perf` to the address for a meter.

## 4. How the code is laid out

One page, no bundler, no framework: `index-3d.html` holds the HTML, the CSS and one `<script type="module">`. three.js 0.160 comes from a CDN.
There are no scenes: one loop calls `update(dt)`, and the screens are HTML cards on top. Distances are in game units
(20 inches of cutting width = 32 units); the lawn is a grid of 8-unit cells (`CELL`).

**State:** `YARD` (this yard), `G` (this run: mower, cells, time), `RUN` (what kind of run: paid, lesson, daily, test drive),
`career` (the saved business), `MOWER` (the current machine's numbers).

| What | Where |
|---|---|
| Yards / jobs | `YARDS` (915), later customers are `YARDS.push(...)` below it; `YARD_CHANGES` (1232) for changes between summers; `loadYard` (5394) builds one |
| Things in yards | `buildProps` (3787) and `FUN_BUILD` (3554) |
| Vehicles | `MOWERS` (1375: price, deck, speed, turn, body, tank, burn, wear), `BRANDS`; the 3D models are in `buildMower` (3945) |
| Trimmer, trailer | `TRIMMER` (1454), `toggleTool`, `setupTrailer` (4468), `swapMowers` |
| Helpers | `HELPERS` (1426), `HELP`, `runHelperJob` (8142), `CREW` for help on your own jobs |
| Money rules | `BIZ` (1457: pay, tips, gas, repairs, starting money, blade price) |
| Career save | `newCareer` (7810), `loadCareer` (7832, also upgrades old saves), `saveCareer` (7864) |
| Getting paid | `finish` (7535): pay, tips, stars, `career.money += total`, new customers through `checkUnlocks` (7821) |
| Buying tools | `nextGoal` (7746) and `buyThing` (7782) on the results card; the clipboard shop inside `showHub` (8487); the Buy button after a test drive (`testDriveCard`, 8021) |
| Days and summers | `SUMMER` (8316), `easyWeek`, `rollDay` (8405), `nextDay` |
| Starting a job | `startJob` (8065), then `newRun` (5581) |
| Driving and cutting | `update` (6741), `mowAt` (7158), `reachable` (5470: which grass counts) |
| Kid and handle poses | `kidPose` (5896) |
| Phone controls, controllers | `phoneInput` (6407), `padDrive` (6173) |
| Title, first visit | `showTitle` (8831), `FIRST_VISIT` (9843), `firstStraightIn` (9013) |
| Daily Yard, yard editor | `dailyDesign` (9267), `ED` (9094) |
| Game sites | `window.__PORTAL` turns site-only parts off; `portalLoaded`, `portalTick` |

`career.money` is changed in about ten places. For one shared wallet, search for `money +=`, `money -=` and `c.money =`.
Tools count as unlocked when their id is in `career.owned` (the blade is `career.upg.blade`); yards when theirs is in `career.unlocked`.

### Add a yard

1. Copy an entry in `YARDS` and give it a **new, permanent** `id` and its own `seed`.
2. Use multiples of 16 for `w` and `h` (640 x 448 if left out). The driveway must reach the bottom edge, and `start` stands on it with `angle: -Math.PI / 2`.
3. Fill in `house`, `look`, `beds`, `trees`, `props`, and `slope` / `hills` if it isn't flat. Leave gaps wide enough for the mower in `ref`.
4. Set `pay`, `stars` (reputation needed), `summer` if it isn't the first, and `ref` (the mower medal times are based on).
5. Write `name` and `story` with `txt`, and add the Spanish to `lang/es.js`.
6. Run the robot on it: `node tools/robot.cjs your-id`.

If you later change a yard's layout, give it a `v` (or raise it), so old records on it start fresh. Brand-new players land in `FIRST_LAWN`, a tiny one-time version of Grandpa's yard.

### Add another kind of job (leaves, snow)

There is no job system yet: every job is "cut the grass". Places to branch are `newRun` (set up), `update` (what the machine does),
`G.cutCount / grassTotal` (progress) and `finish` (pay). The Winter Wonderland yard (`snow: true`) is a reskin of mowing, not real snow.
`buildFallenLeaves` (3172) already draws leaves in one fast mesh, but only as decoration. For real snow and blowing, start from Snow Way Out and Leaf Me Alone.

## 5. Saves: what must not change

Saves are in `localStorage`, **per web address**. If the town app moves to a new address, existing players start from zero unless saves are carried over.
Never rename a key, a yard id, a mower id or a helper id without upgrading old saves in `loadCareer`.

| Key | Holds |
|---|---|
| `lmg3d_career` | The business. `v: 2`; version 1 is upgraded on loading. A save with any other `v` is ignored, so **never raise `v` without an upgrade step** |
| `lmg3d_run` | A half-finished lawn (`v: 1`), saved every 12 seconds. `first: true` = the tiny first lawn |
| `lmg3d_first_day` | The day of a new player's first visit (since 23 December 2026), to count who comes back |
| `lmg3d_best_<yard>` and `lmg3d_score_<yard>` | Best run and best score, with `_v<version>` added for changed yards |
| `lmg3d_yard1_best` | Mrs. Peterson's best run. An old name, handled in `bestKeyOf`; keep it |
| `lmg3d_best_my_<slot>`, `lmg3d_myyards` | Yards made in the editor, and their records |
| `lmg3d_daily_<n>`, `lmg3d_board` | Daily Yard results, and the player's made-up board name and code |
| `lmg3d_lessonghost_<helper>_<yard>` | The route a helper is learning |
| `lmg3d_test_<mower>` | Test-drive bests |
| `lmg3d_rainbow`, `lmg3d_santa`, `lmg3d_hills` | Secret yards found |
| `lmg_seenHowTo`, `lmg3d_player`, `lmg3d_padUses`, `lmg3d_ev_<event>` | First-visit check, boy or girl, hints already shown, events already counted |
| `lmg_sound`, `lmg3d_amb`, `lmg3d_lang`, `lmg3d_cam`, `lmg3d_ctrl`, `lmg3d_mouseTurn`, `lmg3d_quality`, `lmg3d_dev` | Settings |
| `lmg_syncT` | CrazyGames copy only: when the cloud save was last copied |

The CrazyGames cloud save copies every key that starts with `lmg`, so new keys must start with `lmg` too.
Also leave alone: the Daily Yard number (day 1 is 2026-12-01) and its generator, or players would get different yards on the same day; the share codes in
`#yard=` links; and the order of `BOARD_WORDS`, because the board stores names as numbers.

## 6. Build, test and the robot

**Run it:** `python3 -m http.server 8000` in the folder, then http://localhost:8000/index-3d.html. Opening the file directly breaks fonts and Spanish.
Add `?board` and use `npx wrangler pages dev . --d1 DB=local-board` to try the board.

**Build for game sites:** `python3 tools/portal_build.py` (needs npm). It writes `dist/grass-routes-crazygames.zip` and `dist/grass-routes-newgrounds.zip`,
about 430 KB each. `dist/` is not in git. The website itself needs no build.

**Robot:** `tools/robot.cjs`, new with this handoff, because the one used on 22 December was never saved. It drives with the game's own code, mows each yard,
checks that the lawn can be finished and pays, and reports page errors. It drives safely, not neatly, so **never set medal times from it**.

```
mkdir -p ~/robot && cd ~/robot
npm i playwright three@0.160.0 es-module-shims@1.10.0 && npx playwright install chromium
cd ~/Projects/lawn-mower-game
NODE_PATH=~/robot/node_modules node tools/robot.cjs                       # every yard, about 5 minutes
NODE_PATH=~/robot/node_modules node tools/robot.cjs grandpa peterson      # only these
NODE_PATH=~/robot/node_modules node tools/robot.cjs grandpa --shots=/tmp/shots   # plus pictures: computer, phone, upright, both languages
```

Last full run (2026-12-23, `main` at `c0e3079`): 18 of 20 yards finished with no page errors. The two that didn't, `whitmore` (tractor) and
`library` (stand-on), had both been finished in earlier runs that day. The robot has some randomness and gets lost in tight yards and with the bigger
machines, so run a failed yard again before looking for a bug. `maplehill` and `garcia` only just make it within the time limit.

**Cloud tricks**

- The CDN (`cdn.jsdelivr.net`) is often blocked in a cloud session. The robot serves three.js from npm's copy instead.
- Playwright's browser download may be blocked too. Point `CHROME=/path/to/chrome` at one already installed (look in `/opt/pw-browsers`).
- There is no graphics card: Chrome draws in software (`--use-angle=swiftshader`), slowly. Set `lmg3d_quality` to `2` (Low), and call `update(1/60)`
  in a loop instead of waiting for real time. A whole lawn then takes seconds. Run yards in groups side by side.
- `window.__game` gives a test everything it needs: `G`, `keys`, `career`, `YARDS`, `MOWERS`, `startJob`, `update`, `finish`. The portal zips include it too.
- grass-routes.pages.dev may be blocked from the container. Check a deploy from a normal browser.

**Addresses for testing:** `#rainbow`, `#santa`, `#hills` (secret yards), `#daily=1`, `#records`, `#perf`, `#video` (hides the controls for filming),
`#dev` (practice tools: then type `cheat` on the clipboard; `#nodev` turns them off).

**Before pushing:** no red errors in the console, a phone screen at 667 x 375 and an upright one, and Spanish if any text changed.

## 7. John's decisions, easy to undo by mistake

**Driving**
- A walk-behind mower must always be able to spin on the spot, even nose-first at a fence. The kid's body never blocks a turn. If he would poke through a fence, fix how it looks.
- Never slide the kid along the fence ("looks horrible"). He steps to the side and spins the mower with one hand (`kidPose`).
- Phones use the touch buttons and steering pad. John tried the tilt styles and doesn't like them. Keep the pull towards straight lines.
- The view is over the shoulder at about 45 degrees, with a small map in the corner.

**Fair and friendly**
- Finishing a lawn always earns at least bronze. Give people well over 1.5 times a robot's time.
- New players start mowing at once: no menu, no questions. Boy or girl is asked on the first results card.
- The first week has no rain, no stalls and free gas, and rolls on to the next lawn. The $30 blade and the $180 mower stay cheap and can be bought on the results card.
- A trimming helper is paid only for the edges they trimmed.
- The ghost replay appears only in a helper's second lesson. John finds it confusing anywhere else.
- School is mentioned only at the end of summer 1 and the start of summer 2. Summers go on without an ending. The end-of-summer card says "summery" on purpose.

**Look and words**
- It must not look AI-made: no emoji, hand-drawn SVG icons, Barlow Semi Condensed and Gochi Hand, paper and ink colors, golden light. Not "like Roblox".
- Mower brands are made up on purpose. Customers' houses get grander as the pay goes up.
- Every text goes through `txt`, with Spanish from Spain.
- John's name stays out of the web address. The credits say only "Made by John Schafer".

**Players and money**
- Children play this: board names are made up by the game and never typed, and no personal data is kept.
- No outside links in portal copies.
- No Poki exclusive deal for a game that is live elsewhere. App stores come after the web version holds players.
- John uploads to game sites himself, after playing the build. Claude commits and pushes.
- **2026-12-26, Spanish (John: Castilian Spanish from the Madrid area, in all games).** The title keeps its English name; in Spanish the small line under it is "Césped a raya" (John chose this, 2026-12-26). In the town, one language choice (`lmg3d_lang`) now counts for every game, Snow Way Out included. The word list for all games is `LANG_ES.md` in the game-kit repo; people keep their English names (Mrs. Peterson), and `dec()` writes 12.5 as 12,5.
- **2026-12-27, one feedback form for all games (John).** Every game opens this game's Google Form and puts its own name first in "where" (`openFeedback`, and the start-up error note), so the answers sheet shows which game it is about.
