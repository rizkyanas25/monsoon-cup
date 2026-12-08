// Hand-painted sign lettering, the display voice of Monsoon Cup. Kampung match banners are
// brush-painted on cloth or plywood, so the big words (MONSOON CUP, GOAL!, FULL-TIME, the score)
// are drawn here as brush strokes on a 4x6 grid instead of set in a system font: each glyph is a
// list of polylines, stroked thick with round ends, outlined, and given a small wobble so no two
// letters sit quite straight. Nothing is loaded over the network.

/** Glyph strokes on a grid 4 wide and 6 tall, y down. w is the advance when it is not 4. */
const GLYPHS = {
  A: [[[0, 6], [0, 2], [2, 0], [4, 2], [4, 6]], [[0, 3.6], [4, 3.6]]],
  B: [[[0, 0], [0, 6], [3, 6], [4, 5], [4, 4], [3, 3], [0, 3]], [[0, 0], [2.8, 0], [3.8, 1], [3.8, 2], [2.8, 3]]],
  C: [[[4, 1], [3, 0], [1, 0], [0, 1], [0, 5], [1, 6], [3, 6], [4, 5]]],
  D: [[[0, 0], [0, 6], [2.5, 6], [4, 4.5], [4, 1.5], [2.5, 0], [0, 0]]],
  E: [[[4, 0], [0, 0], [0, 6], [4, 6]], [[0, 3], [3, 3]]],
  F: [[[4, 0], [0, 0], [0, 6]], [[0, 3], [3, 3]]],
  G: [[[4, 1], [3, 0], [1, 0], [0, 1], [0, 5], [1, 6], [3, 6], [4, 5], [4, 3.5], [2.4, 3.5]]],
  H: [[[0, 0], [0, 6]], [[4, 0], [4, 6]], [[0, 3], [4, 3]]],
  I: { w: 2, s: [[[1, 0], [1, 6]]] },
  J: [[[4, 0], [4, 5], [3, 6], [1, 6], [0, 5]]],
  K: [[[0, 0], [0, 6]], [[4, 0], [0, 3.6]], [[1.4, 2.7], [4, 6]]],
  L: [[[0, 0], [0, 6], [4, 6]]],
  M: { w: 5, s: [[[0, 6], [0, 0], [2.5, 3.2], [5, 0], [5, 6]]] },
  N: [[[0, 6], [0, 0], [4, 6], [4, 0]]],
  O: [[[1, 0], [3, 0], [4, 1], [4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0]]],
  P: [[[0, 6], [0, 0], [3, 0], [4, 1], [4, 2.5], [3, 3.5], [0, 3.5]]],
  Q: [[[1, 0], [3, 0], [4, 1], [4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0]], [[2.6, 4.6], [4.3, 6.4]]],
  R: [[[0, 6], [0, 0], [3, 0], [4, 1], [4, 2.5], [3, 3.5], [0, 3.5]], [[2, 3.5], [4, 6]]],
  S: [[[4, 1], [3, 0], [1, 0], [0, 1], [0, 2], [1, 3], [3, 3], [4, 4], [4, 5], [3, 6], [1, 6], [0, 5]]],
  T: [[[0, 0], [4, 0]], [[2, 0], [2, 6]]],
  U: [[[0, 0], [0, 5], [1, 6], [3, 6], [4, 5], [4, 0]]],
  V: [[[0, 0], [2, 6], [4, 0]]],
  W: { w: 5, s: [[[0, 0], [1.2, 6], [2.5, 2.6], [3.8, 6], [5, 0]]] },
  X: [[[0, 0], [4, 6]], [[4, 0], [0, 6]]],
  Y: [[[0, 0], [2, 3], [4, 0]], [[2, 3], [2, 6]]],
  Z: [[[0, 0], [4, 0], [0, 6], [4, 6]]],
  0: [[[1, 0], [3, 0], [4, 1], [4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0]]],
  1: { w: 3, s: [[[0.4, 1.2], [1.8, 0], [1.8, 6]]] },
  2: [[[0, 1], [1, 0], [3, 0], [4, 1], [4, 2.2], [0, 6], [4, 6]]],
  3: [[[0, 1], [1, 0], [3, 0], [4, 1], [4, 2], [3, 3], [1.5, 3]], [[3, 3], [4, 4], [4, 5], [3, 6], [1, 6], [0, 5]]],
  4: [[[3, 6], [3, 0], [0, 4], [4, 4]]],
  5: [[[4, 0], [0, 0], [0, 3], [3, 3], [4, 4], [4, 5], [3, 6], [0, 6]]],
  6: [[[4, 1], [3, 0], [1, 0], [0, 1], [0, 5], [1, 6], [3, 6], [4, 5], [4, 4], [3, 3], [0, 3]]],
  7: [[[0, 0], [4, 0], [1.5, 6]]],
  8: [[[1, 3], [0, 2], [0, 1], [1, 0], [3, 0], [4, 1], [4, 2], [3, 3], [1, 3], [0, 4], [0, 5], [1, 6], [3, 6], [4, 5], [4, 4], [3, 3]]],
  9: [[[4, 3], [1, 3], [0, 2], [0, 1], [1, 0], [3, 0], [4, 1], [4, 5], [3, 6], [1, 6]]],
  '!': { w: 1.4, s: [[[0.7, 0], [0.7, 3.9]], [[0.7, 5.8], [0.7, 6]]] },
  '-': { w: 3, s: [[[0.2, 3.2], [2.8, 3.2]]] },
  "'": { w: 1.4, s: [[[0.9, 0], [0.5, 1.8]]] },
  '.': { w: 1.4, s: [[[0.7, 5.85], [0.7, 6]]] },
  '·': { w: 2, s: [[[1, 3], [1, 3.15]]] },
  ':': { w: 1.4, s: [[[0.7, 1.6], [0.7, 1.75]], [[0.7, 4.6], [0.7, 4.75]]] },
  '#': [[[1.3, 0.5], [0.8, 5.5]], [[3.2, 0.5], [2.7, 5.5]], [[0, 2], [4, 2]], [[-0.2, 4], [3.8, 4]]],
};

