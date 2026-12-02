# Ridgeway Rush

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Tianchen0012/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Tianchen0012/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A top-down 2D racing game: three laps of the Sunset Ridge Circuit against
three rivals, from a standing start under the lights to the chequered flag.

## The race

You drive **Ember** (orange) against Mara in **Tide** (teal), Ivo in
**Comet** (violet) and Juno in **Wasp** (lime). The circuit has a long main
straight, a sweeping right-hander, an S-curve over the top and a tight
hairpin on the left — brake early for the hairpin, carry speed through the
sweeper, and the field stays close all race thanks to a little rubber
banding. Cutting across the grass slows you down, and a lap only counts
once you have passed every checkpoint in order, so there is no shortcut.

## How to play

Serve `game/` with any static server (for example `node serve.ts` from the
repo root) and open `game/index.html` in desktop Chrome. No network
requests, no external assets, no build step.

- **↑ / W** — accelerate
- **↓ / S** — brake, then reverse
- **← → / A D** — steer
- **SPACE** — drift (handbrake)
- **ENTER** — start the race
- **R** — race again after the finish
- **ESC** — pause
- **M** — mute

The HUD shows your lap, your position, your speed, your lap times and a
live minimap. Skid marks, dust, sparks and a shaking camera show the speed
and the slides; the engine hum is synthesised in the browser, no audio
files included.

## Files

- `game/src/config.js` — tuning, track shape, cars, race settings
- `game/src/track.js` — the circuit: spline, checkpoints, lap logic
- `game/src/car.js` — car physics: throttle, steering, drift, walls
- `game/src/ai.js` — the rival drivers: racing line, corner speed, rubber band
- `game/src/render.js` — all drawing: track, cars, HUD, menus
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesised engine, skid and countdown sounds
- `game/src/shots.js` — deterministic screenshot scenes
- `game/src/main.js` — the race state machine and game loop
