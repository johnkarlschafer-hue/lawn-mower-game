# Odd Jobs Town: plan for the Android app (written 2026-12-20, nothing built yet)

One Google Play app that holds John's odd-jobs games with **one wallet, one save and one tool shop**.
Grass Routes is the base and the first job. Target: in the Play Store by the end of January 2027.

## 1. What Grass Routes already gives the town
- A finished business loop: `career` save (money, owned machines, days), the shop with `nextGoal` + `buyThing`
  (saving goal and Buy button on the results card), the come-back-tomorrow stamp card (`checkVisit`).
- `window.__PORTAL`: one switch that already turns site-only parts off for CrazyGames and Newgrounds.
  The app becomes one more portal: `__PORTAL = 'town'`.
- `tools/portal_build.py`: already packs three.js inside a zip with no internet needed. That zip is what goes in the app.
- Phone work that took weeks: automatic graphics quality, the reload after Android wipes the graphics
  (contextlost + mid-yard save), touch styles, game controllers, Spanish (`txt`, `lang/es.js`), sound made in code.

In the app build, `__PORTAL = 'town'` also switches off: GoatCounter, the feedback form, the itch.io link
and the CrazyGames SDK (a kids' app must not send players to outside sites or collect data).

## 2. How the town works
- **Town map**: one screen drawn in code, a street seen from above. Each building is a job: the lawns
  (Grass Routes), the shop fronts (Pane Relief), the big yard with trees (Leaf Me Alone), the farm at the edge
  of town (Bale Out). Snow Way Out arrives later as "winter comes to town". Tap a building to go to work.
- **Wallet**: one money total in `town_wallet` (localStorage). Each game keeps its own save as today
  (`lmg3d_career`, `leafme_career`, ...), but its money reads from and writes to the wallet when `__PORTAL === 'town'`.
  Grass Routes: about 7 places that touch `career.money`.
- **Tool shop**: a town screen that lists every game's machines in one place (mowers, blower, squeegees, tractor
  parts), bought with the one wallet. The in-game shops stay; they just spend the same money.
  Cross-game perks (gloves that pay more everywhere, a truck) go on the later list.
- **How a game plugs in**: each game sits in its own folder (`games/grass-routes/`, `games/pane-relief/`, ...)
  and opens as its own page, so only one game is in memory at a time. Each game loads one small shared file,
  `town.js` (about 100 lines): `TOWN.money()`, `TOWN.spend(n)`, `TOWN.earn(n)`, `TOWN.owns(id)`,
  `TOWN.unlocked()`, `TOWN.home()` (back to the map). Phaser games call it from their results scene;
  Grass Routes calls it from `saveCareer`.
- **Code**: a new private repo `odd-jobs-town` holds the map, `town.js`, the shop and a build script that
  copies each game's portal build into `games/`. The game repos stay as they are.

## 3. Android wrap: Capacitor, not a Trusted Web Activity
- Google's Families policy refuses apps that are "merely a webview of a website", and a TWA *is* the website.
  Capacitor puts all the files inside the app: works offline, loads instantly, passes that rule.
- Landscape only. One Android build made by GitHub Actions (free), so John never installs Android Studio.
  The upload key is kept as a GitHub secret; Google holds the real signing key (Play App Signing).
- **One purchase: "Unlock the whole town"** (suggest EUR 3.99), through Google Play Billing with a free plugin.
  Free part: Grass Routes' first summer and the first two jobs of every other game.
- **Recommendation: no ads in version 1.** In a kids' app every ad must come from a Families-certified SDK,
  never personalised, plus extra privacy work. Without ads the purchase is simply "unlock everything", the
  privacy policy is one honest paragraph (no data leaves the phone), and review is easier. Ads can come later
  if the numbers say so.
- Families checklist: target ages declared honestly (6-12 and 13+), no AD_ID permission, no location,
  no outside links, game money never looks like real money, the Buy button sits behind a parent check
  ("hold for 3 seconds" or a sum), privacy policy page on the Cloudflare site, data safety form says "no data collected".

## 4. Date by date
Change from the first draft: **start the 14-day test with Grass Routes alone, as the town app's first version**.
The 14 days count per app, so a separate Grass Routes app would need its own 12 testers and its own 14 days.

| When | What |
|---|---|
| Now to Dec 23 | John opens a Play Console personal account (identity check can take days). Claude wraps Grass Routes in Capacitor as Odd Jobs Town 0.1 (only the lawns open on the map). The app id (e.g. `com.johnschafer.oddjobstown`) can never change: John picks it. |
| Dec 24 to 27 | Upload to closed testing; 12 testers opt in. Their 14 days end about Jan 10. |
| Dec 28 to Jan 4 | Build the town: map, wallet, shop, `town.js`; plug in Pane Relief and Bale Out (the two Emma likes). Leaf Me Alone joins only if its blower choice and feel pass are done; otherwise the first update. |
| Jan 5 to 7 | The unlock purchase, parent check, privacy page, store listing, screenshots. |
| Jan 8 | The full town goes to the same testers as an update. |
| Jan 10 to 17 | Apply for production (Google says review usually takes 7 days or less). Testers keep playing. |
| Jan 18 to 25 | Fix what testers found; release to production. Live in the last week of January. |

If the early start slips, the original path still works (test Jan 8 to 22, apply Jan 22), but any delay
in Google's review pushes launch into February.

Testers: real people from John's school, family and friends, 18 or over with a Google account on Android.
Paid tester services exist, but Google asks about tester engagement when you apply, and bought testers
rarely play; use them only to top up the count.

