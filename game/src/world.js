// The game's rules and state, with no drawing and no browser in it: the salvage ship, pools
// of rogue drones, bullets, drifting cores, particles and floating score texts, the wave
// director, combo scoring, shield charge and hull. step() advances one fixed step and
// returns what happened as bit flags, so the caller can react without the world knowing
// about screens or sound. Nothing here allocates after createWorld returns.
import { COMBO, CORE, CORES_PER_SHIELD, DRONE, FIELD, HULL, PLAYER, POOL, WAVE } from './config.js';

export const DRONE_CHASER = 0;
export const DRONE_WEAVER = 1;
export const DRONE_BRUTE = 2;

export const EVENT_SHOOT = 1;
export const EVENT_KILL = 2;
export const EVENT_CORE = 4;
export const EVENT_HIT = 8;
export const EVENT_SHIELD = 16;
export const EVENT_WAVE = 32;
export const EVENT_OVER = 64;

const DRONE_KINDS = [DRONE.chaser, DRONE.weaver, DRONE.brute];

function makeDrone() {
  return { active: false, kind: DRONE_CHASER, x: 0, y: 0, vx: 0, vy: 0, hp: 1, maxHp: 1, phase: 0, flash: 0 };
}
function makeBullet() {
  return { active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0 };
}
function makeCore() {
  return { active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, spin: 0 };
}
function makeParticle() {
  return { active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, kind: 0 };
}
function makeText() {
  return { active: false, x: 0, y: 0, life: 0, value: 0, pointBlank: false };
}

