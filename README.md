[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/SmallTak/best-arcade-game-entry/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/SmallTak/best-arcade-game-entry/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

# Starfall Salvage

An original neon arena arcade game for the make.fun best-arcade-game bounty
(`best-arcade-game-20261201-2000`). It runs offline in a desktop browser from the static
files in `game/` — no build step, no network requests, no external assets.

You pilot a lone salvage ship in a starfield arena. Rogue drones swarm in escalating
waves; blast them, scoop up the gold cores they drop, and survive.

## How to play

- **Move:** WASD or arrow keys
- **Aim + fire:** mouse (hold the button), or hold Space to fire toward the mouse
- **Pause:** P or Esc · **Start / restart:** Space, Enter, or click
- **Score:** shown at the top. Kills chained quickly build a **COMBO** multiplier up to
  x8; a kill at point-blank range pays double — risk is rewarded.
- **Hull (lives):** 3 pips in the top-right corner. A ram costs one hull and knocks you
  clear, with brief invulnerability. Salvage **5 cores** to charge a shield that absorbs
  one hit.
- **Waves:** the wave number sits in the top-left corner. Each wave sends more drones —
  chasers first, then weaving drones, then armoured brutes — faster and tougher, with a
  clear bonus per wave survived.
- **Game over:** when the hull is gone, the final score, wave reached, kills and cores
  are shown, with instant restart.

Sound is synthesised live with WebAudio (no audio files). The best score is kept in
`localStorage` on the player's machine only.

## Run it

```
node serve.ts        # serves game/ at http://localhost:8080
```

Or open `game/index.html` through any static file server. `?seed=N` fixes the drone
patterns; `?shot=start|play|wave|end&seed=N` stages the deterministic screenshot scenes
listed in `shots.json`.

## Layout

- `main.ts` — the make.fun entry program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with the vendored library.
- `vendor/makefun-game.ts` — make.fun's library, copied unchanged from the kit.
- `game/index.html` + `game/src/` — the game: `config.js` (tuning), `random.js` (seeded
  RNG), `input.js` (keyboard + mouse), `world.js` (rules and state), `render.js` (canvas
  drawing), `audio.js` (WebAudio effects), `shots.js` (screenshot autopilot scenes),
  `main.js` (boot and fixed-step loop).
- `screenshots/` — real captures of the game running (`1-play.jpg` is the cover).
- `serve.ts` — a tiny local static server for play-testing.

Licensed under the MIT License; see `LICENSE`.
