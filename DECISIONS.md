# Grass Routes: decisions and the "later" list

Choices made while working on the game, newest first, with the reason. Dates are year-month-day.

## Decisions

### 2026-12-25: the bug hunt (John: "keep testing until they're finished")

- **Sound on iPhones:** Safari can report the sound as `interrupted`, not only `suspended`, and then the old check never switched it back on.
  `SFX.init` now resumes whenever the state isn't `running` (not while paused), and `touchend` counts as a tap too.
- **Older iPhones:** no `Object.hasOwn` and no `:has()` for anything that matters (both need iOS 15.4). The body classes `resultsopen` and `hastool` do that job.
  Two fingers or a double tap no longer zoom the page.
- **No more traps** (`SQUEEZE`): a mower could slide into a gap exactly its own size and never get out. When it hardly moves for a second it gets up to 4 units thinner until it is free.
- **Gas:** the can is as big as your biggest mower needs (`canSize`), and gas that doesn't fit after switching mowers goes back in the can (`fitTank`).
  A helper's day wage never takes your money below zero.
- **Shared yards are rebuilt from known parts** (`edClean`): the name and time from a link end up on the page, so a made-up link could have put code in the game.
  A new editor item or option must be in `ED` or in `edClean`'s lists, or it is dropped.
- A driveway car that would block the start is left out (`edCar`).
- A helper who trims reaches the fence corners now (`CREW.reach` 12, it was 11: they always missed one). At Pine Lake they still can't get between the house and the flower bed; you can.
- **The yard editor works upright** (the plan on top, the tools below), and touch buttons are at least 32 px.
- The "Hold GO" hint and the "sideways" tip wait until the job card is gone.
- A thumb still on GO from the last job no longer drives the next one or starts its clock (`letGo` in `newRun`).
- **Animals no longer freeze beside the mower** (`petFits`, `petDodge`): a startled cat or dog picked a new spot every frame while it was blocked, so it never turned round,
  and in small yards no spot counted as far enough. In a test with 150 starts per yard, about a quarter stayed longer than 5 seconds; now almost none do.
- **Held upright:** on hilly yards the camera stands further back (`CAMERA.hillsUp`), and the steering pad is low and wide, so the boy is always in view.
- **Notes wait** while the job card or the pause card is up (`note`).
- Jobs that don't pay don't promise tips, and an unfinished lawn isn't called a personal best.
- The person with the trimmer is always the right one: you as you chose (`setPlayer` rebuilds `trimMesh`), and a helper beside you in their own clothes (`crewStart`).
- **Medal times checked, not changed:** compared with the test robot, the six yards added on 22 December are as strict as the older ones.
  The robot gets lost with the tractor on Whitmore and Henderson, but random driving with it cut 100% of both, so those yards are fine.
