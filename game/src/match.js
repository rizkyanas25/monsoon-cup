// The match: phases (kick-off, open play, goal, set piece, half-time, full-time), the clock and
// score, who has the ball, tackles and saves, the restarts after the ball goes out, and the
// statistics the full-time screen shows. One call to stepMatch advances it by STEP seconds.
import { BALL, DIFFICULTY, GOALKEEPER, MATCH, PITCH, PLAYER, STEP, TEAMS } from './config.js';
import { OUT_END, OUT_GOAL, OUT_SIDE, createBall, placeBall, stepBall } from './ball.js';
import { aiIntent, chooseChasers } from './ai.js';
import { attackDir, canControl, carryBall, createPlayers, homeSpot, separatePlayers, steerPlayer } from './players.js';
import { createRandom } from './random.js';
import { clamp, dist } from './vec.js';

export const PHASE_KICKOFF = 'kickoff';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_SETPIECE = 'setpiece';
export const PHASE_HALFTIME = 'halftime';
export const PHASE_FULLTIME = 'fulltime';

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
    onShot: null,
    onPass: null,
  };
  match.onShot = (player) => {
    match.stats.shots[player.team] += 1;
    match.sounds.push({ kind: 'kick', power: 1 });
    match.excitement = Math.min(1, match.excitement + 0.35);
  };
  match.onPass = (player) => {
    match.stats.passes[player.team] += 1;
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

function say(match, text, seconds = 2.2) {
  match.banner = { text, t: seconds, total: seconds };
}

function logEvent(match, text) {
  match.events.push({ minute: clockMinutes(match), text });
  if (match.events.length > 12) match.events.shift();
}

/** Lines both teams up in their own halves, the kick-off team's striker on the centre spot. */
export function setupKickoff(match, team) {
  match.kickoffTeam = team;
  match.phase = PHASE_KICKOFF;
  match.phaseTime = 0;
  placeBall(match.ball, PITCH.length / 2, PITCH.width / 2);
  for (const p of match.players) {
    const home = homeSpot(p.team, p.slot);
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
function giveBall(match, player) {
  const ball = match.ball;
  ball.owner = player;
  ball.lastTouch = player;
  player.holding = 0;
  player.think = match.level.reaction;
  match.lastPossession = player.team;
  if (match.humanTeam === player.team) match.controlled = player;
}

function awardSetPiece(match, team, kind, x, y) {
  match.phase = PHASE_SETPIECE;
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
    const name = scorer ? `${scorer.name} #${scorer.number}` : 'own goal';
    logEvent(match, `GOAL ${TEAMS[scorerTeam].short}: ${name}`);
    say(match, 'GOAL!', MATCH.goalPauseSeconds);
    match.phase = PHASE_GOAL;
    match.phaseTime = 0;
    match.goalTeam = scorerTeam;
    match.roar = 1;
    match.excitement = 1;
    match.sounds.push({ kind: 'roar' });
    for (const p of match.players) if (p.team === scorerTeam) p.celebrating = MATCH.goalPauseSeconds;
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
  const fromShot = shooter && shooter.team !== keeper.team && Math.hypot(ball.vx, ball.vy) > 12;
  const speed = Math.hypot(ball.vx, ball.vy);
  const catchChance = clamp(1.25 - speed / 30 - d / 4, 0.1, 0.95);
  if (fromShot) {
    match.stats.onTarget[shooter.team] += 1;
    match.stats.saves[keeper.team] += 1;
    match.excitement = 1;
    match.roar = Math.max(match.roar, 0.55);
    logEvent(match, `Save by ${keeper.name} (${TEAMS[keeper.team].short})`);
  }
  if (match.rng.chance(catchChance)) {
    giveBall(match, keeper);
    if (fromShot) say(match, 'SAVED!', 1.2);
  } else {
    // A parry: push it wide.
    const dir = attackDir(keeper.team);
    ball.vx = dir * Math.abs(ball.vx) * 0.45 + dir * 3;
    ball.vy = (ball.y < keeper.y ? -1 : 1) * (6 + match.rng.range(0, 5));
    ball.vz = 2.5;
    ball.lastTouch = keeper;
    keeper.kickCooldown = 0.4;
    if (fromShot) say(match, 'PARRIED!', 1.2);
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
      giveBall(match, best);
    }
    return;
  }
  const owner = ball.owner;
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
    if (d < BALL.controlRadius * 0.9 && p.role !== 'keeper') {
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
  match.phaseTime += dt;
  match.excitement = Math.max(0.15, match.excitement - dt * 0.12);
  match.roar = Math.max(0, match.roar - dt * 0.35);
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
    for (const p of match.players) {
      const cheer = p.celebrating > 0 ? Math.sin(match.phaseTime * 9 + p.id) * 2 : 0;
      steerPlayer(p, cheer, cheer * 0.5, dt);
    }
    if (match.phaseTime > MATCH.goalPauseSeconds) setupKickoff(match, 1 - match.goalTeam);
    return;
  }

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
  const out = stepBall(match.ball, dt);
  if (out.woodwork) {
    match.sounds.push({ kind: 'post' });
    say(match, 'OFF THE WOODWORK!', 1.2);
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
    } else {
      match.phase = PHASE_FULLTIME;
      match.phaseTime = 0;
      logEvent(match, `Full-time ${match.score[0]}-${match.score[1]}`);
    }
  }
}

/** After a goal the net catches the ball: it stays between the posts, behind the line. */
function holdInNet(ball, scorerTeam) {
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
