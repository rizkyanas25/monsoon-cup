// The match: phases (kick-off, open play, goal, replay, set piece, half-time, penalties,
// full-time), the clock and
// score, who has the ball, tackles and saves, the restarts after the ball goes out, and the
// statistics the full-time screen shows. One call to stepMatch advances it by STEP seconds.
import { BALL, DIFFICULTY, GOALKEEPER, MATCH, PITCH, PLAYER, REPLAY, STEP, TEAMS, inPuddle } from './config.js';
import { OUT_END, OUT_GOAL, OUT_SIDE, createBall, placeBall, stepBall } from './ball.js';
import { aiIntent, chooseChasers } from './ai.js';
import { attackDir, canControl, carryBall, firstTouchChance, createPlayers, homeSpot, keeperInHands, separatePlayers, steerPlayer } from './players.js';
import { createRandom } from './random.js';
import { clamp, dist } from './vec.js';
import { createFx, shake, skid, splash, spray, stepFx } from './fx.js';
import { startShootout, stepShootout } from './penalties.js';
import { createTeamTactics, recordPossessionChain, tacticalHomeSpot } from './tactics.js';
import { createWeather, triggerGoalLightning, updateWeather } from './weather.js';

export const PHASE_KICKOFF = 'kickoff';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_SETPIECE = 'setpiece';
export const PHASE_HALFTIME = 'halftime';
export const PHASE_FULLTIME = 'fulltime';
export const PHASE_REPLAY = 'replay';
export const PHASE_PENALTIES = 'penalties';

/**
 * A new match. humanTeam is 0 (the person plays the Herons) or null (the computer plays both,
 * as the title screen's attract mode and the screenshot scenes do).
 */
export function createMatch({ seed = 7, humanTeam = 0, difficulty = 'normal' } = {}) {
  const match = {
    rng: createRandom(seed),
    level: DIFFICULTY[difficulty],
    difficulty,
    humanTeam,
    players: createPlayers(),
    ball: createBall(),
    phase: PHASE_KICKOFF,
    phaseTime: 0,
    time: 0,
    half: 1,
    score: [0, 0],
    kickoffTeam: 0,
    lastPossession: 0,
    controlled: null,
    setPiece: null,
    excitement: 0.2,
    roar: 0,
    banner: null,
    events: [],
    lastScorer: null,
    stats: { shots: [0, 0], onTarget: [0, 0], passes: [0, 0], possession: [0, 0], tackles: [0, 0], saves: [0, 0] },
    sounds: [],
    fx: createFx(seed),
    tactics: createTeamTactics(),
    weather: createWeather(),
    freeze: 0,
    pendingAction: null,
    scorePop: null,
    steps: 0,
    tape: [],
    replay: null,
    shootout: null,
    onShot: null,
    onPass: null,
  };
  match.onShot = (player, flow = false) => {
    match.stats.shots[player.team] += 1;
    match.ball.fromShot = true;
    match.ball.flowShot = flow;
    match.sounds.push({ kind: 'kick', power: 1 });
    match.excitement = Math.min(1, match.excitement + 0.35);
  };
  match.onPass = (player) => {
    match.stats.passes[player.team] += 1;
    match.ball.fromShot = false;
    match.ball.flowShot = false;
    match.sounds.push({ kind: 'kick', power: 0.45 });
  };
  if (humanTeam !== null) match.controlled = match.players.find((p) => p.team === humanTeam && p.role === 'striker');
  setupKickoff(match, 0);
  return match;
}

/** Match minutes shown on the clock: each half runs 0'..45' and 45'..90'. */
export function clockMinutes(match) {
  return Math.min(90, Math.floor((match.time / (MATCH.halfSeconds * 2)) * 90));
}

/**
 * A big announcement. kind sets how loud it arrives: 'goal' slams in, 'event' (a save, the
 * woodwork) pops, 'info' (restarts, the half) just fades.
 */
function say(match, text, seconds = 2.2, kind = 'info', sub = null) {
  match.banner = { text, t: seconds, total: seconds, kind, sub };
}

