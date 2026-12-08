// Monsoon Cup: the game loop. It owns the screens (title, match, pause, full-time), steps the
// match at a fixed rate, feeds the person's controls in, plays the sounds and draws each frame.
import { STEP, VIEW } from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_PENALTIES, PHASE_REPLAY, createMatch, replayFrame, stepMatch } from './match.js';
import { createRenderer, drawOverlay, drawOwnerTag, drawScene } from './render.js';
import { createWorld3d, drawWorld3d, projectToScreen } from './render3d.js';
import { createCrowd } from './crowd.js';
import { drawBanner, drawStamina, drawTacticsCard, drawTip, drawControlHints, drawPenaltyHints, drawReplayTag, drawScoreboard, drawShootout, drawTicker } from './hud.js';
import { drawFullTime, drawPause, drawTitle } from './screens.js';
import { createInput, endFrame, pollGamepad, wasPressed } from './input.js';
import { chargePower, createControls, readControls, readPenaltyControls } from './controls.js';
import { createAudio } from './audio.js';
import { buildShot } from './shots.js';
import { cycleFormation, cycleMentality } from './tactics.js';
import { WEATHER_MODES } from './weather.js';
import { toPitch } from './pitch.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
// Drawn at the screen's pixel density (capped at 2), so lines and lettering stay sharp on HiDPI.
const dpr = Math.min(2, window.devicePixelRatio || 1);
canvas.width = Math.round(VIEW.width * dpr);
canvas.height = Math.round(VIEW.height * dpr);

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const renderer = createRenderer(canvas, dpr);
// The world is a three.js diorama on its own canvas under the HUD; ?flat=1, or a browser
// without WebGL, falls back to the flat 2D pitch drawn on the HUD canvas itself.
const worldCanvas = document.getElementById('world');
const world = params.get('flat') ? null : createWorld3d(worldCanvas, dpr, { keepImage: !!shotName });
if (!world) worldCanvas.hidden = true;
const crowd = createCrowd();
const audio = createAudio();
const input = createInput(canvas, toPitch);
const controls = createControls();

const SCREEN_TITLE = 'title';
const SCREEN_MATCH = 'match';
const SCREEN_PAUSE = 'pause';

const state = {
  screen: SCREEN_TITLE,
  difficulty: 'normal',
  hints: true,
  match: createMatch({ seed: 3, humanTeam: null }),
  clock: 0,
  accumulator: 0,
  seed: 1,
  confirmRestart: false,
  tip: null,
};

// One-time tips, each shown the first time its moment comes up in play, remembered across visits.
const TIPS = {
  tactics: 'T changes your shape, M your mentality: HIGH PRESS wins the ball back higher up.',
  flow: 'FLOW! Three passes in a row: your next shot flies harder and curls.',
  pens: 'Shoot-out! W/S aims along the line, hold SPACE for power. In goal, hold W or S to dive.',
  squall: 'SQUALL: the wind is up and bends long balls. Keep it on the grass.',
};
const seenTips = new Set();
try {
  for (const k of JSON.parse(localStorage.getItem('monsoon-tips') ?? '[]')) seenTips.add(k);
} catch {
  // Storage can be blocked (private mode); tips then show once per visit.
}
function showTip(key) {
  if (seenTips.has(key) || (state.tip && state.tip.t > 0)) return;
  seenTips.add(key);
  try {
    localStorage.setItem('monsoon-tips', JSON.stringify([...seenTips]));
  } catch {
    // As above: the tip still shows, it just is not remembered.
  }
  state.tip = { text: TIPS[key], t: 5.5, total: 5.5 };
}

/** Back to the title screen, with a fresh attract match behind it. */
function goToTitle() {
  state.screen = SCREEN_TITLE;
  state.confirmRestart = false;
  state.tip = null;
  state.match = createMatch({ seed: Math.floor(state.clock * 1000) + 1, humanTeam: null });
}

