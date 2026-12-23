# Grass Routes: decisions and the "later" list

Choices made while working on the game, newest first, with the reason. Dates are year-month-day.

## Decisions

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
