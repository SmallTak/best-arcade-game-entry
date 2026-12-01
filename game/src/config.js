// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// arena; the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 18,
  accel: 2100,
  damping: 3.4,
  maxSpeed: 360,
  invulnerable: 1.6,
  fireInterval: 0.14,
  bulletSpeed: 780,
  bulletLife: 0.85,
  bulletRadius: 4,
};

export const HULL = 3;

/** Cores needed to charge one shield; a shield absorbs a single hit. */
export const CORES_PER_SHIELD = 5;

export const DRONE = {
  chaser: { radius: 20, hp: 2, speed: 118, score: 100 },
  weaver: { radius: 18, hp: 2, speed: 152, score: 150, weaveHz: 2.1, weaveAmp: 90 },
  brute: { radius: 34, hp: 9, speed: 62, score: 400 },
  speedPerWave: 6,
  knockback: 260,
};

export const CORE = {
  radius: 11,
  score: 50,
  drift: 26,
  magnetRadius: 150,
  magnetPull: 420,
  life: 14,
};

export const WAVE = {
  bannerSeconds: 1.8,
  baseCount: 5,
  countPerWave: 2,
  spawnInterval: 0.5,
  clearBonusPerWave: 250,
  maxWave: 99,
};

/** Combo: kills chained inside the window raise the multiplier; point-blank kills pay double. */
export const COMBO = {
  window: 2.6,
  maxMultiplier: 8,
  pointBlankRange: 150,
  pointBlankFactor: 2,
};

export const POOL = { drones: 48, bullets: 96, cores: 40, particles: 320, texts: 24 };

export const PALETTE = {
  backdrop: '#05070f',
  arena: '#0a0f22',
  grid: '#16204a',
  star: '#8fa3d9',
  ship: '#37e0ff',
  shipCore: '#e8fbff',
  flame: '#ffb347',
  chaser: '#ff4d6d',
  weaver: '#c44dff',
  brute: '#ff7847',
  core: '#ffd94d',
  bullet: '#aef4ff',
  shield: '#5dffb0',
  text: '#f2f6ff',
  muted: '#93a4c9',
  panel: 'rgba(8, 12, 30, 0.92)',
  panelEdge: '#37e0ff',
  danger: '#ff4d6d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'starfall-salvage.best';