function logEvent(match, text) {
  match.events.push({ minute: clockMinutes(match), text });
  if (match.events.length > 80) match.events.shift();
}

/** Lines both teams up in their own halves, the kick-off team's striker on the centre spot. */
export function setupKickoff(match, team) {
  match.kickoffTeam = team;
  match.phase = PHASE_KICKOFF;
  match.tape = [];
  match.replay = null;
  match.phaseTime = 0;
  placeBall(match.ball, PITCH.length / 2, PITCH.width / 2);
  for (const p of match.players) {
    const home = tacticalHomeSpot(match, p);
    const own = p.team === 0 ? Math.min(home.x, PITCH.length / 2 - 3) : Math.max(home.x, PITCH.length / 2 + 3);
    p.x = own;
    p.y = home.y;
    p.vx = 0;
    p.vy = 0;
    p.faceX = attackDir(p.team);
    p.faceY = 0;
    p.slideTime = 0;
    p.stunned = 0;
  }
  const taker = match.players.find((p) => p.team === team && p.role === 'striker');
  taker.x = PITCH.length / 2 - attackDir(team) * 1.2;
  taker.y = PITCH.width / 2;
  if (match.humanTeam === team) match.controlled = taker;
}

/** Hands the ball to a player and makes that player the person's when it is their team. */
/**
 * A ball too hot to kill: it comes off the player's body, most of its pace gone, at an angle, and
 * drops loose a stride or two away for whoever is quickest, the player who touched it included.
 */
function heavyTouch(match, player) {
  const ball = match.ball;
  const speed = Math.hypot(ball.vx, ball.vy);
  const keep = match.rng.range(0.18, 0.32);
  const turn = match.rng.range(-0.9, 0.9);
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const vx = ball.vx * keep;
  const vy = ball.vy * keep;
  ball.vx = vx * c - vy * s;
  ball.vy = vx * s + vy * c;
  ball.vz = Math.min(ball.vz, 0) * -0.3 + match.rng.range(0, 1.5);
  ball.lastTouch = player;
  ball.fromShot = false;
  player.kickCooldown = 0.12;
  match.sounds.push({ kind: 'kick', power: Math.min(0.6, speed / 40) });
}

function giveBall(match, player) {
  const ball = match.ball;
  const prevOwnerTeam = ball.lastTouch ? ball.lastTouch.team : null;
  // A keeper may take it in hand only off the other side (a save, a catch, a loose ball they
  // played), never from a teammate's back-pass.
  player.inHands = player.role === 'keeper' && (!ball.lastTouch || ball.lastTouch.team !== player.team);
  ball.owner = player;
  ball.lastTouch = player;
  ball.fromShot = false;
  ball.flowShot = false;
  recordPossessionChain(match, player, prevOwnerTeam);
  // A moment to settle the ball before anyone can nick it back off them standing up.
  player.shielded = 0.5;
  player.holding = 0;
  player.think = match.level.reaction;
  match.lastPossession = player.team;
  if (match.humanTeam === player.team) match.controlled = player;
}

function awardSetPiece(match, team, kind, x, y) {
  match.phase = PHASE_SETPIECE;
  match.tape = [];
  match.phaseTime = 0;
  placeBall(match.ball, x, y);
  // The nearest player of the team taking it walks to the ball.
  let taker = null;
  let best = Infinity;
  for (const p of match.players) {
    if (p.team !== team) continue;
    if (kind !== 'goal kick' && p.role === 'keeper') continue;
    if (kind === 'goal kick' && p.role !== 'keeper') continue;
    const d = dist(p, match.ball);
    if (d < best) {
      best = d;
      taker = p;
    }
  }
  match.setPiece = { team, kind, taker };
  match.lastPossession = team;
  // Opponents give the taker room.
  for (const p of match.players) {
    if (p.team !== team && dist(p, match.ball) < 6) {
      const dx = p.x - match.ball.x || 1;
      const dy = p.y - match.ball.y;
      const d = Math.hypot(dx, dy) || 1;
      p.x = match.ball.x + (dx / d) * 6;
      p.y = match.ball.y + (dy / d) * 6;
    }
  }
  say(match, `${kind.toUpperCase()}: ${TEAMS[team].short}`, 1.4);
  match.sounds.push({ kind: 'whistle', short: true });
}

