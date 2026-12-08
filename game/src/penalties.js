// The penalty shoot-out: a level match is settled from the spot at the Kites' end. Five kicks
// each, taken in turn, then sudden death. Each kick runs through stages: set up (taker on the
// run-up, keeper on the line), aim (the person steers the aim along the goal line and holds the
// shot key for power; the computer picks a corner), the run-up, the flight (real ball physics,
// the keeper diving the way they guessed), and the result. The person keeps goal for the
// Herons by holding up or down as the kick is struck to pick a side, or nothing to stand tall.
import { PENALTY, PITCH, SHOT, TEAMS } from './config.js';
import { OUT_GOAL, kickBall, placeBall, stepBall } from './ball.js';
import { clamp } from './vec.js';
import { shake, splash } from './fx.js';

const GOAL_X = PITCH.length;
const SPOT_X = PITCH.length - PITCH.penaltySpot;
const MID_Y = PITCH.width / 2;
const RUNUP = { x: SPOT_X - 2.6, y: MID_Y + 1.4 };

/** Takers in order: the striker first, then the rest of the outfield by shirt slot. */
function takers(match, team) {
  return match.players
    .filter((p) => p.team === team && p.role !== 'keeper')
    .sort((a, b) => (a.role === 'striker' ? -1 : b.role === 'striker' ? 1 : a.slot - b.slot));
}

const goalsOf = (kicks) => kicks.filter(Boolean).length;

/** The winning team once the shoot-out is decided, else null. */
export function shootoutWinner(kicks) {
  const [a, b] = kicks;
  const ga = goalsOf(a);
  const gb = goalsOf(b);
  const n = PENALTY.kicks;
  if (a.length <= n && b.length <= n) {
    if (ga + (n - a.length) < gb) return 1;
    if (gb + (n - b.length) < ga) return 0;
    if (a.length === n && b.length === n && ga !== gb) return ga > gb ? 0 : 1;
    return null;
  }
  if (a.length === b.length && ga !== gb) return ga > gb ? 0 : 1;
  return null;
}

export function startShootout(match) {
  match.shootout = {
    kicks: [[], []],
    turn: match.rng.chance(0.5) ? 0 : 1,
    stage: 'setup',
    t: 0,
    aim: 0,
    power: 0,
    dive: 0,
    diveTo: MID_Y,
    taker: null,
    keeper: null,
    outcome: null,
    winner: null,
    autoAim: 0,
    autoPower: 0.7,
  };
  match.controlled = null;
  placeKick(match);
}

/** Places the ball on the spot, the taker on the run-up, the keeper on the line, the rest away. */
function placeKick(match) {
  const s = match.shootout;
  const shooting = s.turn;
  const list = takers(match, shooting);
  s.taker = list[s.kicks[shooting].length % list.length];
  s.keeper = match.players.find((p) => p.team !== shooting && p.role === 'keeper');
  s.stage = 'setup';
  s.t = 0;
  s.aim = 0;
  s.power = 0;
  s.dive = 0;
  s.diveTo = MID_Y;
  s.outcome = null;
  placeBall(match.ball, SPOT_X, MID_Y);
  match.ball.lastTouch = null;
  // Everyone else waits on the halfway line in two team rows; the other keeper by the box.
  const rowCounts = [0, 0];
  for (const p of match.players) {
    p.vx = 0;
    p.vy = 0;
    p.slideTime = 0;
    p.stunned = 0;
    p.celebrating = 0;
    p.diving = 0;
    if (p === s.taker || p === s.keeper) continue;
    if (p.role === 'keeper') {
      p.x = PITCH.length - PITCH.boxDepth - 2;
      p.y = 8 + p.team * 2;
    } else {
      const idx = rowCounts[p.team];
      rowCounts[p.team] += 1;
      p.x = PITCH.length / 2 + (p.team === 0 ? -1.4 : 1.4);
      p.y = MID_Y - 13.5 + idx * 3.0;
    }
    p.faceX = 1;
    p.faceY = 0;
  }
  s.taker.x = RUNUP.x;
  s.taker.y = RUNUP.y;
  s.taker.faceX = 1;
  s.taker.faceY = 0;
  s.keeper.x = GOAL_X - 0.5;
  s.keeper.y = MID_Y;
  s.keeper.faceX = -1;
  s.keeper.faceY = 0;
  if (match.humanTeam === shooting) match.controlled = s.taker;
  else if (match.humanTeam !== null) match.controlled = s.keeper;
}

/** The person's side of the current kick: 'taker', 'keeper' or null (the computer's kick). */
export function humanRole(match) {
  const s = match.shootout;
  if (!s || match.humanTeam === null) return null;
  return match.humanTeam === s.turn ? 'taker' : 'keeper';
}

function strike(match) {
  const s = match.shootout;
  const ball = match.ball;
  const p = clamp(s.power, 0, 1);
  const ty = MID_Y + s.aim * PENALTY.aimWidth;
  const speed = SHOT.minSpeed + (SHOT.maxSpeed - SHOT.minSpeed) * p;
  const lift = SHOT.minLift + (SHOT.maxLift - SHOT.minLift) * p * p;
  kickBall(ball, GOAL_X - ball.x, ty - ball.y, speed, lift);
  ball.lastTouch = s.taker;
  // The keeper commits as the ball is struck.
  if (humanRole(match) !== 'keeper') {
    const r = match.rng.next();
    s.dive = r < 0.42 ? -1 : r < 0.84 ? 1 : 0;
  }
  s.diveTo = MID_Y + s.dive * PENALTY.diveWidth;
  s.keeper.diving = s.dive === 0 ? 0 : 1;
  s.stage = 'flight';
  s.t = 0;
  match.sounds.push({ kind: 'kick', power: 0.6 + 0.4 * p });
  match.excitement = 1;
}

