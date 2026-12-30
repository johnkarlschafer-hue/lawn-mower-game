# Grass Routes: decisions and the "later" list

Choices made while working on the game, newest first, with the reason. Dates are year-month-day.

## Decisions

### 2026-12-30: pictures can't go missing

- John's Android phone emptied a picture of Pane Relief while it was being painted: a house was gone. The pictures here (grass, roofs, walls, sky) had the same risk.
  `canvas2d` now paints in ordinary memory, where the phone can't lose them. Only the mini-map stays on the graphics chip (`live = true`), because it is painted on while you mow.
- If a live one is lost while you play, the game saves, reloads and carries on (`GFX.recover`), at most once a minute. Before, that only happened when you came back from another app.
- Not confirmed on a real phone.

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

- 2026-12-27 **One play log for all games, on our own server** (John: "something inside the game, and we take it out when it's not allowed"). GoatCounter only counts separate events, so it can't say where a visit ended. This one keeps the steps of a visit together, uses the Cloudflare database Grass Routes already has, costs nothing, and John reads it on one page (`plays.html`).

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
