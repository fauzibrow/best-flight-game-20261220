[![make.fun](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/fauzibrow/best-flight-game-20261220/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/fauzibrow/best-flight-game-20261220/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

# Senku Air Run — Ring Runner

A complete flight game for the [make.fun](https://make.fun/bounty/best-flight-game-20261220-1200) competition "Make the best flight game" (`best-flight-game-20261220-1200`).

Fly a trainer aircraft across a dusk archipelago: take off from the runway, thread five golden rings, then land back on the runway before your fuel runs out. Pure Canvas 2D pseudo-3D — no libraries, no network requests, everything under `game/`.

## How to play

Open `game/index.html` in desktop Chrome and press **Space** (or click **Start Flying**).

| Key | Action |
|---|---|
| `W` / `S` | Throttle up / down |
| `A` / `D` or `←` / `→` | Bank and turn |
| `↑` / `↓` | Pitch up / down |
| `Space` | Flare / brake |
| `P` | Pause |
| `M` | Mute |

Mind your fuel: full throttle burns it fast, and flying too slow stalls the plane. A soft touchdown scores a "GREASED LANDING +500"; a hard one bounces and takes damage.

## Layout

- `main.ts` — builds the submission dossier (`dossier.json`) from `game/` + `screenshots/`
- `game/` — the playable game (static files only)
  - `game/src/config.js` — tuning numbers and palette
  - `game/src/input.js` — keyboard + mouse input
  - `game/src/flight.js` — flight model: throttle, lift, bank, stall
  - `game/src/terrain.js` — seeded procedural archipelago, runway, rings
  - `game/src/world.js` — state and fixed 1/60 s step: mission, rings, fuel, crashes, landings
  - `game/src/render.js` — sky, sea, terrain, runway, rings, chase-view aircraft, cockpit overlay
  - `game/src/hud.js` — altimeter, airspeed, heading compass, throttle, fuel, mission timer
  - `game/src/audio.js` — WebAudio synth: engine hum, ring chime, stall warning, landing thud
  - `game/src/shots.js` — deterministic screenshot staging (`?shot=` + `stageShot()`)
  - `game/src/main.js` — boot, loop, title / play / paused / game-over screens
- `screenshots/` — four deterministic renders of the game's own code (1280×720):
  1. `1-cover.jpg` — chase view toward the runway with two gold rings ahead
  2. `2-rings.jpg` — threading ring 3 of 5
  3. `3-lowpass.jpg` — low pass over the sea
  4. `4-landing.jpg` — final approach, flare prompt, PAPI lights on

## Screenshots

Screenshots are staged deterministically: `game/index.html?shot=cover&seed=7` (and `rings`, `lowpass`, `landing`) autopilot the real rules forward and set `window.__shotReady` when the frame is ready to capture. See `shots.json` for the mapping.

## License

MIT — see `LICENSE`.