/** The ball left the pitch: a goal, a throw-in, a corner or a goal kick. */
function handleOut(match, out) {
  const ball = match.ball;
  const touched = ball.lastTouch ? ball.lastTouch.team : 0;
  if (out.out === OUT_GOAL) {
    const scorerTeam = out.side === 1 ? 0 : 1;
    match.score[scorerTeam] += 1;
    const scorer = ball.lastTouch && ball.lastTouch.team === scorerTeam ? ball.lastTouch : null;
    match.lastScorer = scorer;
    if (scorer) {
      // Every goal is a shot on target, including one walked into the net or turned in off a pass.
      scorer.goals = (scorer.goals ?? 0) + 1;
      match.stats.onTarget[scorerTeam] += 1;
      if (!ball.fromShot) match.stats.shots[scorerTeam] += 1;
    }
    const name = scorer ? `${scorer.name} #${scorer.number}` : 'own goal';
    logEvent(match, `GOAL ${TEAMS[scorerTeam].short}: ${name}`);
    const minute = clockMinutes(match);
    say(match, 'GOAL!', MATCH.goalPauseSeconds, 'goal', scorer ? `${scorer.name} #${scorer.number} · ${minute}'` : `Own goal · ${minute}'`);
    match.scorePop = { team: scorerTeam, t: 0 };
    match.freeze = 0.12;
    shake(match.fx, 8, 0.38);
    splash(match.fx, ball.x, ball.y, 14, 5);
    match.phase = PHASE_GOAL;
    match.phaseTime = 0;
    match.goalTeam = scorerTeam;
    match.roar = 1;
    match.excitement = 1;
    triggerGoalLightning(match);
    match.sounds.push({ kind: 'roar' });
    for (const p of match.players) {
      p.celebrating = p.team === scorerTeam ? MATCH.goalPauseSeconds : 0;
      p.kneeSlid = false;
    }
    match.celebrant = scorer ?? nearestTo(match, ball, scorerTeam);
    ball.vx *= 0.25;
    ball.vy *= 0.25;
    return;
  }
  if (out.out === OUT_SIDE) {
    const y = ball.y < 0 ? 0.3 : PITCH.width - 0.3;
    awardSetPiece(match, 1 - touched, 'throw-in', clamp(ball.x, 1, PITCH.length - 1), y);
    return;
  }
  if (out.out === OUT_END) {
    const defending = out.side === 0 ? 0 : 1;
    if (touched === defending) {
      const x = out.side === 0 ? 0.6 : PITCH.length - 0.6;
      const y = ball.y < PITCH.width / 2 ? 0.6 : PITCH.width - 0.6;
      awardSetPiece(match, 1 - defending, 'corner', x, y);
    } else {
      const x = out.side === 0 ? PITCH.sixDepth : PITCH.length - PITCH.sixDepth;
      awardSetPiece(match, defending, 'goal kick', x, PITCH.width / 2);
    }
  }
}