- How the iPhone checks were done: WebKitGTK (Safari's engine on Linux, `webkit2gtk-driver`), not a real iPhone.
- 26 December, **playing without internet works** (`keep` at the end of index-3d.html, and `sw.js`). It didn't before: Cloudflare sends `index-3d.html` on to
  `/index-3d`, so the saved copy sat under another address than the one the home-screen icon asks for, and the engine was only saved on a second visit.
  Now one visit is enough. The name `grass-routes-v1` stands in both files: change both together.
- 26 December: a damaged save can't put "NaN" in the money, day or gas any more (`loadCareer`; good saves are untouched), and the yard editor keeps clear of a phone's notch.

### 2026-12-25: a faster start and a real neighborhood (John: "go at it hard")

- **Shaders are kept, not rebuilt** (`warmWalls`): three.js throws a shader away with the last thing that used it, so every new yard built about 20 of them again.
  The wait before a job is about a third of what it was. Shaders for Low graphics are made in the background before a phone switches to it (`shadersFor`).
- **Faster first start:** the engine's files are fetched all at once (`modulepreload`, below the import map) and it is the small version (`three.module.min.js`).
  When you import another three.js file, add a `modulepreload` line for it too. `tools/portal_build.py` takes those lines out again.
- **Fewer triangles on phones, about half** (`BOX`, `barC`, `leafBlob`'s `detail`): simpler pipes and branches in yards, and plain boxes for the neighbors' houses.
- **Even steps** (`evenStep`): movement uses a smoothed frame time, and any difference is paid back, so clocks and medals stay honest.
- **Houses have their own colors**, the neighbors' change per customer (`PAINT`), and four more stand across the street (`acrossHouses`). They follow the same fade rule.
- **Title:** on a wide screen the menu stands on the left beside a half-mowed, striped lawn (`dressTitle`, `titleCamera`). Starting a job wipes those stripes.
- **Lines of cut grass** are drawn as small blades instead of square dots. They lie in the same places as before.
- Behind the clipboard the game draws 12 pictures a second, to keep the phone cooler.
- Money is written the way people write it: $12, and $3.40 only when there are cents (`dollars`). The sums themselves did not change.
- On phones the "Mow the next lawn" button on the results card stays in sight at the bottom while the numbers scroll (`#results .btns.main`). Before, a player had to scroll past everything to find it. The driving hint no longer pops up over that card.

### 2026-12-24: smoother and prettier (John: "make things smoother and as pretty as possible")

- **Pieces are glued together** once a yard or a mower is built (`batchStatic`, `glueModel`, `glueLeaves`; the idea comes from Snow Way Out).
  About 300 to 430 drawing orders a frame instead of 1,800 to 3,500. It looks the same; `?batch=off` in the address switches it off to compare.
  A piece that must move or change after it is built needs `userData.live = true`, and a new joint in `buildMower` must be listed in `glueModel`.
- **The grass is planted in tiles** (`plantGrass`), so tiles off the screen are skipped, and far tiles show fewer tufts (`thinGrass`).
- **On Auto, phones start sharper** (`SHARP`: 1.5, then 1.25, then 1) and give up sharpness before grass if they fall under 45 frames a second.
- **The sky is our own** (`skyLook`, `SKY_LOOK`): blue with drifting clouds and hills on the horizon, one look each for sun, rain and snow. It replaced three.js's Sky,
  which came out white. `low` in a look must stay the same as the fog color. The haze now matches on Low graphics too.
- The light is still a warm late afternoon, only less orange, so concrete looks like concrete. Rainy days are brighter.
- Gusts run through the long grass, water ripples (`waterMat`), and the street has an asphalt picture.
- None of this touches driving, scoring, money or saves.
- 25 December: see-through walls are prepared while a yard loads (`warmWalls`). Before, the first time a house faded the phone had to build about 9 new shaders mid-game.
- 25 December, first lawn: at 90% the last bits cut themselves in a wave that runs out from the mower (`finishFirstLawn`), and the card waits 0.8 seconds so you see the lawn.
  The driving buttons hide while a results card is open. Long grass is a little brighter and the trees lost their yellow patches.

### 2026-12-24: the handle stays down, and buildings fade only when they hide you (John)

- **The push-mower handle stays down when he walks in a line**, both hands on it, arms out. Before, it tipped nearly upright all
  the way along every fence. It now tips up a little (`KIDSTEP.raiseMax`), and only while the mower is really turning. A grip that
  pokes through a fence for a moment is better than an upright handle.
- He stands a step further back, so his arms are out. Uphill he leans in and his elbows bend (`hillLean`, `elbowAt`).
- **A building fades only when it stands between the camera and you.** Being close to it, or it filling the screen beside you, is no
  reason any more (this replaces those two rules from 2026-12-23). `updateFading` tests the real walls and roof, not the box around them.
- **Trees never fade.** They can hide you for a moment (about 4% of random views). John isn't sure they ever need to fade.
- Checked with 4,800 random views over 12 yards: buildings faded for no reason in 1,458 before and 0 now, and a building left solid
  hid the player in 0.

### 2026-12-23: nothing big may block the view (Game Studio thread)

- John's daughter got a roof across most of her screen in the unicorn yard. The old rule faded a building only when it was exactly
  between the camera and the player, the neighbors' houses and the trees outside the fence never faded, and on hills the camera could
  end up inside a house.
- `updateFading` now fades a thing when the camera is in it or nearly, when it hides you or the ground beside you, or when it is
  nearer than you and covers over 14% of the screen (`FADE`). Things further away than you stay solid.
- Fading, not moving the camera: a camera that jumps is more confusing than a see-through roof.
- Anything tall that is added to a yard must go in `fadeables` (use `fadeable(group)`; its materials must not be shared with other things).
- Checked with 6,000 random views over 24 yards: views with more than 30% covered went from 94 to 0.

### 2026-12-23: the first minute (Game Studio thread)

- **A new player's first job is a tiny corner of Grandpa's lawn** (`FIRST_LAWN`), about half a minute. His full yard comes from the
  second visit on. In the old first job the lawn never ended by itself at 100% (219 trimmer edge spots were left), and an early Finish
  tap or an empty tank gave "Not finished".
- **It can't be failed.** No gas use, no edges, no Finish button, no clipboard button while mowing. At 90% (`FIRST_DONE`) the last bits
  cut themselves. The arrow helps from the start, and there is no "overlap" scolding.
- **It keeps the id `grandpa`**, so pay, tips, stars and new customers run through the same code. Pay and the career save are unchanged.
  Its records are separate (`v: 'first'`). A half-finished one is saved with `first: true` in `lmg3d_run`.
- **You start on the grass**, not on the driveway, and the card sits at the top so the lawn is visible.
- **Counting new players:** `new-1-loaded`, `new-2-first-input`, `new-3-mowing`, `new-4-first-lawn-done`, then `back-next-day` and
  `back-within-week`. The older `came-back-day-N` skips players who never finished a lawn, so it can't answer "who came back".
  A new save key, `lmg3d_first_day`, holds the day of the first visit. It stays in the browser.
- **Notes stay off the website:** `_redirects` (Cloudflare) and `_config.yml` (GitHub Pages) keep notes and tools out. The GitHub
  repo itself is public, so this is tidiness, not secrecy: never put a secret in the repo.

### 2026-12-22: release polish pass (Game Studio thread)

- **Every counted blade must have a way in.** The game used to count grass as mowable if the mower fitted
  on top of it, even when no path led there (Maple Hill on the 61" zero-turn had a third of its lawn in
  pockets it could not drive into). `reachable` now walks outward from the start spot, so only grass the
  mower can really drive to is counted for it. Grass in a gap too tight for the big mower goes to the push
  mower on the trailer (if you have one), then to the trimmer, and only then is dropped from the job.
- **A hint instead of a hunt.** When only "too tight" grass is left, the game says so and points to the
  trailer. Players should not circle a lawn looking for grass they cannot cut.
- **Edge tolerance scales with the mower.** A blade only counts for a mower if the deck covers it with a
  little to spare (half the gap between deck and body, 0.5 to 2 units). A fixed 2 units cost the tractor
  and the 21" push mower up to 3.6% of their grass.
- **Six more customers, not new game modes.** Mrs. Nakamura, the Garcias, Fire Station No. 3 (summer 1),
  the Town Library, the Delgados' farm (summer 2) and Pine Lake Campground (summer 3). The game is close to
  release and is the base for the town app, so the pass added content inside the systems that already
  exist (yards, props, yard changes) and left the business rules, the save and the money code alone.
- **Old yards keep their look.** Each yard now has its own `seed` for grass tufts, flowers and animals, so
  adding or re-ordering customers does not reshuffle the yards players already know.
- **The Daily Yard does not use the new props yet.** Everybody gets the same Daily Yard from its number;
  adding props to the generator would change today's yard for some players and not others.
- **Collision stays a circle.** The tractor's nose and the zero-turn's tail poke past the collision circle
  and can clip a fence. Fixing it changes where every mower fits, which changes medal times and reach on
  every yard. Not worth the risk this close to release.
- **Riding mowers lean in turns, walk-behinds don't.** A small roll (under 3 degrees) gives riders weight.
  On walk-behinds it would pull the handle away from the kid's hands.
- **Top bar on small phones:** the mower and trimmer buttons show only their icon below 900 px wide. In
  Spanish at 667 px the labels ran into the clock.

## Later (not built)

- Nose and tail collision for the riding mowers (see above).
- Fold the helpers' "Teach" buttons on the clipboard once there are three or more helpers.
- New props (pond, trampoline, sandbox, picnic table, gazebo, flagpole) in the Daily Yard, switched on
  from a future day number so one day's yard is the same for everyone.
- Upright phone: the steering pad's hint text sits a few pixels outside its box.

## How this pass was tested

A robot (Playwright, kept outside the repo) mowed yards to the end with the game's own driving code, a
second script compared the counted grass with an independent drivable-path check for every yard and
mower, and a third walked the menus at 844x390, 667x375 and 390x844 in English and Spanish.

## Odd Jobs Town in 3D (2026-12-23, Game Studio)

The town's choices and its later list are in `TOWN_PLAN.md`, section 8. The short version:

- 2026-12-23 The town and the 3D leaf job live in `town/world3d.js`. `town/build.py` pastes that file onto the end of the game's script, so `index-3d.html` is not edited and the live site is not touched. Why: `main` is the live game, and the town is not ready for players.
- 2026-12-23 The build swaps three lines of the game (the start line, the starting money, the Spanish script line) and stops with an error if one of them has changed. Why: a silent miss would give a town with a broken wallet.
- 2026-12-23 Each job is its own unit (John's rule): `python3 town/build.py --leaf` makes Leaf Me Alone 3D alone, with its own save and no town wallet. The wallet (`town/town.js`) only listens to what games save.
- 2026-12-23 The leaf job keeps its own save keys (`leafme_career`, `leaf3d_best_<yard>`), not `lmg...`. Why: the same save works for the 2D and 3D leaf game. If a site's cloud save copies only `lmg` keys, add these there.
- 2026-12-23 The town stays on branch `claude/project-thread-flm4x6` until John has played it. Merging to `main` would put `town/` files on the live site, though not into the game.
- 2026-12-24 A reason to drive (town/play3d.js): each town day has three jobs with a $20 bonus, the first day is always lawn, leaves and windows, there is no timer and nothing to lose. Arrows on the road, a pin and a note in the corner lead to the job; 14 coins worth $1 lie on the streets each day. Why: without a goal the town was only a long menu.

## 2026-12-24: the town gets a story (John picked "build this plan")
- Goal: your own shop on Main Street. One thing to buy next, at the Tool shop, and each one opens a job: ladder $60 (windows), apron $90 (bakery), fork $120 (garden), detector $150 (beach), hay sides $200 (hay), shop $500. Lawns and leaves are open from the start. Prices are first guesses.
- Each job has 2 goes a day. A "go" is pay arriving (pays within 40 seconds count once). You stay in a job until you leave or its goes are used up. You end the day from the Jobs list or the corner note.
- This replaces "3 jobs a day with a $20 bonus". The save is `town_story`.
- The shop itself is only a purchase and a message for now; a shop building you can see is on the later list.
- Leaf blower: no button (John found BLOW buttons "extremely confusing"). It blows by itself while you walk towards the tarp's side and rests otherwise, like the 2D game. One stream, the same push everywhere, leaves drift to its middle, and the white shape on the lawn shows it. No wind gusts with it.
- See-through: the camera thread's new rule (only what is really between camera and player). Town trees are never see-through.

## 2026-12-24, later: the town is only the map (John changed their mind after playing the story version)
- Gone: the shared shop goal, the shared wallet, the daily limits, coins and the tool shop menu. Each game keeps its own money, upgrades and progress, and you stay in it until you choose to leave. This replaces the story section above.
- The seven yards Grass Routes and Leaf Me Alone share are real houses on a new street, Orchard Road, south-east of Main Street. Knock on a door to mow or clear that yard. A mown lawn shows stripes; leaves stay until that yard is cleared.
- Driving is optional: the Jobs list has Show the way (arrows) and Go (straight there).
- Money inside the town is shown in whole dollars. The live Grass Routes site is not changed by this.
- Later list: the rest of Grass Routes' customers as houses, more homes round Main Street, a sign on a house when its job is done.

## 2026-12-24: polish pass on the town (same map)
- Smoother: the town's shadows are redrawn only when the truck has moved on (not every frame); the truck, trailer and load are glued into a few pieces and use a soft patch of shade.
- Prettier: street edge lines, crossings, lamps, awnings, planters, benches, driveways and garden bushes; wheels that turn and steer; lighter grass and a sunnier light, only in the town (Grass Routes is untouched).
- Job rings only show when you are close, so they stop cluttering the road.

## 2026-12-25: more life in the town (looks only)
- Lighter shapes in the town (about half the triangles), road layers so paint never flickers, neighbors out walking (they wave and step aside), birds, chimney smoke, a rippling sea with washing foam, one birdsong now and then, a one-line first-drive hint. Nothing new to bump into and no rule changed.

## 2026-12-25: John drove the town and it did not feel like his town

- Orchard Road is now built by Grass Routes' own yard builders (house, fence, driveway, trees, beds, things in the yard) at the size you mow them, so each customer's place is recognizable on sight. The town got wider (4800) and taller (2950) to fit them.
- The pickup has weight (slower pull-away, braking distance, coasting, a steering wheel that takes a moment) and turns about its back axle. The trailer follows real hitch geometry: backing up it swings the opposite way and folds if you keep going. After about 1.6 s of being wedged it gives way, so nobody is stuck for good.
- The beach is a small cove at the far end of Beach Road, away from the houses.

## 2026-12-25 (evening): one package for a first tester
- The town plus every game is copied to `play/` in the private game-kit repo (branch claude/project-thread-flm4x6), not here: this repo is public and the five 2D games' repos are private.
- `town/build.py` makes every build work on older iPhones (no `inset`, plain height beside `dvh`, no `:has()`) and wakes iPhone sound after an interruption. Game repos are not edited for this.
- A new player gets one suggested first job (Grandpa's lawn) and then one "try next" hint at a time. It can be switched off with a tap.
- Checked in Chromium at phone sizes and in WebKit (desktop build). Not checked on a real iPhone.


## 2026-12-26: polish round on the test package
- Snow Way Out is in the package, reached from the snow pond. Its lawn saves are kept apart from Grass Routes' own (`snowway_` prefix), because both games were made from the same code and use the same keys.
- Town messages sit below the map on an upright phone, between the job button and the map on a sideways one, and hide while a card is open. The "Hold GO" hint is not repeated in town, since the welcome card says it.
- `town/test/full.js` runs the whole package on phone-sized screens (driving, every game, layouts, saves, Snow). Her link only gets builds that pass it.

## 2026-12-26, morning: before the first tester
- Leaf yards in town: GO reads WALK, the pad swivels him on the spot, and the blower runs while he faces the tarp and a thumb is down, walking or not (John: he wants to stand and swing it). Not yet tried by him.
- All games are in Castilian Spanish when the phone is in Spanish. One choice (`lmg3d_lang`) covers the town and every game.
- Snow Way Out stays pinned in `town/build.py` (17cd2d6). Move the pin only to a commit its thread says is ready for the town.