/** Scales the 1280x720 canvas to fit the window, letterboxed. */
function fit() {
  const k = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  for (const c of [worldCanvas, canvas]) {
    c.style.width = `${VIEW.width * k}px`;
    c.style.height = `${VIEW.height * k}px`;
    c.style.left = `${(window.innerWidth - VIEW.width * k) / 2}px`;
    c.style.top = `${(window.innerHeight - VIEW.height * k) / 2}px`;
  }
}
window.addEventListener('resize', fit);
fit();

function startMatch() {
  state.seed += 1;
  state.match = createMatch({ seed: state.seed * 7919, humanTeam: 0, difficulty: state.difficulty });
  state.screen = SCREEN_MATCH;
  status.textContent = 'Kick-off: Tidewater Herons against Ember Kites.';
}

function handleMenus() {
  if (state.screen === SCREEN_TITLE) {
    if (wasPressed(input, 'Digit1')) state.difficulty = 'easy';
    if (wasPressed(input, 'Digit2')) state.difficulty = 'normal';
    if (wasPressed(input, 'Digit3')) state.difficulty = 'hard';
    if (wasPressed(input, 'Enter', 'Space') || input.mouse.leftClick) {
      audio.unlock();
      input.mouse.leftClick = false;
      startMatch();
    }
    return;
  }
  if (state.screen === SCREEN_PAUSE) {
    if (wasPressed(input, 'KeyP', 'Escape')) {
      state.screen = SCREEN_MATCH;
      state.confirmRestart = false;
    } else if (wasPressed(input, 'KeyR')) {
      // A restart throws the match away, so it takes a second press to confirm.
      if (state.confirmRestart) {
        state.confirmRestart = false;
        startMatch();
      } else state.confirmRestart = true;
    } else if (wasPressed(input, 'KeyQ')) goToTitle();
    return;
  }
  if (state.match.phase === PHASE_FULLTIME) {
    if (wasPressed(input, 'Enter') || input.mouse.leftClick) startMatch();
    else if (wasPressed(input, 'Escape')) goToTitle();
    return;
  }
  if (state.match.phase === PHASE_REPLAY && wasPressed(input, 'Space', 'Enter', 'KeyJ', 'KeyK')) state.match.replay.skip = true;
  if (wasPressed(input, 'KeyP', 'Escape')) state.screen = SCREEN_PAUSE;
  if (wasPressed(input, 'KeyH')) state.hints = !state.hints;
  if (state.match.phase !== PHASE_PENALTIES && state.match.humanTeam !== null) {
    if (wasPressed(input, 'KeyT')) status.textContent = `Shape: ${cycleFormation(state.match, state.match.humanTeam)}.`;
    if (wasPressed(input, 'KeyM')) status.textContent = `Mentality: ${cycleMentality(state.match, state.match.humanTeam)}.`;
  }
}

function update(frameDt) {
  handleMenus();
  const match = state.match;
  if (state.screen === SCREEN_PAUSE) return;
  const human = state.screen === SCREEN_MATCH;
  let control = null;
  if (human && match.phase === PHASE_PENALTIES) control = { penalty: readPenaltyControls(controls, input, frameDt) };
  else if (human && match.phase !== PHASE_REPLAY) control = readControls(controls, input, match, frameDt);
  state.accumulator = Math.min(state.accumulator + frameDt, 0.25);
  let first = true;
  while (state.accumulator >= STEP) {
    // The person's action is applied once, on the first step of the frame.
    let stepControl = control;
    if (control && !first) {
      stepControl = { ...control, action: null };
      if (control.penalty) stepControl.penalty = { ...control.penalty, released: false };
    }
    stepMatch(match, stepControl);
    first = false;
    state.accumulator -= STEP;
  }
  if (human && !shotName) {
    // The moments that earn a tip, the first time each comes up.
    const tac = match.tactics?.[match.humanTeam];
    if (match.phase === PHASE_PENALTIES) showTip('pens');
    else if (tac?.flowReady) showTip('flow');
    else if (match.weather?.mode === 'squall') showTip('squall');
    else if (match.time > 4) showTip('tactics');
    if (state.tip) state.tip.t -= frameDt;
  }
  for (const sound of match.sounds) audio.play(sound);
  if (match.sounds.some((s) => s.kind === 'roar')) status.textContent = `Goal! ${match.score[0]} to ${match.score[1]}.`;
  match.sounds.length = 0;
  audio.setExcitement(match.excitement);
  // The title screen's attract match restarts itself.
  if (!human && match.phase === PHASE_FULLTIME && match.phaseTime > 4) state.match = createMatch({ seed: Math.floor(state.clock * 1000), humanTeam: null });
}