/** A keeper meeting a shot: a catch when it is low and slow enough, else a parry. */
function keeperSave(match, keeper) {
  const ball = match.ball;
  if (ball.owner !== null || keeper.stunned > 0) return;
  const d = dist(keeper, ball);
  if (d > GOALKEEPER.reach || ball.z > PITCH.crossbar + 0.4) return;
  const shooter = ball.lastTouch;
  const fromShot = shooter && shooter.team !== keeper.team && ball.fromShot && Math.hypot(ball.vx, ball.vy) > 8;
  const speed = Math.hypot(ball.vx, ball.vy);
  const catchChance = clamp(1.25 - speed / 30 - d / 4, 0.1, 0.95);
  if (fromShot) {
    match.stats.onTarget[shooter.team] += 1;
    match.stats.saves[keeper.team] += 1;
    keeper.saves = (keeper.saves ?? 0) + 1;
    match.excitement = 1;
    match.roar = Math.max(match.roar, 0.55);
    logEvent(match, `Save by ${keeper.name} (${TEAMS[keeper.team].short})`);
    match.freeze = 0.08;
    shake(match.fx, 3, 0.18);
    splash(match.fx, keeper.x, keeper.y, 10, 4);
  }
  if (match.rng.chance(catchChance)) {
    giveBall(match, keeper);
    if (fromShot) say(match, 'SAVED!', 1.2, 'event');
  } else {
    // A parry: push it wide.
    const dir = attackDir(keeper.team);
    ball.vx = dir * Math.abs(ball.vx) * 0.45 + dir * 3;
    ball.vy = (ball.y < keeper.y ? -1 : 1) * (6 + match.rng.range(0, 5));
    ball.vz = 2.5;
    ball.lastTouch = keeper;
    keeper.kickCooldown = 0.4;
    if (fromShot) say(match, 'PARRIED!', 1.2, 'event');
  }
}

