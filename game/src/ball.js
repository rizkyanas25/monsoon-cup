// The ball: a point with height. It rolls with ground friction, flies with gravity and a little
// drag, bounces, and reports when it crosses a line: a goal between the posts and under the bar,
// a post or crossbar hit, or out for a throw-in, corner or goal kick.
import { BALL, PITCH, PUDDLE_DRAG, inPuddle } from './config.js';
import { WEATHER_MODES, applyWindDrift } from './weather.js';

export const OUT_NONE = 0;
export const OUT_GOAL = 1;
export const OUT_SIDE = 2;
export const OUT_END = 3;

export function createBall() {
  return { x: PITCH.length / 2, y: PITCH.width / 2, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, owner: null, lastTouch: null, trail: [] };
}

export function placeBall(ball, x, y) {
  ball.x = x;
  ball.y = y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.spin = 0;
  ball.owner = null;
  ball.trail.length = 0;
}

/** Sends the ball off from where it is: speed along (dx, dy), lift upward, and curl sideways. */
export function kickBall(ball, dx, dy, speed, lift, curl = 0) {
  const d = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.vz = lift;
  ball.spin = curl;
  ball.owner = null;
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

const POST_RADIUS = 0.12;

/**
 * Advances the ball one step and returns what happened at the lines:
 * { out: OUT_*, side: 0 left goal line / 1 right goal line (OUT_GOAL, OUT_END), woodwork: bool }.
 */
export function stepBall(ball, dt, weather = null) {
  const result = { out: OUT_NONE, side: -1, woodwork: false, bounced: 0, puddle: false };
  // A carried ball does not fly, but a dribble over a line still counts: out, or a goal.
  if (ball.owner !== null) {
    const carried = crossLines(ball, ball.carriedFrom ?? ball.x, result);
    if (carried.out || carried.woodwork) ball.owner = null;
    return carried;
  }

  // Curl and monsoon wind bend the flight sideways while the ball is in the air.
  if (ball.z > 0.05 && ball.spin !== 0) {
    const speed = ballSpeed(ball);
    if (speed > 0.1) {
      ball.vx += (-ball.vy / speed) * ball.spin * dt;
      ball.vy += (ball.vx / speed) * ball.spin * dt;
    }
    ball.spin *= 1 - 0.8 * dt;
  }
  applyWindDrift(ball, weather, dt);

  const prevX = ball.x;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;

  if (ball.z <= 0 && ball.vz <= 0) {
    // Landing: bounce while the fall is hard, then settle and roll.
    ball.z = 0;
    if (ball.vz < -1.4) {
      result.bounced = -ball.vz;
      ball.vz = -ball.vz * BALL.bounce;
      ball.vx *= 0.86;
      ball.vy *= 0.86;
    } else {
      ball.vz = 0;
    }
  }
  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= BALL.gravity * dt;
    const drag = 1 - BALL.airDrag * dt;
    ball.vx *= drag;
    ball.vy *= drag;
  } else {
    const speed = ballSpeed(ball);
    // Standing water grabs a rolling ball.
    result.puddle = inPuddle(ball.x, ball.y);
    const wBoost = weather ? WEATHER_MODES[weather.mode]?.dragBoost ?? 1 : 1;
    const friction = BALL.groundFriction * (result.puddle ? PUDDLE_DRAG * wBoost : 1);
    if (speed > 0) {
      const slowed = Math.max(0, speed - friction * dt);
      ball.vx *= slowed / speed;
      ball.vy *= slowed / speed;
    }
  }

  if (ball.trail.length > 23) ball.trail.shift();
  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  return crossLines(ball, prevX, result);
}

/**
 * The lines, checked after the ball moved from prevX, whether it flew or a player carried it:
 * between the posts and under the bar is a goal, the woodwork rebounds, past a line is out.
 */
export function crossLines(ball, prevX, result = { out: OUT_NONE, side: -1, woodwork: false, bounced: 0, puddle: false }) {
  const top = (PITCH.width - PITCH.goalWidth) / 2;
  const bottom = top + PITCH.goalWidth;
  for (const side of [0, 1]) {
    const lineX = side === 0 ? 0 : PITCH.length;
    const crossed = side === 0 ? prevX >= lineX && ball.x < lineX : prevX <= lineX && ball.x > lineX;
    if (!crossed) continue;
    const nearPost = Math.min(Math.abs(ball.y - top), Math.abs(ball.y - bottom)) < POST_RADIUS + BALL.radius;
    const underBar = ball.z < PITCH.crossbar;
    const nearBar = Math.abs(ball.z - PITCH.crossbar) < BALL.radius + 0.1 && ball.y > top && ball.y < bottom;
    if ((nearPost && underBar) || nearBar) {
      ball.x = lineX + (side === 0 ? 0.3 : -0.3);
      ball.vx = -ball.vx * 0.55;
      if (nearBar) ball.vz = -Math.abs(ball.vz) * 0.4;
      result.woodwork = true;
      return result;
    }
    if (ball.y > top && ball.y < bottom && underBar) return { ...result, out: OUT_GOAL, side };
    return { ...result, out: OUT_END, side };
  }
  if (ball.y < 0 || ball.y > PITCH.width) return { ...result, out: OUT_SIDE, side: -1 };
  return result;
}

/** Where a free ball will stop rolling, ignoring flight: used by the AI to meet it. */
export function restingPoint(ball) {
  const speed = ballSpeed(ball);
  if (speed < 0.05) return { x: ball.x, y: ball.y };
  const travel = (speed * speed) / (2 * BALL.groundFriction);
  return { x: ball.x + (ball.vx / speed) * travel, y: ball.y + (ball.vy / speed) * travel };
}

/** Where the ball will be after t seconds on the ground, as friction slows it. */
export function ballAt(ball, t) {
  const speed = ballSpeed(ball);
  if (speed < 0.05) return { x: ball.x, y: ball.y };
  const stopT = speed / BALL.groundFriction;
  const tt = Math.min(t, stopT);
  const travel = speed * tt - 0.5 * BALL.groundFriction * tt * tt;
  return { x: ball.x + (ball.vx / speed) * travel, y: ball.y + (ball.vy / speed) * travel };
}
