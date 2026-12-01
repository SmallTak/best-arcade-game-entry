// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// arena is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Neon vector sprites on a starfield, canvas text for the HUD and the panels.
// Text that holds a number is rebuilt only when the number changes.
import { COMBO, DRONE, FIELD, FONT, HULL, PALETTE, PLAYER } from './config.js';
import { DRONE_BRUTE, DRONE_CHASER, DRONE_WEAVER } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 660, top: 150, line: 36, bottom: 76 };
const HULL_SIZE = 22;
const HULL_GAP = 8;
const STAR_COUNT = 110;
const GRID_STEP = 80;

const DRONE_COLORS = [PALETTE.chaser, PALETTE.weaver, PALETTE.brute];
const DRONE_RADII = [DRONE.chaser.radius, DRONE.weaver.radius, DRONE.brute.radius];
const PARTICLE_COLORS = [PALETTE.chaser, PALETTE.weaver, PALETTE.brute, PALETTE.shield, PALETTE.flame, PALETTE.core];

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0, ratio: 1 };
  const scoreLabel = cachedLabel('SCORE ');
  const waveLabel = cachedLabel('WAVE ');
  const finalLabel = cachedLabel('FINAL SCORE ');
  const bestLabel = cachedLabel('BEST ');
  const comboLabel = cachedLabel('COMBO x');

  // A fixed starfield, generated once: the same sky every frame, no per-frame allocation.
  const stars = [];
  let starSeed = 987654321;
  function starRandom() {
    starSeed = (starSeed * 1103515245 + 12345) | 0;
    return ((starSeed >>> 9) & 0x7fffff) / 0x7fffff;
  }
  for (let i = 0; i < STAR_COUNT; i += 1) {
    stars.push({ x: starRandom() * FIELD.width, y: starRandom() * FIELD.height, r: 0.8 + starRandom() * 1.6, tw: starRandom() * Math.PI * 2 });
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.ratio = ratio;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function polygon(x, y, radius, sides, rotation) {
    context.beginPath();
    for (let i = 0; i < sides; i += 1) {
      const a = rotation + (i / sides) * Math.PI * 2;
      const px = x + Math.cos(a) * radius;
      const py = y + Math.sin(a) * radius;
      if (i === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
  }

  function drawArena(state) {
    context.fillStyle = PALETTE.arena;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.strokeStyle = PALETTE.grid;
    context.lineWidth = 1;
    context.beginPath();
    for (let x = GRID_STEP; x < FIELD.width; x += GRID_STEP) {
      context.moveTo(x, 0);
      context.lineTo(x, FIELD.height);
    }
    for (let y = GRID_STEP; y < FIELD.height; y += GRID_STEP) {
      context.moveTo(0, y);
      context.lineTo(FIELD.width, y);
    }
    context.stroke();
    context.fillStyle = PALETTE.star;
    for (const s of stars) {
      const alpha = 0.35 + 0.3 * Math.sin(state.elapsed * 1.7 + s.tw);
      context.globalAlpha = alpha;
      context.beginPath();
      context.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(1, 1, FIELD.width - 2, FIELD.height - 2);
  }

  function drawCores(state) {
    for (const c of state.cores) {
      if (!c.active) continue;
      const blink = c.life < 3 && Math.floor(c.life * 6) % 2 === 0;
      if (blink) continue;
      const pulse = 1 + 0.18 * Math.sin(c.spin * 2);
      context.save();
      context.translate(c.x, c.y);
      context.rotate(c.spin);
      context.fillStyle = PALETTE.core;
      context.shadowColor = PALETTE.core;
      context.shadowBlur = 14;
      polygon(0, 0, 11 * pulse, 4, 0);
      context.fill();
      context.restore();
    }
    context.shadowBlur = 0;
  }

  function drawDrones(state) {
    for (const d of state.drones) {
      if (!d.active) continue;
      const color = d.flash > 0 ? PALETTE.text : DRONE_COLORS[d.kind];
      const radius = DRONE_RADII[d.kind];
      const heading = Math.atan2(d.vy, d.vx);
      context.save();
      context.translate(d.x, d.y);
      context.rotate(heading);
      context.fillStyle = color;
      context.shadowColor = DRONE_COLORS[d.kind];
      context.shadowBlur = 12;
      if (d.kind === DRONE_CHASER) polygon(0, 0, radius, 3, 0);
      else if (d.kind === DRONE_WEAVER) polygon(0, 0, radius, 4, Math.PI / 4);
      else polygon(0, 0, radius, 6, 0);
      context.fill();
      context.fillStyle = PALETTE.arena;
      context.beginPath();
      context.arc(0, 0, radius * 0.38, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.text;
      context.beginPath();
      context.arc(radius * 0.3, 0, radius * 0.14, 0, Math.PI * 2);
      context.fill();
      context.restore();
      // Damage ticks for tough drones, so remaining health reads at a glance.
      if (d.maxHp > 2 && d.hp < d.maxHp) {
        context.fillStyle = PALETTE.muted;
        context.fillRect(d.x - radius, d.y - radius - 12, radius * 2, 4);
        context.fillStyle = DRONE_COLORS[d.kind];
        context.fillRect(d.x - radius, d.y - radius - 12, (radius * 2 * d.hp) / d.maxHp, 4);
      }
    }
    context.shadowBlur = 0;
  }

  function drawBullets(state) {
    context.strokeStyle = PALETTE.bullet;
    context.lineWidth = 3;
    context.lineCap = 'round';
    context.beginPath();
    for (const b of state.bullets) {
      if (!b.active) continue;
      context.moveTo(b.x - b.vx * 0.016, b.y - b.vy * 0.016);
      context.lineTo(b.x, b.y);
    }
    context.stroke();
  }

  function drawShip(state) {
    const p = state.player;
    // Blink while invulnerable after a hit: hidden on every other tenth of a second.
    if (p.invulnerable > 0 && Math.floor(p.invulnerable * 10) % 2 === 0) return;
    const heading = Math.atan2(p.aimY - p.y, p.aimX - p.x);
    context.save();
    context.translate(p.x, p.y);
    context.rotate(heading);
    if (p.thrust) {
      context.fillStyle = PALETTE.flame;
      context.beginPath();
      context.moveTo(-PLAYER.radius, 5);
      context.lineTo(-PLAYER.radius - 14 - 5 * Math.sin(state.elapsed * 40), 0);
      context.lineTo(-PLAYER.radius, -5);
      context.closePath();
      context.fill();
    }
    context.fillStyle = PALETTE.ship;
    context.shadowColor = PALETTE.ship;
    context.shadowBlur = 16;
    context.beginPath();
    context.moveTo(PLAYER.radius + 6, 0);
    context.lineTo(-PLAYER.radius, PLAYER.radius * 0.78);
    context.lineTo(-PLAYER.radius * 0.55, 0);
    context.lineTo(-PLAYER.radius, -PLAYER.radius * 0.78);
    context.closePath();
    context.fill();
    context.shadowBlur = 0;
    context.fillStyle = PALETTE.shipCore;
    context.beginPath();
    context.arc(2, 0, 5, 0, Math.PI * 2);
    context.fill();
    context.restore();
    if (state.shieldReady) {
      context.strokeStyle = PALETTE.shield;
      context.lineWidth = 2;
      context.globalAlpha = 0.55 + 0.3 * Math.sin(state.elapsed * 5);
      context.beginPath();
      context.arc(p.x, p.y, PLAYER.radius + 10, 0, Math.PI * 2);
      context.stroke();
      context.globalAlpha = 1;
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life / p.maxLife);
      context.fillStyle = PARTICLE_COLORS[p.kind] || PALETTE.text;
      context.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    context.globalAlpha = 1;
  }

  function drawTexts(state) {
    context.textBaseline = 'middle';
    for (const t of state.texts) {
      if (!t.active) continue;
      context.globalAlpha = Math.min(1, t.life / 0.5);
      const label = t.pointBlank ? `+${t.value} POINT BLANK` : `+${t.value}`;
      text(label, t.x, t.y, t.pointBlank ? 20 : 17, t.pointBlank ? PALETTE.flame : PALETTE.core, 'center');
    }
    context.globalAlpha = 1;
  }

  function drawHud(state) {
    context.textBaseline = 'top';
    // Score at the top, centred and large.
    text(scoreLabel(state.score), FIELD.width / 2, 16, 40, PALETTE.text, 'center');
    if (state.combo > 1) {
      text(comboLabel(state.combo), FIELD.width / 2, 62, 22, PALETTE.flame, 'center');
      const frac = Math.max(0, state.comboTimer / COMBO.window);
      context.fillStyle = PALETTE.flame;
      context.fillRect(FIELD.width / 2 - 60, 90, 120 * frac, 4);
    }
    // Wave number, top-left corner.
    text(waveLabel(state.wave), 24, 20, 32, PALETTE.ship, 'left');
    text(`CORES ${state.coresCollected}`, 24, 60, 20, PALETTE.core, 'left');
    // Hull (lives) counted in the top-right corner, plus shield charge.
    const firstHull = FIELD.width - 24 - HULL * (HULL_SIZE + HULL_GAP) + HULL_GAP;
    text('HULL', firstHull - 14, 22, 24, PALETTE.text, 'right');
    for (let i = 0; i < HULL; i += 1) {
      context.fillStyle = i < state.hull ? PALETTE.ship : PALETTE.grid;
      polygon(firstHull + i * (HULL_SIZE + HULL_GAP) + HULL_SIZE / 2, 24 + HULL_SIZE / 2, HULL_SIZE / 2, 3, -Math.PI / 2);
      context.fill();
    }
    const shieldText = state.shieldReady ? 'SHIELD READY' : `SHIELD ${state.shieldCharge}/5`;
    text(shieldText, FIELD.width - 24, 56, 20, state.shieldReady ? PALETTE.shield : PALETTE.muted, 'right');
    // Wave banner while the next wave arms.
    if (state.wavePhase === 'banner') {
      context.textBaseline = 'middle';
      text(waveLabel(state.wave), FIELD.width / 2, FIELD.height / 2 - 90, 56, PALETTE.ship, 'center');
      text(state.wave === 1 ? 'SALVAGE THE CORES — SURVIVE' : 'INCOMING', FIELD.width / 2, FIELD.height / 2 - 40, 22, PALETTE.muted, 'center');
    }
  }

  function drawPanel(title, lines, prompt, titleColor) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 86, 52, titleColor || PALETTE.text, 'center');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + PANEL.top + i * PANEL.line, 23, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 42, 25, PALETTE.core, 'center');
  }

  const TITLE_LINES = [
    'Blast the rogue drones. Salvage the gold cores.',
    'Move: WASD / arrows. Aim + fire: mouse (or hold Space).',
    'Chain kills for COMBO x8. Point-blank kills pay double.',
    '5 cores charge a shield. Pause: P.  Best 0',
  ];
  const PAUSED_LINES = ['The drones will wait for you.'];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: the arena, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    let shakeX = 0;
    let shakeY = 0;
    if (state.shake > 0) {
      shakeX = (Math.random() - 0.5) * state.shake;
      shakeY = (Math.random() - 0.5) * state.shake;
    }
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawArena(state);
    drawCores(state);
    drawBullets(state);
    drawDrones(state);
    if (screen !== SCREEN_OVER) drawShip(state);
    drawParticles(state);
    drawTexts(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[3] = `5 cores charge a shield. Pause: P.  ${bestLabel(best)}`;
      drawPanel('STARFALL SALVAGE', TITLE_LINES, 'Press Space or click to launch', PALETTE.ship);
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) drawPanel('PAUSED', PAUSED_LINES, 'Press P to resume', PALETTE.text);
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = `${waveLabel(state.wave)} REACHED · ${state.kills} KILLS · ${state.coresCollected} CORES`;
      OVER_LINES[2] = bestLabel(best);
      drawPanel('GAME OVER', OVER_LINES, 'Press Space or click to play again', PALETTE.danger);
    }
  }

  /** Convert client pixels (mouse events) into arena coordinates. */
  function toLogical(clientX, clientY) {
    return {
      x: (clientX * view.ratio - view.x) / view.scale,
      y: (clientY * view.ratio - view.y) / view.scale,
    };
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toLogical };
}