/** Free ball: the first player within reach traps it. Owned ball: a close opponent may win it. */
function resolvePossession(match, dt) {
  const ball = match.ball;
  if (ball.owner === null) {
    for (const p of match.players) if (p.role === 'keeper') keeperSave(match, p);
    if (ball.owner !== null) return;
    let best = null;
    let bestD = Infinity;
    for (const p of match.players) {
      if (!canControl(p, ball)) continue;
      const d = dist(p, ball);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (best) {
      const wasShot = ball.lastTouch && ball.lastTouch.team !== best.team && Math.hypot(ball.vx, ball.vy) > 12;
      if (wasShot && best.role !== 'keeper') match.sounds.push({ kind: 'kick', power: 0.3 });
      if (match.rng.next() < firstTouchChance(best, ball)) giveBall(match, best);
      else heavyTouch(match, best);
    }
    return;
  }
  const owner = ball.owner;
  if (keeperInHands(owner, ball)) return;
  for (const p of match.players) {
    if (p.team === owner.team || p.stunned > 0) continue;
    const d = dist(p, ball);
    if (p.slideTime > 0 && d < PLAYER.tackleReach) {
      // A slide that reaches the ball wins it clean; one that reaches the man instead trips him.
      match.stats.tackles[p.team] += 1;
      owner.stunned = PLAYER.stunTime;
      ball.owner = null;
      ball.vx = p.vx * 0.6;
      ball.vy = p.vy * 0.6;
      ball.lastTouch = p;
      match.sounds.push({ kind: 'tackle' });
      return;
    }
    if (p.role === 'keeper' && d < GOALKEEPER.reach && inOwnBox(p)) {
      // A keeper comes off the line and smothers a dribble in the box.
      if (match.rng.chance(dt * 5)) {
        giveBall(match, p);
        owner.stunned = 0.3;
        match.stats.tackles[p.team] += 1;
        say(match, 'SMOTHERED!', 1.1, 'event');
        match.sounds.push({ kind: 'tackle' });
        return;
      }
      continue;
    }
    if (d < BALL.controlRadius * 0.9 && p.role !== 'keeper' && !(owner.shielded > 0)) {
      // Standing pressure: the closer and fresher the presser, the likelier the steal.
      const edge = (p.stamina - owner.stamina) * 0.6 + 0.9;
      if (match.rng.chance(edge * dt * 1.6)) {
        match.stats.tackles[p.team] += 1;
        giveBall(match, p);
        p.kickCooldown = 0;
        owner.stunned = 0.25;
        match.sounds.push({ kind: 'tackle' });
        return;
      }
    }
  }
}

/** The person's player, nearest the ball on their team, when they ask to switch. */
export function switchPlayer(match) {
  if (match.humanTeam === null) return;
  let best = null;
  let bestD = Infinity;
  for (const p of match.players) {
    if (p.team !== match.humanTeam || p.role === 'keeper' || p === match.controlled) continue;
    const d = dist(p, match.ball);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (best) match.controlled = best;
}

/**
 * Advances the match one STEP. control is the person's wish for their player this step:
 * { wx, wy, sprint, action } where action is a function(match, player) or null; pass null for
 * no person (attract mode, screenshots).
 */
export function stepMatch(match, control) {
  const dt = STEP;
  // Hit-stop: the world holds for a beat after a goal, a save or the woodwork. A press made
  // during it is kept and played on the first step after.
  if (match.freeze > 0) {
    match.freeze -= dt;
    if (control && control.action) match.pendingAction = control.action;
    match.fx.shake.t = Math.max(0, match.fx.shake.t - dt);
    return;
  }
  if (control && !control.action && match.pendingAction) control = { ...control, action: match.pendingAction };
  match.pendingAction = null;
  match.steps += 1;
  if (match.phase === PHASE_PLAY || (match.phase === PHASE_GOAL && match.phaseTime < REPLAY.after)) record(match);
  stepFx(match.fx, dt);
  if (match.scorePop) match.scorePop.t += dt;
  match.phaseTime += dt;
  match.excitement = Math.max(0.15, match.excitement - dt * 0.12);
  match.roar = Math.max(0, match.roar - dt * 0.25);
  if (match.banner) {
    match.banner.t -= dt;
    if (match.banner.t <= 0) match.banner = null;
  }

  if (match.phase === PHASE_FULLTIME) {
    for (const p of match.players) steerPlayer(p, 0, 0, dt);
    return;
  }
  if (match.phase === PHASE_HALFTIME) {
    if (match.phaseTime > 2.5) {
      match.half = 2;
      setupKickoff(match, 1);
      say(match, 'SECOND HALF', 1.6);
      match.sounds.push({ kind: 'whistle' });
    }
    return;
  }
  if (match.phase === PHASE_GOAL) {
    stepBall(match.ball, dt);
    holdInNet(match.ball, match.goalTeam);
    celebrate(match, dt);
    wetFeet(match);
    if (match.phaseTime > MATCH.goalPauseSeconds) {
      if (match.tape.length * 2 * STEP > 1.2) startReplay(match);
      else setupKickoff(match, 1 - match.goalTeam);
    }
    return;
  }
  if (match.phase === PHASE_REPLAY) {
    const r = match.replay;
    // Real speed up to the last second before the goal, then slow.
    r.t += dt * (r.t < r.goalAt - 1 ? 1 : REPLAY.speed);
    if (r.skip || r.t >= r.frames.length * 2 * STEP) setupKickoff(match, 1 - match.goalTeam);
    return;
  }
  if (match.phase === PHASE_PENALTIES) {
    stepShootout(match, control ? control.penalty ?? null : null, dt, SHOOTOUT_HOOKS);
    return;
  }

  const kickFrom = Math.hypot(match.ball.vx, match.ball.vy);
  const roles = chooseChasers(match);
  const waiting = match.phase === PHASE_KICKOFF || match.phase === PHASE_SETPIECE;

  for (const p of match.players) {
    const human = match.humanTeam !== null && p === match.controlled && control !== null;
    let intent;
    if (waiting) {
      const taker = match.phase === PHASE_KICKOFF ? null : match.setPiece.taker;
      if (p === taker) {
        const spot = { x: match.ball.x - attackDir(p.team) * 0.9, y: match.ball.y };
        const d = dist(p, spot);
        intent = { wx: ((spot.x - p.x) / (d || 1)) * Math.min(7, d * 5), wy: ((spot.y - p.y) / (d || 1)) * Math.min(7, d * 5), sprint: false };
      } else {
        intent = { wx: 0, wy: 0, sprint: false };
      }
    } else if (human) {
      intent = control;
    } else {
      intent = aiIntent(match, p, roles, dt);
    }
    p.sprinting = intent.sprint;
    steerPlayer(p, intent.wx, intent.wy, dt);
  }
  for (const p of match.players) {
    p.onBall = match.ball.owner === p;
    p.heldFor = p.onBall && p.role === 'keeper' ? (p.heldFor ?? 0) + dt : 0;
    if (p.shielded > 0) p.shielded -= dt;
  }
  separatePlayers(match.players);

  // Restarts: after a short wait the ball is handed to the taker.
  if (match.phase === PHASE_KICKOFF && match.phaseTime > MATCH.kickoffDelay) {
    match.phase = PHASE_PLAY;
    giveBall(match, match.players.find((p) => p.team === match.kickoffTeam && p.role === 'striker'));
    match.sounds.push({ kind: 'whistle' });
  } else if (match.phase === PHASE_SETPIECE && match.phaseTime > MATCH.setPieceDelay) {
    match.phase = PHASE_PLAY;
    const taker = match.setPiece.taker;
    taker.x = match.ball.x - attackDir(taker.team) * 0.8;
    taker.y = match.ball.y;
    giveBall(match, taker);
    match.setPiece = null;
  }
  if (match.phase !== PHASE_PLAY) return;

  // The person's action (pass, shoot, tackle, switch) happens once their player has moved.
  if (control && control.action && match.controlled) control.action(match, match.controlled);

  match.time += dt;
  if (match.ball.owner) {
    carryBall(match.ball, match.ball.owner);
    match.stats.possession[match.ball.owner.team] += dt;
  }
  const out = stepBall(match.ball, dt, match.weather);
  updateWeather(match, dt);
  ballSpray(match, out, kickFrom);
  wetFeet(match);
  if (out.woodwork) {
    match.sounds.push({ kind: 'post' });
    say(match, 'OFF THE WOODWORK!', 1.2, 'event');
    match.freeze = 0.08;
    shake(match.fx, 5, 0.26);
    match.excitement = 1;
    match.roar = Math.max(match.roar, 0.6);
  }
  if (out.out) {
    handleOut(match, out);
    return;
  }
  resolvePossession(match, dt);

  // The crowd leans in when the ball nears a box.
  const nearBox = Math.min(match.ball.x, PITCH.length - match.ball.x) < PITCH.boxDepth + 4;
  if (nearBox) match.excitement = Math.min(1, match.excitement + dt * 0.4);

  if (match.time >= MATCH.halfSeconds * match.half) {
    match.ball.owner = null;
    match.sounds.push({ kind: 'whistle', long: true });
    if (match.half === 1) {
      match.phase = PHASE_HALFTIME;
      match.phaseTime = 0;
      say(match, 'HALF-TIME', 2.5);
      logEvent(match, `Half-time ${match.score[0]}-${match.score[1]}`);
    } else if (match.score[0] === match.score[1]) {
      // Level after ninety: the cup is settled from the spot.
      logEvent(match, `Full-time ${match.score[0]}-${match.score[1]}, penalties`);
      match.phase = PHASE_PENALTIES;
      match.phaseTime = 0;
      startShootout(match);
      say(match, 'PENALTIES!', 2, 'event', 'Five each, then sudden death');
    } else {
      match.phase = PHASE_FULLTIME;
      match.phaseTime = 0;
      logEvent(match, `Full-time ${match.score[0]}-${match.score[1]}`);
    }
  }
}

const SHOOTOUT_HOOKS = {
  say,
  logEvent,
  holdInNet,
  finish(match, winner) {
    const [a, b] = match.shootout.kicks.map((k) => k.filter(Boolean).length);
    logEvent(match, `${TEAMS[winner].short} win ${Math.max(a, b)}-${Math.min(a, b)} on penalties`);
    match.phase = PHASE_FULLTIME;
    match.phaseTime = 0;
    match.controlled = null;
    match.sounds.push({ kind: 'whistle', long: true });
  },
};

/**
 * The replay tape: every other step of open play (and the moment after a goal), each frame a
 * copy of the players and the ball, so the seconds before a goal can be shown again.
 */
function record(match) {
  if (match.steps % 2) return;
  const players = match.players.map((p) => ({ ...p }));
  const owner = match.ball.owner ? players[match.players.indexOf(match.ball.owner)] : null;
  match.tape.push({ players, ball: { ...match.ball, owner, trail: match.ball.trail.slice() } });
  const keep = Math.round((REPLAY.seconds + REPLAY.after) / (2 * STEP));
  if (match.tape.length > keep) match.tape.shift();
}

/** Starts the replay of the tape, with a camera that follows the ball smoothly. */
function startReplay(match) {
  const frames = match.tape;
  const cams = frames.map((_, i) => {
    let x = 0;
    let y = 0;
    let n = 0;
    for (let j = Math.max(0, i - 18); j <= Math.min(frames.length - 1, i + 18); j += 1) {
      x += frames[j].ball.x;
      y += frames[j].ball.y;
      n += 1;
    }
    return { x: x / n, y: y / n };
  });
  const goalAt = Math.max(0, frames.length * 2 * STEP - REPLAY.after);
  match.replay = { frames, cams, t: 0, goalAt, skip: false };
  match.tape = [];
  match.phase = PHASE_REPLAY;
  match.phaseTime = 0;
  match.banner = null;
}

/** What the replay shows now: the match with the players and ball of the current frame. */
export function replayFrame(match) {
  const r = match.replay;
  const i = Math.min(r.frames.length - 1, Math.floor(r.t / (2 * STEP)));
  const f = r.frames[i];
  return { ...match, players: f.players, ball: f.ball, controlled: null, celebrant: null, replayCam: r.cams[i] };
}

/** After a goal the net catches the ball: it stays between the posts, behind the line. */
export function holdInNet(ball, scorerTeam) {
  const top = (PITCH.width - PITCH.goalWidth) / 2 + 0.3;
  const bottom = top + PITCH.goalWidth - 0.6;
  const back = scorerTeam === 0 ? PITCH.length + PITCH.goalDepth - 0.4 : -PITCH.goalDepth + 0.4;
  const line = scorerTeam === 0 ? PITCH.length + 0.2 : -0.2;
  const lo = Math.min(back, line);
  const hi = Math.max(back, line);
  if (ball.x < lo || ball.x > hi) {
    ball.x = clamp(ball.x, lo, hi);
    ball.vx *= -0.2;
  }
  if (ball.y < top || ball.y > bottom) {
    ball.y = clamp(ball.y, top, bottom);
    ball.vy *= -0.2;
  }
  ball.z = Math.min(ball.z, PITCH.crossbar - 0.3);
}

/** Possession shares in percent, for the HUD and the full-time screen. */
export function possessionShare(match) {
  const [a, b] = match.stats.possession;
  const total = a + b || 1;
  const home = Math.round((a / total) * 100);
  return [home, 100 - home];
}

/** Is this player inside the penalty box in front of their own goal? */
function inOwnBox(p) {
  const fromLine = p.team === 0 ? p.x : PITCH.length - p.x;
  return fromLine < PITCH.boxDepth && Math.abs(p.y - PITCH.width / 2) < PITCH.boxWidth / 2;
}

/** The player of a team nearest a point. */
function nearestTo(match, point, team) {
  let best = null;
  let bestD = Infinity;
  for (const p of match.players) {
    if (p.team !== team || p.role === 'keeper') continue;
    const d = dist(p, point);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/**
 * The goal celebration, cast in roles: the scorer runs for the corner and knee-slides through
 * the wet grass, teammates follow in a loose wave (nearest first, the gaps shrinking), the
 * scoring keeper stays home, and the beaten side stands still.
 */
function celebrate(match, dt) {
  const team = match.goalTeam;
  const lead = match.celebrant;
  const dir = attackDir(team);
  const cornerX = dir > 0 ? PITCH.length - 9 : 9;
  const cornerY = match.ball.y < PITCH.width / 2 ? 9 : PITCH.width - 9;
  const t = match.phaseTime;
  const mates = match.players
    .filter((p) => p.team === team && p.role !== 'keeper' && p !== lead)
    .sort((a, b) => dist(a, lead ?? a) - dist(b, lead ?? b));
  const delays = [0.2, 0.24, 0.28, 0.32, 0.36, 0.4, 0.44, 0.48, 0.52, 0.56];
  for (const p of match.players) {
    p.sprinting = false;
    let wx = 0;
    let wy = 0;
    if (p === lead && t > 0.12) {
      const d = Math.hypot(cornerX - p.x, cornerY - p.y);
      if (!p.kneeSlid && d < 3) {
        p.kneeSlid = true;
        p.slideTime = 0.45;
        const k = 6 / (Math.hypot(p.vx, p.vy) || 1);
        p.vx *= k;
        p.vy *= k;
        skid(match.fx, p.x, p.y, p.x + p.vx * 0.45, p.y + p.vy * 0.45);
        splash(match.fx, p.x, p.y, 12, 4);
      }
      if (!p.kneeSlid) {
        wx = ((cornerX - p.x) / (d || 1)) * 8.6;
        wy = ((cornerY - p.y) / (d || 1)) * 8.6;
      }
    } else if (p.team === team && p.role !== 'keeper' && lead) {
      const rank = mates.indexOf(p);
      if (t > delays[Math.max(0, rank)]) {
        const a = p.id * 1.3;
        const tx = lead.x + Math.cos(a) * 1.5;
        const ty = lead.y + Math.sin(a) * 1.5;
        const d = Math.hypot(tx - p.x, ty - p.y);
        const v = Math.min(8, d * 3);
        wx = ((tx - p.x) / (d || 1)) * v;
        wy = ((ty - p.y) / (d || 1)) * v;
      }
    } else if (p.role === 'keeper' && p.team !== team) {
      // The beaten keeper turns to look at the net.
      p.faceX = -attackDir(p.team);
      p.faceY = 0;
    }
    steerPlayer(p, wx, wy, dt);
  }
  // Players face where they run, so the slide and the chase read in a still frame.
}

/** Spray off a kicked ball, a hard bounce, or a ball skimming through a puddle. */
function ballSpray(match, out, kickFrom) {
  const ball = match.ball;
  const fx = match.fx;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (ball.owner === null && speed - kickFrom > 6 && ball.z < 0.6) {
    spray(fx, ball.x, ball.y, ball.vx, ball.vy, Math.round(4 + speed / 4), speed * 0.12, speed * 0.28, 0.6);
  }
  if (out.bounced > 1.4) splash(fx, ball.x, ball.y, Math.round(4 + out.bounced * 1.2), 1.5 + out.bounced * 0.5);
  if (out.puddle && speed > 3 && match.steps % 3 === 0) {
    spray(fx, ball.x, ball.y, ball.vx, ball.vy, 2, speed * 0.2, speed * 0.4, 0.9, [0.8, 2]);
  }
}

/** Boots throw water when they run through a puddle; slides leave a skid in the wet grass. */
function wetFeet(match) {
  const fx = match.fx;
  for (const p of match.players) {
    const speed = Math.hypot(p.vx, p.vy);
    if (p.slideTime > 0) {
      if (match.steps % 6 === 0) skid(fx, p.x - p.vx / 20, p.y - p.vy / 20, p.x, p.y);
      if (match.steps % 2 === 0) spray(fx, p.x, p.y, -p.vy, p.vx, 1, 1.5, 3.5, 0.4, [0.6, 1.6]);
      if (match.steps % 2 === 1) spray(fx, p.x, p.y, p.vy, -p.vx, 1, 1.5, 3.5, 0.4, [0.6, 1.6]);
    } else if (speed > 4.5 && match.steps % 7 === p.id % 7 && inPuddle(p.x, p.y)) {
      splash(fx, p.x, p.y, 4, 2.2);
    }
  }
}