const GAP = 1.5;
const SPACE = 3.2;

function glyph(ch) {
  const g = GLYPHS[ch];
  if (!g) return null;
  return Array.isArray(g) ? { w: 4, s: g } : g;
}

/** A small stable hash, so each letter's wobble is the same every frame. */
function wobble(seed, i) {
  const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return v - Math.floor(v) - 0.5;
}

/** The width in pixels of text painted at this cap height. */
export function measureLettering(text, size) {
  const u = size / 6;
  let w = 0;
  for (const ch of text.toUpperCase()) {
    const g = glyph(ch);
    w += (g ? g.w + GAP : SPACE) * u;
  }
  return Math.max(0, w - GAP * u);
}

/**
 * Paints text with its baseline-to-cap box centred on (x, y) by default.
 * opts: fill, outline (the darker brush round each stroke), shadow (a drop shadow colour),
 * align ('center' | 'left' | 'right'), weight (stroke as a share of a grid unit), slant, seed,
 * wobble (radians of tilt per letter).
 */
export function paintLettering(ctx, text, x, y, size, opts = {}) {
  const {
    fill = '#fff8e6',
    outline = '#141016',
    shadow = 'rgba(0,0,0,0.45)',
    align = 'center',
    weight = 1.15,
    slant = 0.16,
    seed = 3,
    tilt = 0.05,
  } = opts;
  const u = size / 6;
  const width = measureLettering(text, size);
  const left = align === 'center' ? x - width / 2 : align === 'right' ? x - width : x;
  const top = y - size / 2;
  const letters = [];
  let pen = left;
  let i = 0;
  for (const ch of text.toUpperCase()) {
    const g = glyph(ch);
    if (g) letters.push({ g, x: pen, i });
    pen += (g ? g.w + GAP : SPACE) * u;
    i += 1;
  }
  const strokeAll = (lineWidth, style, dx, dy) => {
    ctx.strokeStyle = style;
    ctx.lineWidth = lineWidth;
    for (const { g, x: gx, i: gi } of letters) {
      ctx.save();
      const cx = gx + (g.w * u) / 2;
      ctx.translate(cx + dx, y + dy + wobble(seed, gi) * u * 0.35);
      ctx.rotate(wobble(seed + 7, gi) * tilt * 2);
      ctx.transform(1, 0, -slant, 1, 0, 0);
      ctx.beginPath();
      for (const line of g.s) {
        line.forEach(([px, py], k) => {
          const sx = px * u - (g.w * u) / 2;
          const sy = top - y + py * u;
          if (k === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
      }
      ctx.stroke();
      ctx.restore();
    }
  };
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const core = u * weight;
  if (shadow) strokeAll(core + u * 1.1, shadow, u * 0.35, u * 0.55);
  if (outline) strokeAll(core + u * 0.9, outline, 0, 0);
  strokeAll(core, fill, 0, 0);
  ctx.restore();
  return width;
}
