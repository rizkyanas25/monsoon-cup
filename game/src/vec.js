// Small 2D vector helpers on plain {x, y} objects, so the simulation never allocates classes.

export const len = (x, y) => Math.hypot(x, y);

export function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** The unit vector from a to b, or {x: 0, y: 0} when they meet. */
export function dirTo(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  return d < 1e-6 ? { x: 0, y: 0 } : { x: dx / d, y: dy / d };
}

export function normalize(x, y) {
  const d = Math.hypot(x, y);
  return d < 1e-6 ? { x: 0, y: 0 } : { x: x / d, y: y / d };
}

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export const lerp = (a, b, t) => a + (b - a) * t;

/** Distance from point p to the segment a-b. */
export function distToSegment(p, a, b) {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const t = clamp(((p.x - a.x) * abx + (p.y - a.y) * aby) / (abx * abx + aby * aby || 1), 0, 1);
  return Math.hypot(p.x - (a.x + abx * t), p.y - (a.y + aby * t));
}
