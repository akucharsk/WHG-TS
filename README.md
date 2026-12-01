# NeoWHG

A precision dodge game for the browser: steer a square through storms of orbs, grab every coin, then make it to the portal.

**Play it:** https://neowhg.pages.dev

## Credit

NeoWHG is built on top of the classic **[World's Hardest Game](https://poki.com/en/g/worlds-hardest-game) by Snubby Land**. The red square, the blue dots, the yellow coins and the green safe zones all come from it. It deserves the credit, so go play the original on [Poki](https://poki.com/en/g/worlds-hardest-game). The levels here are new, and the *OG* theme brings back the original's look as one option among several.

## Where it comes from

The repository is called `WHG-TS` because it's the TypeScript version of [WHG](https://github.com/akucharsk/WHG), a five-level pygame prototype. The original Python code lives untouched in [`legacy/pygame/`](legacy/pygame) and the full original commit history is kept in this repo.

## What's new compared to the pygame version

- **Runs in any browser.** Canvas rendering scaled to the window with crisp HiDPI output. Works with a keyboard, a gamepad, or a touch screen (drag anywhere to steer).
- **62 levels in 7 chapters.** The 5 original levels are ported formula by formula from `levels.py`; the rest are new and grouped into themed chapters:

  | # | Chapter | Levels | What it's about |
  | --- | --- | --- | --- |
  | 1 | Prototype | 1–5 | The five levels of the original pygame build. |
  | 2 | Rewrite | 6–12 | New mechanics: orbs riding loops around pillars, corridors with side pockets, counter-rotating rings, meshed gears, city-grid traffic and a spiral finale. |
  | 3 | Traffic | 13–22 | Lanes, booths and junctions full of bouncing orbs. Read the flow and slip through the gaps. |
  | 4 | Orbits | 23–32 | Everything turns: revolving doors, birdcages, moons, clockwork and an orrery. |
  | 5 | On Rails | 33–42 | Every orb rides a fixed track: lifts, shuttles in sidings, trains, figure-eights and sliding walls. Learn the timetable. |
  | 6 | Labyrinth | 43–52 | Branching corridors, dead ends and guarded doorways: hedge mazes, portcullises, pendulums, catacombs and a ring-hall finale. Plan your route. |
  | 7 | Overdrive | 53–62 | The final stretch, with every mechanic at once and faster than ever: pistons, gauges, cams, gearboxes, revolving doors, a pit lane and a two-ring finale. |
- **Every level is proven beatable.** A brute-force solver in the test suite simulates every reachable position frame by frame and checks there's a death-free route through all coins to the finish. New levels must pass with every orb 2 px bigger than it really is, so there's always some slack.
- **Steady physics.** The simulation runs at a fixed 60 Hz like the original `clock.tick(60)` and is interpolated for rendering, so it plays the same on 60, 120 or 144 Hz displays.
- **Fairer collisions.** Orbs use round hitboxes instead of squares. The player slides flush against walls, and floors are any union of rectangles, so the player is no longer required to fit inside a single one.
- **Checkpoints bank coins.** Coins you're carrying are lost when you die, but the ones you've brought to a checkpoint stay collected. The portal shows how many coins are still missing.
- **Progress & settings** (unlocked levels, best deaths and times per level, sound, timer, screen shake) are saved in `localStorage`. Nothing leaves your browser.
- **Looks and themes, including your own.** A theme is a *look* (how things are drawn) plus a palette, and the menus restyle to match:

  | Look | Presets | What it's like |
  | --- | --- | --- |
  | Flat | OG, Midnight, Paper | The original game's style: flat colours, a checkered floor, black outlines, no glow or particles. You just fade out when you die. *OG* is the classic lavender and checkerboard. |
  | Neon | Neon (default), Synth, Ember, High contrast | The rewrite's first look: glowing shapes on a dark grid, with particles, ripples and screen shake. |
  | Pixel | Arcade, Pocket | Everything drawn in 3 × 3 blocks at 320 × 240, with spinning coins, bevelled sprites and a bitmap font. |
  | Blueprint | Blueprint | Linework and hatching on drafting paper. Coins are centre marks, and the portal gets a callout. |

  The theme editor (title screen → Theme) lets you duplicate any theme, switch its look, recolour the player, orbs, coins, checkpoints, portal, floor, checker/grid, walls and background, and swap themes with friends as `WHG1.…` share codes (older `TS1.…` codes still import). `?theme=og` in the URL switches theme directly. Custom themes are stored locally with your progress.
- **Juice where the look wants it.** Neon has particles, screen shake and checkpoint ripples, Pixel bursts into blocks, and Flat stays as plain as the original. Sound effects are generated with WebAudio, so the game ships no audio files.
- **The cheat console is still here.** Press <kbd>Left Ctrl</kbd> (or <kbd>`</kbd>) and use the original commands. Runs where you cheated don't count toward best scores.

## Controls

| Key | Action |
| --- | --- |
| Arrows / WASD / gamepad / touch drag | Move |
| <kbd>Esc</kbd> / <kbd>P</kbd> | Pause |
| <kbd>R</kbd> | Restart level |
| <kbd>M</kbd> | Sound on / off |
| <kbd>Space</kbd> | Speed the orbs up (the original's hidden hard mode) |
| <kbd>Left Ctrl</kbd> / <kbd>`</kbd> | Cheat console |

Cheat commands: `gamerule.god=True`, `gamerule.god=False`, `gameplay.coins.collect=all`, `gameplay.enemies.neutralise=all`, `gameplay.level.switch=<n>`, `gameplay.progress.deaths.remove=all`, `cheats.disable`, plus new `gameplay.levels.unlock=all` and `help`.

## Development

```bash
npm install
npm run dev        # http://localhost:5173 — add ?level=N to jump into a level, ?theme=<id> to switch theme
npm test           # unit tests + the solvability check for every level
npm run build      # typecheck + production build into dist/
npm run deploy     # build and publish to Cloudflare Pages (neowhg.pages.dev)
```

`npm run deploy` publishes to the `neowhg` Pages project in the *vibe-projects* Cloudflare account. Log in with `wrangler login` as a member of that account, or set `CLOUDFLARE_API_TOKEN` to a token with **Account → Cloudflare Pages → Edit** on it.

### Project layout

```
src/
  engine/     geometry, input (keys / touch / gamepad), WebAudio sfx, localStorage
  game/       constants, World simulation, enemies, renderer, themes, cheat console
    looks/    one painter per look: flat.ts, neon.ts, pixel.ts, blueprint.ts
  levels/     classic.ts (ported pygame levels), fresh.ts (Rewrite chapter), packs/ (later chapters),
              index.ts (chapter order), map.ts (tile-map parser), helpers.ts (orb builders)
  sim/        solver.ts — brute-force death-free route search used by the tests
  ui/         menu screens
legacy/pygame/  the original game, unchanged
```

### Adding a level

New levels are drawn as 20 × 15 tile maps (48 px tiles). Each chapter lives in its own file (`src/levels/fresh.ts`, `src/levels/packs/*.ts`) and is listed in `src/levels/index.ts`:

```
' ' wall   '.' floor   'S' spawn   'C' checkpoint   'F' finish   'o' coin
'>' '<' '^' 'v' bouncing orb moving that way   'x' static orb
```

Orbs that move along a path or orbit a point are added in code (see `carousel`, `ring`, `spoke`, `orbiter`, `patrol` and `bouncer` in `helpers.ts`). Run `npm test` and the solver will tell you whether the level is still beatable.
