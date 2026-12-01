// The screenshot scenes behind ?shot=start|play|wave|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot
// (keep clear of the nearest drone, drift toward the nearest core, aim and fire at the
// nearest drone), so the frame is what a short game really looks like and the same seed
// always gives the same frame.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 40;
const WAVE_SECONDS = 140;
const END_LIMIT_SECONDS = 300;

/** The autopilot's command for this step: flee close drones, seek cores, shoot the nearest. */
function autopilot(state, careless) {
  const p = state.player;
  let nearest = null;
  let nearestDist = Infinity;
  for (const d of state.drones) {
    if (!d.active) continue;
    const dist = Math.hypot(d.x - p.x, d.y - p.y);
    if (dist < nearestDist) {
      nearestDist = dist;
      nearest = d;
    }
  }
  let core = null;
  let coreDist = Infinity;
  for (const c of state.cores) {
    if (!c.active) continue;
    const dist = Math.hypot(c.x - p.x, c.y - p.y);
    if (dist < coreDist) {
      coreDist = dist;
      core = c;
    }
  }
  let mx = 0;
  let my = 0;
  // Steer: away from a close drone first, else toward a core, else toward the centre.
  // The careless pilot does the opposite — it charges the nearest drone and rams it.
  if (careless && nearest) {
    mx = (nearest.x - p.x) / (nearestDist || 1);
    my = (nearest.y - p.y) / (nearestDist || 1);
  } else if (nearest && nearestDist < 210) {
    mx = (p.x - nearest.x) / (nearestDist || 1);
    my = (p.y - nearest.y) / (nearestDist || 1);
  } else if (core) {
    mx = (core.x - p.x) / (coreDist || 1);
    my = (core.y - p.y) / (coreDist || 1);
  } else {
    mx = (FIELD.width / 2 - p.x) / 400;
    my = (FIELD.height / 2 - p.y) / 400;
  }
  // Keep off the walls so the ship stays in frame and out of corners.
  if (p.x < 130) mx += 0.8;
  if (p.x > FIELD.width - 130) mx -= 0.8;
  if (p.y < 130) my += 0.8;
  if (p.y > FIELD.height - 130) my -= 0.8;
  const aimX = nearest ? nearest.x + nearest.vx * 0.12 : p.x;
  const aimY = nearest ? nearest.y + nearest.vy * 0.12 : p.y - 100;
  return { mx, my, aimX, aimY, fire: nearest !== null && nearestDist < 640 };
}

/**
 * Set `world` to the named scene (start, play, wave or end; any other name is start) and
 * return the screen to draw over it and the best score to show. The end scene's pilot
 * charges straight at the nearest drone, so it is wrecked within a few waves, as a
 * reckless player's run ends. The play and wave scenes stop on a busy frame (several
 * drones visibly on screen; the wave scene also wants a brute in view), not on a lull
 * between spawns or on drones still entering from off-screen.
 */
export function stageShot(name, world) {
  world.reset();
  const idle = { mx: 0, my: 0, aimX: FIELD.width / 2, aimY: 0, fire: false };
  if (name !== 'play' && name !== 'wave' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, idle, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : name === 'wave' ? WAVE_SECONDS : PLAY_SECONDS;
  for (let i = 0; i < limit / STEP; i += 1) {
    if (world.step(STEP, autopilot(world.state, name === 'end'), false) & EVENT_OVER) break;
    const s = world.state;
    let visible = 0;
    let brute = false;
    for (const d of s.drones) {
      if (!d.active) continue;
      if (d.x < -10 || d.x > FIELD.width + 10 || d.y < -10 || d.y > FIELD.height + 10) continue;
      visible += 1;
      if (d.kind === 2) brute = true;
    }
    if (name === 'play' && s.elapsed > 8 && visible >= 6) break;
    if (name === 'wave' && s.wave >= 3 && brute && visible >= 5) break;
  }
  const over = world.state.hull === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