function draw(extra = {}) {
  const ctx = renderer.ctx;
  const match = state.match;
  const title = state.screen === SCREEN_TITLE;
  const charge = title ? 0 : extra.power ?? (controls.charging ? chargePower(controls.charge) : 0);
  const replay = match.phase === PHASE_REPLAY;
  const pens = match.phase === PHASE_PENALTIES;
  const shown = replay ? replayFrame(match) : match;
  if (world) {
    drawWorld3d(world, shown, state.clock, { charge, snap: !!shotName });
    drawOverlay(renderer, state.clock, match.weather ? 0.62 * WEATHER_MODES[match.weather.mode].rainScale : 1);
    const c = shown.controlled;
    if (c && !title && !replay && match.phase !== PHASE_PENALTIES && match.phase !== PHASE_FULLTIME) {
      const feet = projectToScreen(world, c.x, c.y, 0);
      if (feet.visible) drawStamina(ctx, feet.x, feet.y + 16, c.stamina);
    }
    const owner = shown.ball.owner;
    if (owner && !title && !replay && match.phase !== PHASE_GOAL && match.phase !== PHASE_PENALTIES) {
      const at = projectToScreen(world, owner.x, owner.y, 4.4);
      if (at.visible) drawOwnerTag(ctx, owner, at.x, at.y);
    }
  } else {
    drawScene(renderer, shown, crowd, state.clock, { charge });
  }
  if (title) {
    drawTitle(ctx, state.difficulty, state.clock);
    return;
  }
  const fulltime = match.phase === PHASE_FULLTIME;
  // The full-time card carries the score itself, so the match HUD steps aside for it.
  if (!fulltime) drawScoreboard(ctx, match);
  if (replay) drawReplayTag(ctx, state.clock);
  if (!pens && !replay && match.phase !== PHASE_FULLTIME) drawTacticsCard(ctx, match, match.humanTeam ?? 0);
  if (pens) drawShootout(ctx, match);
  if (pens) drawPenaltyHints(ctx, match, controls.charging);
  else if (!replay && match.phase !== PHASE_FULLTIME && match.phase !== PHASE_GOAL) drawControlHints(ctx, match, state.hints, controls.charging);
  if (!pens && !replay && match.phase !== PHASE_FULLTIME) drawTicker(ctx, match);
  drawBanner(ctx, match.banner, match.goalTeam ?? 0, pens ? 1 : undefined);
  if (match.phase === PHASE_FULLTIME) drawFullTime(ctx, match, state.clock);
  if (state.screen === SCREEN_MATCH && !replay) drawTip(ctx, state.tip);
  if (state.screen === SCREEN_PAUSE) drawPause(ctx, state.confirmRestart);
}

if (shotName) {
  // A screenshot scene: one still frame of a match played forward from the seed.
  const scene = buildShot(shotName, Number(params.get('seed') ?? 1));
  if (scene) {
    state.match = scene.match;
    state.screen = scene.title ? SCREEN_TITLE : SCREEN_MATCH;
    state.clock = scene.match.time + scene.match.phaseTime;
    draw({ power: scene.power ?? 0 });
    document.body.dataset.ready = '1';
  }
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    state.clock += dt;
    pollGamepad(input);
    update(dt);
    draw();
    endFrame(input);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