function settle(match, outcome, hooks) {
  const s = match.shootout;
  s.outcome = outcome;
  s.stage = 'result';
  s.t = 0;
  const scored = outcome === 'goal';
  s.kicks[s.turn].push(scored);
  const name = `${s.taker.name} #${s.taker.number}`;
  hooks.logEvent(match, `Penalty ${TEAMS[s.turn].short}: ${name} ${scored ? 'scores' : outcome === 'saved' ? 'saved' : 'misses'}`);
  if (scored) {
    hooks.say(match, 'GOAL!', PENALTY.resultSeconds, 'goal', name);
    match.goalTeam = s.turn;
    match.scorePop = null;
    match.roar = 1;
    match.sounds.push({ kind: 'roar' });
    shake(match.fx, 6, 0.3);
    splash(match.fx, match.ball.x, match.ball.y, 12, 4);
  } else {
    hooks.say(match, outcome === 'saved' ? 'SAVED!' : 'MISSED!', PENALTY.resultSeconds, 'event', name);
    match.goalTeam = s.turn;
    match.roar = 0.7;
    if (outcome === 'saved') {
      s.keeper.shootoutSaves = (s.keeper.shootoutSaves ?? 0) + 1;
      shake(match.fx, 3, 0.2);
    }
  }
}

/**
 * One step of the shoot-out. input is the person's penalty control ({ aimDir, charging, power,
 * released }) or null; hooks carries the match's say, logEvent and finish.
 */
export function stepShootout(match, input, dt, hooks) {
  const s = match.shootout;
  const ball = match.ball;
  s.t += dt;
  const role = humanRole(match);

  if (s.stage === 'setup') {
    if (s.t > PENALTY.setupSeconds) {
      s.stage = 'aim';
      s.t = 0;
      // The computer's choice: a corner, now and then the middle, and a firm strike. It takes
      // the kick whenever no one is at the keys (the computer's own takers, a screenshot scene).
      s.autoAim = match.rng.chance(0.15) ? match.rng.range(-0.2, 0.2) : (match.rng.chance(0.5) ? -1 : 1) * match.rng.range(0.3, 0.72);
      s.autoPower = match.rng.range(0.5, 0.92);
    }
    return;
  }
  if (s.stage === 'aim') {
    if (!(role === 'taker' && input)) {
      s.aim = s.autoAim;
      s.power = s.autoPower;
    }
    if (role === 'taker' && input) {
      s.aim = clamp(s.aim + input.aimDir * PENALTY.aimSpeed * dt, -1, 1);
      if (input.released) {
        s.power = input.power;
        s.stage = 'run';
        s.t = 0;
      }
    } else if (s.t > 1.1) {
      s.stage = 'run';
      s.t = 0;
    }
    if (role === 'keeper' && input) s.dive = input.aimDir;
    return;
  }
  if (s.stage === 'run') {
    const k = clamp(s.t / PENALTY.runSeconds, 0, 1);
    s.taker.x = RUNUP.x + (SPOT_X - 0.8 - RUNUP.x) * k;
    s.taker.y = RUNUP.y + (MID_Y - RUNUP.y) * k;
    s.taker.stride = (s.taker.stride ?? 0) + dt * 9;
    s.taker.vx = 6;
    if (role === 'keeper' && input) s.dive = input.aimDir;
    if (k >= 1) {
      s.taker.vx = 0;
      strike(match);
    }
    return;
  }
  if (s.stage === 'flight') {
    const keeper = s.keeper;
    const step = 9 * dt;
    keeper.y += clamp(s.diveTo - keeper.y, -step, step);
    const out = stepBall(ball, dt);
    if (out.woodwork) {
      match.sounds.push({ kind: 'post' });
      hooks.say(match, 'OFF THE WOODWORK!', 1, 'event');
    }
    if (out.out) {
      if (out.out === OUT_GOAL) {
        ball.vx *= 0.2;
        ball.vy *= 0.2;
        hooks.holdInNet(ball, 0);
      }
      settle(match, out.out === OUT_GOAL ? 'goal' : 'miss', hooks);
      return;
    }
    // A save: the ball meets the keeper's reach on its way to the line.
    const reach = (keeper.diving ? PENALTY.reach : PENALTY.standingReach) * (1 - 0.45 * s.power);
    if (ball.vx > 0 && ball.x > keeper.x - 0.9 && Math.abs(ball.y - keeper.y) < reach && ball.z < PITCH.crossbar + 0.2) {
      ball.vx = -Math.abs(ball.vx) * 0.3;
      ball.vy = (ball.y < keeper.y ? -1 : 1) * 5;
      ball.vz = 2;
      ball.lastTouch = keeper;
      settle(match, 'saved', hooks);
      return;
    }
    if (s.t > 1.6) settle(match, 'miss', hooks);
    return;
  }
  if (s.stage === 'result') {
    stepBall(ball, dt);
    if (s.outcome === 'goal') hooks.holdInNet(ball, 0);
    if (s.t > PENALTY.resultSeconds) {
      const winner = shootoutWinner(s.kicks);
      if (winner !== null) {
        s.winner = winner;
        s.stage = 'done';
        hooks.finish(match, winner);
        return;
      }
      s.turn = 1 - s.turn;
      placeKick(match);
    }
  }
}
