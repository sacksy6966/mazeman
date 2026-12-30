// Mazeman — Game Configuration & Tuning Constants

export const TILE_SIZE = 2.6;
export const WALL_HEIGHT = 2.75;
export const EYE_HEIGHT = 1.55;

export const TABLETOP_SCALE = 0.029;
export const TABLETOP_DISTANCE = 1.15;
export const TABLETOP_HEIGHT = 0.82;

export const DIR = {
  NONE: -1,
  NORTH: 0, // -Z
  EAST: 1,  // +X
  SOUTH: 2, // +Z
  WEST: 3,  // -X
};

export const DIR_VEC = [
  { x: 0, z: -1 }, // NORTH
  { x: 1, z: 0 },  // EAST
  { x: 0, z: 1 },  // SOUTH
  { x: -1, z: 0 }, // WEST
];

export const DIR_ANGLE = [
  0,             // NORTH faces -Z (Three.js camera default yaw 0 faces -Z)
  -Math.PI / 2,  // EAST faces +X
  Math.PI,       // SOUTH faces +Z
  Math.PI / 2,   // WEST faces -X
];

export const OPPOSITE_DIR = [2, 3, 0, 1];

export const GAME_STATE = {
  TITLE: 'TITLE',
  COUNTDOWN: 'COUNTDOWN',
  PLAYING: 'PLAYING',
  DYING: 'DYING',
  LEVEL_CLEAR: 'LEVEL_CLEAR',
  GAME_OVER: 'GAME_OVER',
  PAUSED: 'PAUSED',
};

export const VIEW_MODE = {
  FIRST_PERSON: 'FIRST_PERSON',
  TABLETOP: 'TABLETOP',
};

export const BOT_STATE = {
  IN_BAY: 'IN_BAY',
  EXITING_BAY: 'EXITING_BAY',
  SCATTER: 'SCATTER',
  CHASE: 'CHASE',
  VULNERABLE: 'VULNERABLE',
  SCRAPPED: 'SCRAPPED', // Hovering eye-core drone returning to Assembly Bay
};

export const BOT_DEFS = [
  {
    id: 'rivet',
    name: 'RIVET',
    role: 'chaser',
    color: 0xef4444,
    cssColor: '#ef4444',
    accent: 0xffa8a8,
    visor: 0xffeb3b,
    scatterTarget: { x: 17, z: 1 },
    exitDelay: 0.3,
    baySlot: { x: 9, z: 7 }, // Starts right outside the gate ready to roll
    startsOutside: true,
    bodyStyle: 'tank',
  },
  {
    id: 'clank',
    name: 'CLANK',
    role: 'ambusher',
    color: 0xf97316,
    cssColor: '#f97316',
    accent: 0xfed7aa,
    visor: 0xfff176,
    scatterTarget: { x: 1, z: 1 },
    exitDelay: 2.0,
    baySlot: { x: 8, z: 9 },
    startsOutside: false,
    bodyStyle: 'loader',
  },
  {
    id: 'spark',
    name: 'SPARK',
    role: 'flanker',
    color: 0xe879f9,
    cssColor: '#e879f9',
    accent: 0xf5d0fe,
    visor: 0x7dd3fc,
    scatterTarget: { x: 17, z: 19 },
    exitDelay: 5.0,
    baySlot: { x: 9, z: 9 },
    startsOutside: false,
    bodyStyle: 'relay',
  },
  {
    id: 'sprocket',
    name: 'SPROCKET',
    role: 'patroller',
    color: 0x84cc16,
    cssColor: '#84cc16',
    accent: 0xd9f99d,
    visor: 0xfef08a,
    scatterTarget: { x: 1, z: 19 },
    exitDelay: 8.5,
    baySlot: { x: 10, z: 9 },
    startsOutside: false,
    bodyStyle: 'gear',
  },
];

