// The screenshot scenes behind ?shot=attack|strike|goal|replay|pens|end|title. Each plays a real match
// forward from a seed with the computer on both sides (the same rules and AI the person plays
// against) until the moment the scene wants, so the same seed always gives the same frame.
import { MATCH, PITCH, STEP } from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_PENALTIES, PHASE_PLAY, PHASE_REPLAY, createMatch, stepMatch } from './match.js';
import { targetGoal } from './players.js';

// A match's own time, plus room for the pauses: goals and their replays, restarts, a shoot-out.
const LIMIT = (MATCH.halfSeconds * 2 + 420) / STEP;

/** Steps the match until test(match) holds, or the limit passes. */
function playUntil(match, test, limit = LIMIT) {
  for (let i = 0; i < limit; i += 1) {
    stepMatch(match, null);
    match.sounds.length = 0;
    if (test(match)) return true;
  }
  return false;
}

/** The Herons on the ball at the edge of the Kites' box, with defenders close. */
const inAttack = (m, minTime) => {
  const owner = m.ball.owner;
  if (m.phase !== PHASE_PLAY || m.time < minTime || !owner || owner.team !== 0 || owner.role === 'keeper') return false;
  const goal = targetGoal(owner.team);
  const fromGoal = Math.abs(owner.x - goal.x);
  const near = m.players.filter((p) => Math.hypot(p.x - owner.x, p.y - owner.y) < 12).length;
  return fromGoal < PITCH.boxDepth + 6 && fromGoal > PITCH.boxDepth - 3 && near >= 4;
};

/** A Herons shot in the air, on its way between the posts. */
const shotInFlight = (m, minTime) => {
  const b = m.ball;
  if (m.phase !== PHASE_PLAY || m.time < minTime || b.owner !== null || !b.lastTouch || b.lastTouch.team !== 0) return false;
  if (b.vx < 10 || b.z < 0.3 || PITCH.length - b.x > 22 || PITCH.length - b.x < 4) return false;
  if (Math.hypot(b.x - b.lastTouch.x, b.y - b.lastTouch.y) < 6) return false;
  const yAtLine = b.y + (b.vy * (PITCH.length - b.x)) / b.vx;
  return Math.abs(yAtLine - PITCH.width / 2) < PITCH.goalWidth / 2 + 0.5;
};

/** Builds the match for a scene, or null for an unknown name. Returns { match, power }. */
export function buildShot(name, seed) {
  if (name === 'title') {
    // The attract match, as the title screen plays it: the computer on both sides.
    const attract = createMatch({ seed, humanTeam: null });
    playUntil(attract, (m) => m.time > 14 && m.ball.owner !== null && m.ball.x > 62);
    return { match: attract, title: true };
  }
  const match = createMatch({ seed, humanTeam: 0, difficulty: 'normal' });
  if (name === 'attack') {
    playUntil(match, (m) => inAttack(m, 30));
    return { match };
  }
  if (name === 'strike') {
    playUntil(match, (m) => shotInFlight(m, 20));
    return { match };
  }
  if (name === 'goal') {
    playUntil(match, (m) => m.phase === PHASE_GOAL && m.score[0] + m.score[1] >= 1 && m.phaseTime > 1.8);
    return { match };
  }
  if (name === 'replay') {
    // The slowed seconds before the first goal, the scorer about to strike.
    playUntil(match, (m) => m.phase === PHASE_REPLAY && m.replay.t > m.replay.goalAt - 0.55);
    return { match };
  }
  if (name === 'pens') {
    // A level match settled from the spot: a Herons taker lining up, the card half filled.
    playUntil(match, (m) => {
      const s = m.shootout;
      return m.phase === PHASE_PENALTIES && s.stage === 'aim' && s.turn === 0 && s.kicks[0].length >= 3 && s.t > 0.5;
    });
    return { match };
  }
  if (name === 'end') {
    playUntil(match, (m) => m.phase === PHASE_FULLTIME && m.phaseTime > 0.5);
    return { match };
  }
  return null;
}