## 5. Costs
| What | Price |
|---|---|
| Google Play developer account | US$25, once (needed) |
| Google's share of each purchase | 15% (taken from sales, nothing up front) |
| Capacitor, Android tools, purchase plugin, GitHub Actions builds | free |
| Privacy policy page | free (on Cloudflare) |
| Paid testers (optional, not recommended) | about US$10 to 30 for 12 |

Before switching on sales: the Play Console asks whether you are a "trader" (EU rule), and a trader's
address and phone show on the store page. Ask a gestor how app income is declared in Spain.

## 6. Later list (not in version 1)
Snow Way Out (winter update), Tide and Seek, ads, cross-game perks, free single-game apps that link to the town,
an iPhone version, online leaderboards.

## 7. First town shell (built 2026-12-22, web demo, not the Android app yet)
Code in `town/`: `index.html` + `map.js` + `town.css` (the map, job cards, tool shop), `town.js` (the shared wallet),
`build.py` (puts it together in `dist/town/`; `--demo` makes the private Claude demo copy). Try it:
`python3 town/build.py && cd dist/town && python3 -m http.server 8000`.

Decisions (logged here, change any of them):
- The games' code is not changed. `town.js` loads first in each game page, sets `__PORTAL = 'town'`, adds a
  "Town" tab on the left edge, and watches each game's saves: Grass Routes' and Leaf Me Alone's saved money is the
  wallet; Pane Relief and Bale Out have no money, so the town pays when they save a score
  ($35 a new building / $15 again; $20 a new field / $8 again, plus $3 a bale).
- The tool shop sells Grass Routes' blade and mowers and the Leaf Me Alone blower with the one wallet. The prices
  are copied from the games: update `MOWERS` in `town/map.js` if they change.
- A new Grass Routes business starts with the wallet's money (at least its usual $15). This is the only change to a
  game, made in the town copy by `build.py` (one line in `newCareer`); the Grass Routes repo itself is unchanged.
- Snow Way Out shows as a locked corner (winter update). Tide and Seek is not on the map yet.
- The games come from their working branches (Pane Relief `claude/project-thread-uleipd`, Leaf Me Alone
  `claude/project-thread-697pgj`, Bale Out `claude/project-thread-xj85cb`), listed in `town/build.py`.
- 2026-12-22 One small "For grown-ups" link in the corner of the map (an optional coffee for John on Ko-fi, behind a sum
  written in words; `town/grownups.js`, copied from game-kit). The games inside the town hide their own link, so there is only one.
  `build.py --play` leaves it out: Google Play lets a tip skip its billing only if all of it goes to the creator and it
  unlocks nothing, and the rules for children's apps come on top. Decide again when the app is ready for review.

## 8. The town in 3D (built 2026-12-23, replaces the flat map of section 7)
John's call after CrazyGames turned Grass Routes down: one bigger game, in the 3D look of Grass Routes and Snow Way Out.

- `town/world3d.js` is pasted onto the end of Grass Routes' game code by `town/build.py`, so it uses the same engine
  (houses, trees, cars, the worker, camera, phone controls, sounds). `index-3d.html` is read, never changed; the build
  stops with a clear message if one of the three lines it swaps has changed.
- **The town**: you drive Dad's pickup. Each job has a yellow ring on the road and its name above it; stop there and tap
  the button. A "Jobs" list opens any job without driving (short play sessions, small children).
- **Grass Routes** opens in place (it is the same page): its clipboard's Menu button is now "Town".
- **The 2D games** (Pane Relief, Dough Nut, Weed It and Reap, Tide and Seek, Bale Out) open unchanged in a frame over
  the town, each with its "Town" tab. Their pay reaches the wallet through `town/town.js` as before.
- **Leaf Me Alone in 3D** (the test for turning yard games 3D): the 2D game's leaf rules, in Grass Routes' own yards
  (seven so far), with Grass Routes' worker and controls. Rake first, the blower costs $40. Progress is saved where the
  2D game saves it (`leafme_career`); best times in `leaf3d_best_<yard>`.
- **Each game also stands alone** (John, 2026-12-23): `python3 town/build.py --leaf` makes `dist/leaf-3d/`, the 3D leaf
  game with no town and no wallet, for game sites. The wallet and a site's SDK stay thin layers outside the game.
- Snow Way Out is a signpost by the frozen pond until it joins.

Decisions (change any of them):
- The blower blows where you face and rests while you face away from the tarp. With the rake the worker walks
  backwards and pulls it. A yard is done at 92% of 300 leaves. Medal times are generous guesses, not yet tuned.
- The town's small pieces are glued into bigger ones (`twGlue`) so a phone draws about 380 things, not 2,300.
- The flat map (`map.js`, `town.css`, the old `index.html`) was deleted; its tool shop moved into `world3d.js`.

Later: the leaf yards from Snow Way Out (Novaks, church, Mrs. Bell, the shop), Weed It and Reap in 3D, a kid on a
bike instead of the pickup, people and traffic in town, Grass Routes' settings page from the town, a slimmer
stand-alone leaf build (it still carries all of Grass Routes' code).
- 2026-12-24 Dad's pickup tows a trailer whose load shows the job (John's yes). It takes the load of the last job you pulled up at. It is for looks only: the truck's collisions ignore it, and backing up straightens it. Trailer upgrades: later list.
- 2026-12-24 Today's jobs, a route with arrows, coins, a horn and a way back from each job are in `town/play3d.js`. Later list: named customers per job, buildings that change as you earn, people and traffic in town, snow as a job.