export function createWorld(random) {
  const player = {
    x: FIELD.width / 2, y: FIELD.height / 2, vx: 0, vy: 0,
    aimX: FIELD.width / 2, aimY: 0, fireTimer: 0, invulnerable: 0, thrust: 0,
  };
  const drones = Array.from({ length: POOL.drones }, makeDrone);
  const bullets = Array.from({ length: POOL.bullets }, makeBullet);
  const cores = Array.from({ length: POOL.cores }, makeCore);
  const particles = Array.from({ length: POOL.particles }, makeParticle);
  const texts = Array.from({ length: POOL.texts }, makeText);

  const state = {
    player, drones, bullets, cores, particles, texts,
    score: 0, hull: HULL, wave: 1, elapsed: 0,
    combo: 1, comboTimer: 0, kills: 0, coresCollected: 0,
    shieldCharge: 0, shieldReady: false,
    wavePhase: 'banner', phaseTimer: WAVE.bannerSeconds, toSpawn: 0, spawnTimer: 0,
    shake: 0, lastHitAt: -99,
  };

  function reset() {
    player.x = FIELD.width / 2;
    player.y = FIELD.height / 2;
    player.vx = 0;
    player.vy = 0;
    player.aimX = FIELD.width / 2;
    player.aimY = 0;
    player.fireTimer = 0;
    player.invulnerable = 0;
    player.thrust = 0;
    for (const d of drones) d.active = false;
    for (const b of bullets) b.active = false;
    for (const c of cores) c.active = false;
    for (const p of particles) p.active = false;
    for (const t of texts) t.active = false;
    state.score = 0;
    state.hull = HULL;
    state.wave = 1;
    state.elapsed = 0;
    state.combo = 1;
    state.comboTimer = 0;
    state.kills = 0;
    state.coresCollected = 0;
    state.shieldCharge = 0;
    state.shieldReady = false;
    state.wavePhase = 'banner';
    state.phaseTimer = WAVE.bannerSeconds;
    state.toSpawn = 0;
    state.spawnTimer = 0;
    state.shake = 0;
    state.lastHitAt = -99;
  }

  function free(list) {
    for (const item of list) if (!item.active) return item;
    return null;
  }

  function burst(x, y, count, kind, speed) {
    for (let i = 0; i < count; i += 1) {
      const p = free(particles);
      if (!p) return;
      const angle = random() * Math.PI * 2;
      const v = speed * (0.3 + random() * 0.7);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * v;
      p.vy = Math.sin(angle) * v;
      p.maxLife = p.life = 0.35 + random() * 0.5;
      p.size = 2 + random() * 3;
      p.kind = kind;
    }
  }

  function floatText(x, y, value, pointBlank) {
    const t = free(texts);
    if (!t) return;
    t.active = true;
    t.x = x;
    t.y = y;
    t.life = 0.9;
    t.value = value;
    t.pointBlank = pointBlank;
  }

  function waveComposition(wave) {
    const total = WAVE.baseCount + WAVE.countPerWave * (wave - 1);
    const brutes = wave >= 3 ? Math.floor((wave - 1) / 2) : 0;
    const weavers = wave >= 2 ? Math.floor(total / 3) : 0;
    return { total, brutes, weavers };
  }

  function spawnDrone() {
    const d = free(drones);
    if (!d) return;
    const { total, brutes, weavers } = waveComposition(state.wave);
    const spawned = total - state.toSpawn;
    let kind = DRONE_CHASER;
    if (spawned >= total - brutes) kind = DRONE_BRUTE;
    else if (spawned >= total - brutes - weavers) kind = DRONE_WEAVER;
    const spec = DRONE_KINDS[kind];
    // Enter from a random arena edge, never on top of the ship.
    const edge = Math.floor(random() * 4);
    if (edge === 0) { d.x = random() * FIELD.width; d.y = -40; }
    else if (edge === 1) { d.x = FIELD.width + 40; d.y = random() * FIELD.height; }
    else if (edge === 2) { d.x = random() * FIELD.width; d.y = FIELD.height + 40; }
    else { d.x = -40; d.y = random() * FIELD.height; }
    d.active = true;
    d.kind = kind;
    d.vx = 0;
    d.vy = 0;
    d.hp = d.maxHp = spec.hp + (kind === DRONE_BRUTE ? Math.floor(state.wave / 3) : 0);
    d.phase = random() * Math.PI * 2;
    d.flash = 0;
  }

  function spawnCore(x, y) {
    const c = free(cores);
    if (!c) return;
    const angle = random() * Math.PI * 2;
    c.active = true;
    c.x = x;
    c.y = y;
    c.vx = Math.cos(angle) * CORE.drift;
    c.vy = Math.sin(angle) * CORE.drift;
    c.life = CORE.life;
    c.spin = random() * Math.PI * 2;
  }

  function fireBullet() {
    const b = free(bullets);
    if (!b) return;
    const dx = player.aimX - player.x;
    const dy = player.aimY - player.y;
    const len = Math.hypot(dx, dy) || 1;
    const spread = (random() - 0.5) * 0.03;
    const cos = Math.cos(spread);
    const sin = Math.sin(spread);
    const ux = (dx / len) * cos - (dy / len) * sin;
    const uy = (dx / len) * sin + (dy / len) * cos;
    b.active = true;
    b.x = player.x + ux * (PLAYER.radius + 6);
    b.y = player.y + uy * (PLAYER.radius + 6);
    b.vx = ux * PLAYER.bulletSpeed + player.vx * 0.25;
    b.vy = uy * PLAYER.bulletSpeed + player.vy * 0.25;
    b.life = PLAYER.bulletLife;
  }

  function activeDrones() {
    let n = 0;
    for (const d of drones) if (d.active) n += 1;
    return n;
  }

  function killDrone(d) {
    const spec = DRONE_KINDS[d.kind];
    const dist = Math.hypot(d.x - player.x, d.y - player.y);
    const pointBlank = dist <= COMBO.pointBlankRange;
    const gained = spec.score * state.combo * (pointBlank ? COMBO.pointBlankFactor : 1);
    state.score += gained;
    state.kills += 1;
    state.combo = Math.min(COMBO.maxMultiplier, state.combo + 1);
    state.comboTimer = COMBO.window;
    d.active = false;
    burst(d.x, d.y, d.kind === DRONE_BRUTE ? 26 : 14, d.kind, 260);
    floatText(d.x, d.y - 18, gained, pointBlank);
    // Brutes always drop salvage; others drop a core half the time.
    if (d.kind === DRONE_BRUTE || random() < 0.5) spawnCore(d.x, d.y);
    return EVENT_KILL;
  }

  function hitPlayer(events) {
    if (state.shieldReady) {
      state.shieldReady = false;
      state.shieldCharge = 0;
      player.invulnerable = PLAYER.invulnerable;
      burst(player.x, player.y, 18, 3, 300);
      return events | EVENT_SHIELD;
    }
    state.hull -= 1;
    state.lastHitAt = state.elapsed;
    player.invulnerable = PLAYER.invulnerable;
    state.combo = 1;
    state.comboTimer = 0;
    state.shake = 14;
    burst(player.x, player.y, 22, 4, 320);
    events |= EVENT_HIT;
    if (state.hull <= 0) {
      state.hull = 0;
      burst(player.x, player.y, 60, 4, 420);
      events |= EVENT_OVER;
    }
    return events;
  }

  /**
   * One fixed step. `cmd` is { mx, my, aimX, aimY, fire }: steering axes in -1..1, the aim
   * point in arena coordinates, and whether the trigger is held. With `harmless` set (the
   * title screen's backdrop) drones drift in but nothing shoots, scores or takes damage.
   */
  function step(dt, cmd, harmless) {
    let events = 0;
    state.elapsed += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 1;
    }

    // Wave director: banner, then spawning, then clear when the arena is empty.
    if (state.wavePhase === 'banner') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        state.wavePhase = 'active';
        state.toSpawn = waveComposition(state.wave).total;
        state.spawnTimer = WAVE.spawnInterval;
        // Open each wave with a burst so the arena fills at once, not one drone at a time.
        for (let i = 0; i < 3 && state.toSpawn > 0; i += 1) {
          spawnDrone();
          state.toSpawn -= 1;
        }
      }
    } else if (state.wavePhase === 'active') {
      if (state.toSpawn > 0) {
        state.spawnTimer -= dt;
        if (state.spawnTimer <= 0) {
          spawnDrone();
          state.toSpawn -= 1;
          state.spawnTimer = WAVE.spawnInterval;
        }
      } else if (activeDrones() === 0 && !harmless) {
        state.score += WAVE.clearBonusPerWave * state.wave;
        state.wave = Math.min(WAVE.maxWave, state.wave + 1);
        state.wavePhase = 'banner';
        state.phaseTimer = WAVE.bannerSeconds;
        events |= EVENT_WAVE;
      }
    }

    // Ship movement: acceleration with damping, clamped to the arena.
    let mx = cmd.mx;
    let my = cmd.my;
    const mLen = Math.hypot(mx, my);
    if (mLen > 1) { mx /= mLen; my /= mLen; }
    player.thrust = mLen > 0.05 ? 1 : 0;
    player.vx += mx * PLAYER.accel * dt;
    player.vy += my * PLAYER.accel * dt;
    const damp = Math.exp(-PLAYER.damping * dt);
    player.vx *= damp;
    player.vy *= damp;
    const speed = Math.hypot(player.vx, player.vy);
    if (speed > PLAYER.maxSpeed) {
      player.vx = (player.vx / speed) * PLAYER.maxSpeed;
      player.vy = (player.vy / speed) * PLAYER.maxSpeed;
    }
    player.x = Math.min(FIELD.width - PLAYER.radius, Math.max(PLAYER.radius, player.x + player.vx * dt));
    player.y = Math.min(FIELD.height - PLAYER.radius, Math.max(PLAYER.radius, player.y + player.vy * dt));
    player.aimX = cmd.aimX;
    player.aimY = cmd.aimY;

    // Firing.
    player.fireTimer -= dt;
    if (!harmless && cmd.fire && player.fireTimer <= 0) {
      fireBullet();
      player.fireTimer = PLAYER.fireInterval;
      events |= EVENT_SHOOT;
    }

    // Bullets vs drones.
    for (const b of bullets) {
      if (!b.active) continue;
      b.life -= dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.life <= 0 || b.x < -20 || b.x > FIELD.width + 20 || b.y < -20 || b.y > FIELD.height + 20) {
        b.active = false;
        continue;
      }
      if (harmless) continue;
      for (const d of drones) {
        if (!d.active) continue;
        const spec = DRONE_KINDS[d.kind];
        const dx = b.x - d.x;
        const dy = b.y - d.y;
        const rr = spec.radius + PLAYER.bulletRadius;
        if (dx * dx + dy * dy > rr * rr) continue;
        b.active = false;
        d.hp -= 1;
        d.flash = 0.08;
        d.vx += b.vx * 0.06;
        d.vy += b.vy * 0.06;
        burst(b.x, b.y, 3, d.kind, 160);
        if (d.hp <= 0) events |= killDrone(d);
        break;
      }
    }

    // Drones chase the ship; weavers swing sideways, brutes lumber.
    for (const d of drones) {
      if (!d.active) continue;
      const spec = DRONE_KINDS[d.kind];
      if (d.flash > 0) d.flash -= dt;
      const dx = player.x - d.x;
      const dy = player.y - d.y;
      const dist = Math.hypot(dx, dy) || 1;
      const cruise = spec.speed + DRONE.speedPerWave * (state.wave - 1);
      let wantX = (dx / dist) * cruise;
      let wantY = (dy / dist) * cruise;
      if (d.kind === DRONE_WEAVER) {
        d.phase += dt * Math.PI * 2 * DRONE.weaver.weaveHz;
        const sway = Math.sin(d.phase) * DRONE.weaver.weaveAmp;
        wantX += (-dy / dist) * sway;
        wantY += (dx / dist) * sway;
      }
      const blend = Math.min(1, dt * 3.2);
      d.vx += (wantX - d.vx) * blend;
      d.vy += (wantY - d.vy) * blend;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      // Contact: the drone rams the ship and is wrecked either way.
      const rr = spec.radius + PLAYER.radius;
      if (dx * dx + dy * dy <= rr * rr) {
        d.active = false;
        burst(d.x, d.y, 16, d.kind, 280);
        if (!harmless && player.invulnerable === 0) events = hitPlayer(events);
        else if (!harmless) state.shake = Math.max(state.shake, 6);
        // Knock the ship away from the impact so the cause of the hit reads clearly.
        player.vx -= (dx / dist) * DRONE.knockback;
        player.vy -= (dy / dist) * DRONE.knockback;
        if (events & EVENT_OVER) break;
      }
    }

    // Cores drift, magnetise toward the ship, and charge the shield.
    for (const c of cores) {
      if (!c.active) continue;
      c.life -= dt;
      c.spin += dt * 2.4;
      if (c.life <= 0) { c.active = false; continue; }
      const dx = player.x - c.x;
      const dy = player.y - c.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (!harmless && dist < CORE.magnetRadius) {
        c.vx += (dx / dist) * CORE.magnetPull * dt;
        c.vy += (dy / dist) * CORE.magnetPull * dt;
      }
      c.vx *= Math.exp(-1.2 * dt);
      c.vy *= Math.exp(-1.2 * dt);
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      const rr = CORE.radius + PLAYER.radius + 4;
      if (!harmless && dx * dx + dy * dy <= rr * rr) {
        c.active = false;
        state.score += CORE.score * state.combo;
        state.coresCollected += 1;
        burst(c.x, c.y, 8, 5, 180);
        floatText(c.x, c.y - 14, CORE.score * state.combo, false);
        events |= EVENT_CORE;
        if (!state.shieldReady) {
          state.shieldCharge += 1;
          if (state.shieldCharge >= CORES_PER_SHIELD) {
            state.shieldReady = true;
            events |= EVENT_SHIELD;
          }
        }
      }
    }

    // Particles and floating texts age out.
    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-2.2 * dt);
      p.vy *= Math.exp(-2.2 * dt);
    }
    for (const t of texts) {
      if (!t.active) continue;
      t.life -= dt;
      t.y -= 42 * dt;
      if (t.life <= 0) t.active = false;
    }

    return events;
  }

  reset();
  return { state, reset, step };
}
