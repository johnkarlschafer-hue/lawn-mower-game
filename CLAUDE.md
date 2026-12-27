# Grass Routes — notes for Claude

**Since 2026-12-23 the Game Studio project owns this game. Read `HANDOFF.md` first:** what is live, what is planned, save keys, the test robot and John's decisions.

A 3D browser game about mowing lawns: plan your route, mow long straight stripes, avoid overlap, finish fast with gas left. You start with Dad's old push mower and grow a small mowing business (customers, money, gas, wear, better mowers, helpers you hire).

Made by **John**, a primary-school teacher in Las Palmas (Gran Canaria). He is **new to Linux, coding and game development** — explain things simply, in plain English, and teach one useful Ubuntu / terminal / VS Code shortcut now and then as we go (not a list). He often plays on his phone, so test phone layouts too.

Live at **https://grass-routes.pages.dev/** (Cloudflare Pages, deploys automatically about a minute after `git push` to `main`). Also still at johnkarlschafer-hue.github.io/lawn-mower-game/ (GitHub Pages).

## Files

| File | What it is |
|---|---|
| `index-3d.html` | **The whole game** — one big file (~10,000 lines): HTML, CSS and one `<script type="module">`. three.js 0.160 comes from a CDN via the import map. |
| `lang/es.js` | Spanish text (`window.GR_LANG.es = { "English": "Español", … }`), loaded before the game script. |
| `index.html` | Only a redirect to `index-3d.html` (keeps the link-preview tags). |
| `fonts/` | Self-hosted fonts (woff2) + their OFL licences. No Google Fonts calls. |
| `functions/api/daily.js` | The Daily Yard board (a Cloudflare Pages Function with a D1 database bound as `DB`). Names are made up by the game (`BOARD_WORDS`), so players never type anything. Each result keeps its score parts, for tuning the lawn score with real players. |
| `functions/api/plays.js`, `plays.html` | The play log for all of John's games: how far players get and where they stop. See `HANDOFF.md`, section 1. |
| `sw.js` | Offline helper (service worker): game files network-first, three.js cache-first. Bump `CACHE` only if something gets stuck. |
| `manifest.json`, `icon-*.png`, `preview.jpg` | "Add to Home Screen" and the WhatsApp/social preview card. |
| `old-2d.html` | The first 2D Phaser version. Kept for history; not used. |

### Finding your way in `index-3d.html`
Big sections start with a `// =====` banner; smaller ones with `// ---- name ----`. Search for these:
SETTINGS · customers' yards (`YARDS`) · test lawn (`TEST_LAWN`) · Rainbow Meadow (`RAINBOW_YARD`) · mowers (`MOWERS`) · helpers (`HELPERS`) · SOUND (`SFX`) · THE LAWN (grass shaders) · SCENERY · THE MOWER AND THE WORKER (`buildMower`) · ANIMALS (birds, pets) · GAME STATE (`G`, `newRun`) · CONTROLS · PHONE CONTROL STYLES · MAIN LOOP (`update`) · PAUSE · HUD / RESULTS (`finish`, `lawnScore`) · THE BUSINESS (`career`) · test drive (`startTestDrive`) · feedback (`openFeedback`) · TITLE SCREEN (`showTitle`) · YARD EDITOR (`ED`) · DAILY YARD (`dailyDesign`).

Useful globals: `YARD` (current yard), `G` (current run: mower, cells, cut count, time), `RUN` (what kind of run: paid job, daily, test drive, secret…), `career` (the saved business), `MOWER` (current mower's stats).

## Rules that matter

### Every piece of text goes through `txt`
- Write UI text as a tagged template: ``txt`Mow the lawn` `` or ``txt`You earned $${pay}` ``.
- `txt` looks the English up in `lang/<code>.js`. Each `${…}` becomes `{}` in the key (or `{0}`, `{1}` to reorder). Missing lines fall back to English, so nothing breaks.
- Girl-player versions use the key with `@f` added (e.g. `"Welcome back!@f"`), only where Spanish needs it.
- Text written straight into the HTML (HUD labels, buttons, `title=` tooltips) is translated by `translatePage()` with the same list.
- **Never name a local variable `txt`** (the tag used to be called `L` and clashed with local variables).
- **When you add or change English text, add the Spanish line to `lang/es.js` too** (Spain Spanish: césped, jardín, cortacésped, desbrozadora, bidón, depósito; people's English names stay English).

### Look and feel: avoid the "made by AI" look
- **No emoji** in the UI. Use the hand-drawn SVG icons: `ic('name')` in code, `<i data-ic="name"></i>` in HTML.
- Fonts: **Barlow Semi Condensed** (printed text) and **Gochi Hand** (handwritten text). Never Fredoka, Inter, Poppins, Patrick Hand, etc.
- Palette: paper, ink, pencil grey, grass greens, red-pen red (`--paper`, `--ink`, `--pencil`, `--green`, `--red`). No neon, glow, purple gradients or glassmorphism.
- The "ghost" replay only appears in a helper's second training run. John found it confusing anywhere else.
- Credits say "Made by John Schafer" only.

### Every device
- Phones: `isPhone` = `(pointer: coarse)`. The "turn sideways" note is only for screens up to 700px wide (`UPRIGHT_PHONE`); tablets can play upright.
- The top bar squeezes below 1300px wide (CSS `@media (max-width: 1300px)`). When adding a HUD button, check an iPhone SE sideways (667×375) and a 1280 laptop: FINISH must stay on screen.
- Game controllers: `pollPad` / `padDrive` (RT go, LT reverse, stick steer, Start pause; D-pad + A/B work the menus). New keyboard shortcuts can be mapped with `pressKey`.
- `es-module-shims` (top of the file) lets older iPhones (before iOS 16.4) load the game.

### Saves
Progress lives in the browser's `localStorage` (keys start with `lmg3d_`), per web address. Don't rename keys without migrating old saves.

### Visitor counter
GoatCounter (`grass-routes.goatcounter.com`) counts visits on grass-routes.pages.dev only. `track('event-name')` records an event; `trackOnce()` only once per browser. Testing on localhost is never counted.

## Testing

Opening the file directly (file://) breaks the fonts and the Spanish file. Use a tiny local server:

```
cd ~/Projects/lawn-mower-game
python3 -m http.server 8000
```
Then open **http://localhost:8000/index-3d.html** (Ctrl+Shift+R reloads without the cache; Ctrl+C in the terminal stops the server).

Check after a change:
- the browser console (F12) shows no red errors,
- a phone-sized window too (F12 → the phone/tablet icon, landscape),
- Spanish (Settings → Language) if text changed.

Handy secrets for testing: `#rainbow` at the end of the address opens the Rainbow Meadow; `#daily=1` opens Daily Yard #1.

## Git

- Commit with a short, plain-English message that says what changed for the player.
- Claude commits and pushes finished changes (John's decision). A push to `main` goes live, so try unfinished work on a branch.
- Show him `git diff` / `git status` now and then, so he learns what they do.

## Ideas / next (see John's Todoist "Lawn Mower Game" project for the real list)
- Daily Yard board: built (2026-12-22). Look at the real results in the D1 database after a week or two and tune the lawn score again (SCORE_V; the server checks the same sums, so change both).
- Lawn score (cut 60 · straight lines 20 · little overlap 10, first 5% free · speed 10): tested with mowing robots on an open yard (2026-12-22), not yet with real players.
- itch.io page, trailer clip, Reddit posts, browser-game portals (Poki, CrazyGames).
- Maybe: a rewarded ad that doubles a job's pay, with an honest "that's about X minutes of mowing" comparison.
