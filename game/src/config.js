// Monsoon Cup: every tunable number in one place. Units are metres and seconds; the renderer
// turns metres into pixels with VIEW.scale.

/** The fixed simulation step: physics, AI and the clock all advance in these slices. */
export const STEP = 1 / 120;

/**
 * The pitch, goals and boxes, in metres. x runs left to right, y top to bottom. The goals are
 * built to the chibi players' scale rather than to regulation size, so the mouth stays a big,
 * readable target next to them.
 */
export const PITCH = {
  length: 100,
  width: 56,
  goalWidth: 9.2,
  crossbar: 3.1,
  goalDepth: 2.9,
  boxDepth: 15,
  boxWidth: 31,
  sixDepth: 5,
  sixWidth: 15,
  centreRadius: 8,
  penaltySpot: 11,
};

/** The canvas is drawn at this logical size and scaled to fit the window. */
export const VIEW = {
  width: 1280,
  height: 720,
  scale: 10,
  originX: 140,
  originY: 48,
};

/** Match length: two halves, each this many real seconds, shown on the clock as 45 minutes. */
export const MATCH = {
  halfSeconds: 120,
  goalPauseSeconds: 3.2,
  kickoffDelay: 1.1,
  setPieceDelay: 1.0,
};

/**
 * A level match goes to penalties: five each at the Kites' end, then sudden death. aimWidth is
 * how far either side of the middle a full aim goes (the posts stand at 4.6 m, so a greedy
 * aim goes wide); the keeper's reach shrinks against a harder strike.
 */
export const PENALTY = {
  kicks: 5,
  setupSeconds: 1.1,
  runSeconds: 0.38,
  resultSeconds: 1.7,
  aimWidth: 5.3,
  aimSpeed: 1.5,
  diveWidth: 2.9,
  reach: 1.3,
  standingReach: 1.25,
};

/** After a goal, the last seconds before it play again slowly, from a closer camera. */
export const REPLAY = {
  seconds: 3.2,
  after: 0.5,
  speed: 0.45,
  zoom: 1.5,
};

export const BALL = {
  radius: 0.34,
  groundFriction: 5.2,
  airDrag: 0.12,
  gravity: 9.81,
  bounce: 0.52,
  controlRadius: 1.02,
  receiveReach: 1.35,
  controlMaxHeight: 1.1,
  chestHeight: 1.7,
  cleanTouchSpeed: 15,
  hardestTouchSpeed: 32,
  dribbleOffset: 0.82,
};

export const PLAYER = {
  radius: 0.65,
  jogSpeed: 6.3,
  sprintSpeed: 8.5,
  accel: 26,
  staminaDrain: 0.22,
  staminaRegen: 0.08,
  tiredBelow: 0.25,
  tackleReach: 1.55,
  slideSpeed: 11,
  slideTime: 0.45,
  slideCooldown: 1.1,
  stunTime: 0.7,
  kickCooldown: 0.25,
};

export const SHOT = {
  chargeSeconds: 0.85,
  minSpeed: 17,
  maxSpeed: 31,
  minLift: 1.2,
  maxLift: 7.5,
  aimSpread: 3.2,
};

export const PASS = {
  minSpeed: 9,
  maxSpeed: 24,
  lobLift: 9,
  leadSeconds: 0.45,
};

export const GOALKEEPER = {
  reach: 2.25,
  diveSpeed: 10,
  holdSeconds: 1.1,
};

/**
 * Rain pools on a kampung pitch: a rolling ball loses its pace in them and throws up spray.
 * Centres and half-axes in metres.
 */
export const PUDDLES = [
  { x: 24, y: 41, rx: 3.4, ry: 1.9, tilt: 0.25 },
  { x: 61, y: 12.5, rx: 4.2, ry: 2.1, tilt: -0.15 },
  { x: 79, y: 44.5, rx: 2.8, ry: 1.6, tilt: 0.4 },
  { x: 41, y: 21, rx: 2.1, ry: 1.2, tilt: -0.3 },
  { x: 91.5, y: 23, rx: 2.4, ry: 1.4, tilt: 0.1 },
  { x: 8.5, y: 34, rx: 2.0, ry: 1.3, tilt: -0.2 },
];

export const PUDDLE_DRAG = 3.4;

export function inPuddle(x, y) {
  for (const p of PUDDLES) {
    const c = Math.cos(p.tilt);
    const s = Math.sin(p.tilt);
    const dx = x - p.x;
    const dy = y - p.y;
    const u = (dx * c + dy * s) / p.rx;
    const v = (-dx * s + dy * c) / p.ry;
    if (u * u + v * v < 1) return true;
  }
  return false;
}

/** Two original 11-a-side kampung clubs. */
export const TEAMS = [
  {
    name: 'Tidewater Herons',
    short: 'HER',
    kit: '#1fb5a8',
    trim: '#0b3b46',
    keeper: '#0d5f66',
    crowd: ['#1fb5a8', '#d9f6f1', '#0b3b46'],
    players: ['Ayu', 'Bagas', 'Raka', 'Bayu', 'Citra', 'Damar', 'Dimas', 'Nadia', 'Eka', 'Fajar', 'Wulan'],
  },
  {
    name: 'Ember Kites',
    short: 'KIT',
    kit: '#f0643c',
    trim: '#3a1208',
    keeper: '#9c2f16',
    crowd: ['#f0643c', '#ffe1cf', '#3a1208'],
    players: ['Gilang', 'Taufik', 'Satria', 'Hana', 'Indra', 'Bima', 'Joko', 'Sari', 'Kirana', 'Lestari', 'Yudi'],
  },
];

/** Default 11-a-side 4-3-3 formation: each home spot is a share of the pitch for left-to-right attack. */
export const FORMATION = [
  { role: 'keeper', x: 0.035, y: 0.5, number: 1 },
  { role: 'back', x: 0.18, y: 0.15, number: 3 },
  { role: 'back', x: 0.16, y: 0.38, number: 4 },
  { role: 'back', x: 0.16, y: 0.62, number: 5 },
  { role: 'back', x: 0.18, y: 0.85, number: 2 },
  { role: 'mid', x: 0.34, y: 0.5, number: 6 },
  { role: 'mid', x: 0.42, y: 0.28, number: 8 },
  { role: 'mid', x: 0.42, y: 0.72, number: 10 },
  { role: 'wing', x: 0.61, y: 0.17, number: 11 },
  { role: 'striker', x: 0.68, y: 0.5, number: 9 },
  { role: 'wing', x: 0.61, y: 0.83, number: 7 },
];

export const DIFFICULTY = {
  easy: { reaction: 0.35, press: 0.75, shootRange: 20, speedScale: 0.9 },
  normal: { reaction: 0.22, press: 1, shootRange: 24, speedScale: 1 },
  hard: { reaction: 0.12, press: 1.2, shootRange: 27, speedScale: 1.06 },
};
