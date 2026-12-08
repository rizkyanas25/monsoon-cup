// Monsoon Cup: every tunable number in one place. Units are metres and seconds; the renderer
// turns metres into pixels with VIEW.scale.

/** The fixed simulation step: physics, AI and the clock all advance in these slices. */
export const STEP = 1 / 120;

/** The pitch, goals and boxes, in metres. x runs left to right, y top to bottom. */
export const PITCH = {
  length: 100,
  width: 56,
  goalWidth: 7.6,
  crossbar: 2.45,
  goalDepth: 2.4,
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
 * how far either side of the middle a full aim goes (the posts stand at 3.8 m, so a greedy
 * aim goes wide); the keeper's reach shrinks against a harder strike.
 */
export const PENALTY = {
  kicks: 5,
  setupSeconds: 1.1,
  runSeconds: 0.38,
  resultSeconds: 1.7,
  aimWidth: 4.4,
  aimSpeed: 1.5,
  diveWidth: 2.2,
  reach: 0.85,
  standingReach: 0.9,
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
  controlRadius: 1.05,
  // A loose ball within a stretched leg is taken (chest-high a little closer); one moving faster
  // than a clean touch allows may still be taken, or else it comes off the player as a heavy touch.
  receiveReach: 1.4,
  controlMaxHeight: 1.1,
  chestHeight: 1.7,
  cleanTouchSpeed: 15,
  hardestTouchSpeed: 32,
  dribbleOffset: 0.85,
};

export const PLAYER = {
  radius: 0.75,
  jogSpeed: 6.4,
  sprintSpeed: 8.6,
  accel: 26,
  staminaDrain: 0.22,
  staminaRegen: 0.08,
  tiredBelow: 0.25,
  tackleReach: 1.6,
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
  reach: 1.9,
  diveSpeed: 9,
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

/** How much harder a puddle drags a rolling ball than dry grass. */
export const PUDDLE_DRAG = 3.4;

/** Is this pitch point inside a puddle? */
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

/** Two original clubs. kit is the shirt, trim the shorts and number, keeper the goalkeeper shirt. */
export const TEAMS = [
  {
    name: 'Tidewater Herons',
    short: 'HER',
    kit: '#1fb5a8',
    trim: '#0b3b46',
    keeper: '#0d5f66',
    crowd: ['#1fb5a8', '#d9f6f1', '#0b3b46'],
    players: ['Ayu', 'Bayu', 'Citra', 'Dimas', 'Eka', 'Fajar'],
  },
  {
    name: 'Ember Kites',
    short: 'KIT',
    kit: '#f0643c',
    trim: '#3a1208',
    keeper: '#9c2f16',
    crowd: ['#f0643c', '#ffe1cf', '#3a1208'],
    players: ['Gilang', 'Hana', 'Indra', 'Joko', 'Kirana', 'Lestari'],
  },
];

/**
 * Six a side: a keeper and five outfielders. Each home spot is a share of the pitch, written for a
 * team attacking to the right (x 0 is its own goal line); the left-attacking team mirrors it.
 */
export const FORMATION = [
  { role: 'keeper', x: 0.04, y: 0.5, number: 1 },
  { role: 'back', x: 0.22, y: 0.3, number: 4 },
  { role: 'back', x: 0.22, y: 0.7, number: 5 },
  { role: 'mid', x: 0.42, y: 0.5, number: 8 },
  { role: 'wing', x: 0.55, y: 0.18, number: 7 },
  { role: 'striker', x: 0.62, y: 0.6, number: 9 },
];

/** How hard the computer plays: reaction delay, pressing distance and how often it tries a shot. */
export const DIFFICULTY = {
  easy: { reaction: 0.35, press: 0.75, shootRange: 20, speedScale: 0.9 },
  normal: { reaction: 0.22, press: 1, shootRange: 24, speedScale: 1 },
  hard: { reaction: 0.12, press: 1.2, shootRange: 27, speedScale: 1.06 },
};