// Color themes that subtly shift each level so progressing feels fresh
export const LEVEL_THEMES = [
  {
    name: 'FOUNDRY ALPHA',
    wallTrim: 0x22d3ee,
    floorGrid: 0x1e3a5f,
    fog: 0x0b1322,
    skyTop: 0x070d19,
    skyHorizon: 0x11223d,
    hemiSky: 0x67b7f7,
    hemiGround: 0x1e2538,
    accentCss: '#22d3ee',
    bonusPoints: 100,
    bonusName: 'COPPER GEAR',
  },
  {
    name: 'SMELTER SECTOR',
    wallTrim: 0xfbbf24,
    floorGrid: 0x452c1b,
    fog: 0x160f0b,
    skyTop: 0x120a07,
    skyHorizon: 0x2d1b12,
    hemiSky: 0xfcd34d,
    hemiGround: 0x291a12,
    accentCss: '#fbbf24',
    bonusPoints: 300,
    bonusName: 'BRASS TURBINE',
  },
  {
    name: 'REACTOR CORE',
    wallTrim: 0xc084fc,
    floorGrid: 0x2e1a4a,
    fog: 0x110b1f,
    skyTop: 0x0a0614,
    skyHorizon: 0x24133d,
    hemiSky: 0xd8b4fe,
    hemiGround: 0x1c1230,
    accentCss: '#c084fc',
    bonusPoints: 500,
    bonusName: 'PLASMA COIL',
  },
  {
    name: 'OVERDRIVE BAY',
    wallTrim: 0x34d399,
    floorGrid: 0x143832,
    fog: 0x081714,
    skyTop: 0x05100d,
    skyHorizon: 0x0f2d26,
    hemiSky: 0x6ee7b7,
    hemiGround: 0x112420,
    accentCss: '#34d399',
    bonusPoints: 800,
    bonusName: 'TITANIUM CORE',
  },
];

export const SCORE = {
  PELLET: 10,
  POWER_CORE: 50,
  SCRAP_BASE: 200, // Doubles each bot in a single power cycle: 200, 400, 800, 1600
  EXTRA_LIFE_AT: 10000,
};

export const TIMING = {
  COUNTDOWN: 2.6,
  DEATH_ANIM: 1.9,
  LEVEL_CLEAR: 2.8,
  HITSTOP: 0.065,
  BONUS_DURATION: 11.0,
};

// Classic Scatter / Chase cycle durations (seconds)
export const MODE_SCHEDULE = [
  { mode: BOT_STATE.SCATTER, duration: 6.5 },
  { mode: BOT_STATE.CHASE, duration: 20.0 },
  { mode: BOT_STATE.SCATTER, duration: 6.0 },
  { mode: BOT_STATE.CHASE, duration: 20.0 },
  { mode: BOT_STATE.SCATTER, duration: 4.5 },
  { mode: BOT_STATE.CHASE, duration: 22.0 },
  { mode: BOT_STATE.SCATTER, duration: 4.0 },
  { mode: BOT_STATE.CHASE, duration: Infinity },
];

export function getLevelParams(level) {
  const idx = Math.max(0, level - 1);
  return {
    theme: LEVEL_THEMES[idx % LEVEL_THEMES.length],
    playerSpeed: Math.min(6.4, 5.1 + idx * 0.16),      // tiles/sec
    botSpeed: Math.min(5.9, 4.15 + idx * 0.24),        // tiles/sec
    botVulnerableSpeed: Math.max(2.1, 2.55 - idx * 0.06),
    botScrappedSpeed: 9.2,
    botTunnelSpeed: 2.8,
    powerDuration: Math.max(4.5, 9.5 - idx * 0.75),
    warningTime: 2.6,
    exitSpeedFactor: Math.max(0.45, 1.0 - idx * 0.12),
    bonusPoints: LEVEL_THEMES[idx % LEVEL_THEMES.length].bonusPoints + Math.floor(idx / 4) * 400,
  };
}
