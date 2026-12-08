// Wet-pitch effects: spray thrown up by kicks, bounces and boots in the puddles, splash rings
// where the ball lands, skid marks from sliding tackles, and the camera shake after a goal or a
// shot off the woodwork. The state lives on the match and steps with it, from its own seeded
// generator, so the match itself plays the same with or without the effects and a screenshot
// scene always shows the same spray.
import { createRandom } from './random.js';

const MAX_PARTS = 220;
const MAX_MARKS = 24;

export function createFx(seed) {
  return { rng: createRandom((seed ^ 0x5f3759) >>> 0), parts: [], rings: [], marks: [], shake: { mag: 0, t: 0, dur: 1 } };
}

/** Droplets from (x, y) along (dx, dy) within a cone; speeds in metres per second. */
export function spray(fx, x, y, dx, dy, count, speedMin, speedMax, cone = 0.6, lift = [1.5, 3.5]) {
  const base = Math.atan2(dy, dx);
  for (let i = 0; i < count; i += 1) {
    if (fx.parts.length >= MAX_PARTS) fx.parts.shift();
    const a = base + fx.rng.range(-cone, cone);
    const v = fx.rng.range(speedMin, speedMax);
    const life = fx.rng.range(0.35, 0.65);
    fx.parts.push({ x, y, z: 0.1, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: fx.rng.range(lift[0], lift[1]), life, total: life });
  }
}

/** Droplets in every direction, for a bounce or a boot landing in water. */
export function splash(fx, x, y, count, speed) {
  spray(fx, x, y, 1, 0, count, speed * 0.4, speed, Math.PI, [1, 2.6]);
  fx.rings.push({ x, y, r: 1.4, t: 0, life: 0.38 });
}

export function skid(fx, x0, y0, x1, y1) {
  if (fx.marks.length >= MAX_MARKS) fx.marks.shift();
  fx.marks.push({ x0, y0, x1, y1, t: 0, life: 2.5 });
}

/** Shakes the world (never the scoreboard): magnitude in pixels, duration in seconds. */
export function shake(fx, mag, dur) {
  if (mag >= fx.shake.mag * (fx.shake.t / fx.shake.dur)) fx.shake = { mag, t: dur, dur };
}

export function stepFx(fx, dt) {
  for (const p of fx.parts) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    p.vz -= 9.81 * dt;
    p.vx *= 1 - 2 * dt;
    p.vy *= 1 - 2 * dt;
    p.life -= dt;
  }
  fx.parts = fx.parts.filter((p) => p.life > 0 && p.z > -0.05);
  for (const r of fx.rings) r.t += dt;
  fx.rings = fx.rings.filter((r) => r.t < r.life);
  for (const m of fx.marks) m.t += dt;
  fx.marks = fx.marks.filter((m) => m.t < m.life);
  fx.shake.t = Math.max(0, fx.shake.t - dt);
}

/** The world offset in pixels for this frame's shake. */
export function shakeOffset(fx, time) {
  const k = fx.shake.t / fx.shake.dur;
  if (k <= 0) return { x: 0, y: 0 };
  const m = fx.shake.mag * k * k;
  return { x: Math.sin(time * 91) * m, y: Math.cos(time * 73) * m };
}
