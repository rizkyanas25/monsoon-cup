// The ground: a kampung pitch on a rainy-season night. Wet, uneven grass worn to mud in the
// goalmouths and the centre circle, rain pools that hold the lamplight, chalk lines laid by hand,
// bamboo goals, a bamboo fence, zinc roofs of the houses along the top touchline, palms, a warung
// in the corner, string lights, and a painted cloth banner. Drawn once into an offscreen canvas.
import { PITCH, PUDDLES, VIEW } from './config.js';
import { createRandom } from './random.js';
import { paintLettering } from './lettering.js';

/** Metres on the pitch to canvas pixels. */
export const toScreenX = (x) => VIEW.originX + x * VIEW.scale;
export const toScreenY = (y) => VIEW.originY + 52 + y * VIEW.scale;

/** Canvas pixels back to pitch metres (for the mouse). */
export function toPitch(px, py) {
  return { x: (px - VIEW.originX) / VIEW.scale, y: (py - VIEW.originY - 52) / VIEW.scale };
}

/** The grass runs this far past the lines, in pixels: the edge of the field and the fence. */
export const FIELD = { x0: toScreenX(-4), y0: toScreenY(-3), x1: toScreenX(PITCH.length + 4), y1: toScreenY(PITCH.width + 3) };

/** Where the lamp posts stand and how far their light falls, in pixels. */
export const LAMPS = [
  { x: toScreenX(-5.5), y: toScreenY(-4.2), r: 430 },
  { x: toScreenX(PITCH.length + 5.5), y: toScreenY(-4.2), r: 430 },
  { x: toScreenX(-5.5), y: toScreenY(PITCH.width + 4.2), r: 430 },
  { x: toScreenX(PITCH.length + 5.5), y: toScreenY(PITCH.width + 4.2), r: 430 },
  { x: toScreenX(PITCH.length / 2), y: toScreenY(-4.4), r: 360 },
];

function drawGround(ctx, rng) {
  const soil = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  soil.addColorStop(0, '#16140f');
  soil.addColorStop(1, '#1b1812');
  ctx.fillStyle = soil;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Wet earth: dark blotches and a few puddle glints outside the fence.
  for (let i = 0; i < 260; i += 1) {
    const x = rng.range(0, VIEW.width);
    const y = rng.range(0, VIEW.height);
    ctx.fillStyle = rng.chance(0.5) ? 'rgba(60,48,32,0.35)' : 'rgba(8,8,6,0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y, rng.range(4, 14), rng.range(2, 7), rng.range(0, 3), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGrass(ctx, rng) {
  const { x0, y0, x1, y1 } = FIELD;
  const grass = ctx.createLinearGradient(0, y0, 0, y1);
  grass.addColorStop(0, '#22603a');
  grass.addColorStop(0.5, '#1f5936');
  grass.addColorStop(1, '#1b5131');
  ctx.fillStyle = grass;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  // Uneven mowing: faint, slightly crooked bands, not a stadium's ruler-straight stripes.
  const band = (PITCH.length * VIEW.scale) / 9;
  for (let i = 0; i < 9; i += 2) {
    ctx.fillStyle = 'rgba(190,255,170,0.035)';
    ctx.beginPath();
    const bx = toScreenX(0) + i * band;
    ctx.moveTo(bx + rng.range(-6, 6), y0);
    ctx.lineTo(bx + band + rng.range(-6, 6), y0);
    ctx.lineTo(bx + band + rng.range(-6, 6), y1);
    ctx.lineTo(bx + rng.range(-6, 6), y1);
    ctx.fill();
  }
  // Clumps and bare spots all over.
  for (let i = 0; i < 2600; i += 1) {
    const x = rng.range(x0, x1);
    const y = rng.range(y0, y1);
    const light = rng.chance(0.55);
    ctx.fillStyle = light ? `rgba(120,190,110,${rng.range(0.03, 0.08)})` : `rgba(6,26,14,${rng.range(0.06, 0.14)})`;
    ctx.beginPath();
    ctx.ellipse(x, y, rng.range(1.5, 7), rng.range(1, 4), rng.range(0, 3), 0, Math.PI * 2);
    ctx.fill();
  }
  // Worn to mud where every match is decided: both goalmouths and the centre spot.
  const worn = (mx, my, rx, ry, n) => {
    for (let i = 0; i < n; i += 1) {
      const a = rng.range(0, Math.PI * 2);
      const r = Math.sqrt(rng.next());
      const x = toScreenX(mx + Math.cos(a) * rx * r);
      const y = toScreenY(my + Math.sin(a) * ry * r);
      ctx.fillStyle = rng.chance(0.7) ? `rgba(92,70,44,${0.18 + (1 - r) * 0.3})` : `rgba(40,30,20,${0.2 + (1 - r) * 0.25})`;
      ctx.beginPath();
      ctx.ellipse(x, y, rng.range(3, 9), rng.range(2, 6), rng.range(0, 3), 0, Math.PI * 2);
      ctx.fill();
    }
  };
  worn(3.2, PITCH.width / 2, 7, 5.5, 260);
  worn(PITCH.length - 3.2, PITCH.width / 2, 7, 5.5, 260);
  worn(PITCH.length / 2, PITCH.width / 2, 4.5, 3.5, 140);
  worn(PITCH.penaltySpot, PITCH.width / 2, 1.6, 1.4, 30);
  worn(PITCH.length - PITCH.penaltySpot, PITCH.width / 2, 1.6, 1.4, 30);
}

function drawPuddles(ctx) {
  for (const p of PUDDLES) {
    const x = toScreenX(p.x);
    const y = toScreenY(p.y);
    const rx = p.rx * VIEW.scale;
    const ry = p.ry * VIEW.scale;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(p.tilt);
    // A muddy rim, the water, then the sky and the lamps in it.
    ctx.fillStyle = 'rgba(70,52,32,0.55)';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx + 4, ry + 3, 0, 0, Math.PI * 2);
    ctx.fill();
    const water = ctx.createRadialGradient(-rx * 0.3, -ry * 0.3, 1, 0, 0, rx);
    water.addColorStop(0, 'rgba(96,124,140,0.92)');
    water.addColorStop(0.7, 'rgba(46,70,86,0.92)');
    water.addColorStop(1, 'rgba(30,46,58,0.9)');
    ctx.fillStyle = water;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,196,120,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-rx * 0.45, -ry * 0.25);
    ctx.lineTo(rx * 0.1, -ry * 0.25);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(220,236,255,0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-rx * 0.2, ry * 0.2);
    ctx.lineTo(rx * 0.45, ry * 0.2);
    ctx.stroke();
    ctx.restore();
  }
}

/** A hand-laid chalk line: it wanders a little and the chalk is thicker in places. */
function chalkPath(ctx, rng, points) {
  ctx.beginPath();
  points.forEach(([x, y], i) => {
    const jx = x + rng.range(-0.7, 0.7);
    const jy = y + rng.range(-0.7, 0.7);
    if (i === 0) ctx.moveTo(jx, jy);
    else ctx.lineTo(jx, jy);
  });
  ctx.stroke();
}

function chalkLine(ctx, rng, x0, y0, x1, y1) {
  const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 14));
  const pts = [];
  for (let i = 0; i <= n; i += 1) pts.push([x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n]);
  chalkPath(ctx, rng, pts);
}

function chalkArc(ctx, rng, cx, cy, r, a0, a1) {
  const n = Math.max(6, Math.round((Math.abs(a1 - a0) * r) / 12));
  const pts = [];
  for (let i = 0; i <= n; i += 1) {
    const a = a0 + ((a1 - a0) * i) / n;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  chalkPath(ctx, rng, pts);
}

function chalkRect(ctx, rng, x, y, w, h) {
  chalkLine(ctx, rng, x, y, x + w, y);
  chalkLine(ctx, rng, x + w, y, x + w, y + h);
  chalkLine(ctx, rng, x + w, y + h, x, y + h);
  chalkLine(ctx, rng, x, y + h, x, y);
}

function drawMarkings(ctx, rng) {
  const s = VIEW.scale;
  ctx.strokeStyle = 'rgba(238,236,214,0.78)';
  ctx.fillStyle = 'rgba(238,236,214,0.85)';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  chalkRect(ctx, rng, toScreenX(0), toScreenY(0), PITCH.length * s, PITCH.width * s);
  chalkLine(ctx, rng, toScreenX(PITCH.length / 2), toScreenY(0), toScreenX(PITCH.length / 2), toScreenY(PITCH.width));
  chalkArc(ctx, rng, toScreenX(PITCH.length / 2), toScreenY(PITCH.width / 2), PITCH.centreRadius * s, 0, Math.PI * 2);
  ctx.beginPath();
  ctx.arc(toScreenX(PITCH.length / 2), toScreenY(PITCH.width / 2), 3, 0, Math.PI * 2);
  ctx.fill();
  for (const side of [0, 1]) {
    const lineX = side === 0 ? 0 : PITCH.length;
    const dir = side === 0 ? 1 : -1;
    const box = (depth, width) => {
      const x = side === 0 ? lineX : lineX - depth;
      chalkRect(ctx, rng, toScreenX(x), toScreenY((PITCH.width - width) / 2), depth * s, width * s);
    };
    box(PITCH.boxDepth, PITCH.boxWidth);
    box(PITCH.sixDepth, PITCH.sixWidth);
    const spotX = lineX + dir * PITCH.penaltySpot;
    ctx.beginPath();
    ctx.arc(toScreenX(spotX), toScreenY(PITCH.width / 2), 2.5, 0, Math.PI * 2);
    ctx.fill();
    const start = side === 0 ? -0.93 : Math.PI - 0.93;
    chalkArc(ctx, rng, toScreenX(spotX), toScreenY(PITCH.width / 2), 8 * s, start, start + 1.86);
    for (const cy of [0, PITCH.width]) {
      const a0 = side === 0 ? (cy === 0 ? 0 : -Math.PI / 2) : cy === 0 ? Math.PI / 2 : Math.PI;
      chalkArc(ctx, rng, toScreenX(lineX), toScreenY(cy), 1 * s, a0, a0 + Math.PI / 2);
    }
  }
}

/** Two bamboo canes laid end to end: pale with dark rings at the nodes. */
function bamboo(ctx, x0, y0, x1, y1, width) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#6f5a2c';
  ctx.lineWidth = width + 2;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  ctx.strokeStyle = '#d9c27c';
  ctx.lineWidth = width;
  ctx.stroke();
  const len = Math.hypot(x1 - x0, y1 - y0);
  const nodes = Math.floor(len / 16);
  ctx.strokeStyle = '#7c6530';
  ctx.lineWidth = 1.4;
  const nx = -(y1 - y0) / len;
  const ny = (x1 - x0) / len;
  for (let i = 1; i <= nodes; i += 1) {
    const px = x0 + ((x1 - x0) * i) / (nodes + 1);
    const py = y0 + ((y1 - y0) * i) / (nodes + 1);
    ctx.beginPath();
    ctx.moveTo(px - (nx * width) / 2, py - (ny * width) / 2);
    ctx.lineTo(px + (nx * width) / 2, py + (ny * width) / 2);
    ctx.stroke();
  }
}

/**
 * A bamboo goal and its net, seen from above. bulge, when given ({ x, y, t } in pixels and
 * seconds since the ball went in), pushes the net out round the ball and lets it wobble.
 */
export function drawGoal(ctx, side, bulge = null) {
  const s = VIEW.scale;
  const top = (PITCH.width - PITCH.goalWidth) / 2;
  const lineX = side === 0 ? 0 : PITCH.length;
  const backX = side === 0 ? -PITCH.goalDepth : PITCH.length + PITCH.goalDepth;
  const out = side === 0 ? -1 : 1;
  const xl = toScreenX(lineX);
  const xb = toScreenX(backX);
  const y0 = toScreenY(top);
  const h = PITCH.goalWidth * s;
  const w = Math.abs(xb - xl);
  const amp = bulge ? 9 * (0.55 + 0.45 * Math.exp(-bulge.t / 0.22) * Math.cos(bulge.t * 28)) : 0;
  // How far a point of the net is pushed out: most at the back, round the ball.
  const push = (x, y) => {
    if (!bulge) return 0;
    const g = Math.exp(-((y - bulge.y) ** 2 + (x - bulge.x) ** 2) / (2 * 16 * 16));
    return out * amp * g * (Math.abs(x - xl) / w);
  };
  const netPoint = (gx, gy) => {
    const x = xl + out * gx;
    const y = y0 + gy;
    return [x + push(x, y), y];
  };
  // The net's shadow and fill follow the bulge.
  ctx.fillStyle = 'rgba(220,228,236,0.13)';
  ctx.beginPath();
  for (let gy = 0; gy <= h; gy += 4) {
    const [x, y] = netPoint(w, gy);
    if (gy === 0) ctx.moveTo(xl, y0);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(xl, y0 + h);
  ctx.fill();
  ctx.lineWidth = 1;
  for (let gx = 0; gx <= w; gx += 5) {
    ctx.beginPath();
    for (let gy = 0; gy <= h; gy += 4) {
      const [x, y] = netPoint(gx, gy);
      if (gy === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    const near = bulge ? Math.min(1, Math.abs(push(xl + out * gx, bulge.y)) / 4) : 0;
    ctx.strokeStyle = `rgba(232,238,244,${0.32 + near * 0.3})`;
    ctx.stroke();
  }
  for (let gy = 0; gy <= h; gy += 5) {
    ctx.beginPath();
    for (let gx = 0; gx <= w; gx += 2) {
      const [x, y] = netPoint(gx, gy);
      if (gx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = 'rgba(232,238,244,0.3)';
    ctx.stroke();
  }
  // The frame: bamboo posts and bar seen from above, lashed at the corners.
  bamboo(ctx, xl, y0, xb, y0, 4);
  bamboo(ctx, xl, y0 + h, xb, y0 + h, 4);
  bamboo(ctx, xl, y0 - 2, xl, y0 + h + 2, 6);
  ctx.fillStyle = '#3d2f18';
  for (const y of [y0, y0 + h]) {
    ctx.beginPath();
    ctx.arc(xl, y, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Zinc roofs of the houses beyond the fence: corrugated, rusting at the edges, wet. */
function roof(ctx, rng, x, y, w, h, color) {
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(rng.range(-0.04, 0.04));
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(-w / 2 + 4, -h / 2 + 5, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  // Corrugation, then the ridge, then rust.
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  for (let i = -w / 2 + 3; i < w / 2; i += 4) {
    ctx.beginPath();
    ctx.moveTo(i, -h / 2);
    ctx.lineTo(i, h / 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-w / 2, 0);
  ctx.lineTo(w / 2, 0);
  ctx.stroke();
  for (let i = 0; i < 6; i += 1) {
    ctx.fillStyle = `rgba(150,74,34,${rng.range(0.15, 0.4)})`;
    ctx.beginPath();
    ctx.ellipse(rng.range(-w / 2, w / 2), rng.range(-h / 2, h / 2), rng.range(4, 12), rng.range(2, 6), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(200,220,240,0.12)';
  ctx.fillRect(-w / 2, -h / 2, w, 3);
  ctx.restore();
}

/** A coconut palm from above: fronds radiating from the crown. */
export function palm(ctx, rng, x, y, r) {
  const fronds = 9;
  const base = rng.range(0, Math.PI);
  for (let i = 0; i < fronds; i += 1) {
    const a = base + (i / fronds) * Math.PI * 2 + rng.range(-0.15, 0.15);
    const len = r * rng.range(0.8, 1.1);
    const ex = x + Math.cos(a) * len;
    const ey = y + Math.sin(a) * len;
    const cx = x + Math.cos(a + 0.25) * len * 0.55;
    const cy = y + Math.sin(a + 0.25) * len * 0.55;
    ctx.strokeStyle = i % 2 ? '#1d3b22' : '#24492a';
    ctx.lineWidth = r * 0.22;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(cx, cy, ex, ey);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(140,190,120,0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.fillStyle = '#3b2c18';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.14, 0, Math.PI * 2);
  ctx.fill();
}

function drawVillage(ctx, rng) {
  // Houses along the top, behind the scoreboard and the string lights.
  const colors = ['#59636b', '#6c4636', '#4c5a51', '#68655d', '#5a5f6e', '#7a5238'];
  let x = -10;
  let i = 0;
  while (x < VIEW.width + 10) {
    const w = rng.range(70, 120);
    roof(ctx, rng, x, rng.range(-18, -6), w, rng.range(52, 66), colors[i % colors.length]);
    x += w + rng.range(18, 40);
    i += 1;
  }
  // Palms in the gaps and the corners.
  for (const [px, py, r] of [[40, 30, 34], [218, 36, 26], [700, 24, 22], [1060, 34, 28], [1250, 40, 34], [26, 700, 30], [1258, 704, 30]]) palm(ctx, rng, px, py, r);
  // The warung in the bottom-right corner: a blue tarp on poles, a cart beside it.
  ctx.save();
  ctx.translate(1212, 700);
  ctx.rotate(-0.08);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(-36, -16, 78, 40);
  ctx.fillStyle = '#2e66a8';
  ctx.fillRect(-40, -20, 78, 40);
  ctx.fillStyle = '#3d7cc4';
  for (let s = -40; s < 38; s += 13) ctx.fillRect(s, -20, 6, 40);
  ctx.restore();
}

function drawFence(ctx) {
  const { x0, y0, x1, y1 } = FIELD;
  const m = 6;
  for (const [ax, ay, bx, by] of [[x0 - m, y0 - m, x1 + m, y0 - m], [x0 - m, y1 + m, x1 + m, y1 + m], [x0 - m, y0 - m, x0 - m, y1 + m], [x1 + m, y0 - m, x1 + m, y1 + m]]) {
    bamboo(ctx, ax, ay, bx, by, 3);
  }
}

/** The cloth banner on the bottom fence, brush-painted for the final. */
function drawBanner(ctx) {
  const cx = VIEW.width / 2;
  const y = FIELD.y1 + 17;
  const w = 470;
  ctx.save();
  ctx.translate(cx, y);
  ctx.rotate(-0.006);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fillRect(-w / 2 + 3, -11, w, 25);
  ctx.fillStyle = '#efe3c4';
  ctx.beginPath();
  ctx.moveTo(-w / 2, -12);
  ctx.quadraticCurveTo(0, -9, w / 2, -12);
  ctx.lineTo(w / 2, 12);
  ctx.quadraticCurveTo(0, 15, -w / 2, 12);
  ctx.fill();
  ctx.fillStyle = 'rgba(120,90,50,0.18)';
  for (let i = 0; i < 9; i += 1) ctx.fillRect(-w / 2 + i * 52 + 20, -12, 2, 26);
  ctx.restore();
  paintLettering(ctx, 'PIALA MONSOON · LIGA KAMPUNG', cx, y + 1, 12, { fill: '#b8321b', outline: null, shadow: null, weight: 0.95, slant: 0.08, seed: 9, tilt: 0.03 });
}

/** Light pools on the wet grass under each lamp, and the lamps and string lights themselves. */
function drawLights(ctx) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const l of LAMPS) {
    const g = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r);
    g.addColorStop(0, 'rgba(255,186,96,0.20)');
    g.addColorStop(0.45, 'rgba(255,170,80,0.07)');
    g.addColorStop(1, 'rgba(255,170,80,0)');
    ctx.fillStyle = g;
    ctx.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
  }
  ctx.restore();
  for (const l of LAMPS) {
    ctx.fillStyle = '#2a2a28';
    ctx.beginPath();
    ctx.arc(l.x, l.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe2a8';
    ctx.beginPath();
    ctx.arc(l.x, l.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // String lights sagging between poles over the top fence.
  const y = FIELD.y0 - 6;
  const posts = [FIELD.x0 - 6, 360, 640, 920, FIELD.x1 + 6];
  for (let p = 0; p < posts.length - 1; p += 1) {
    const a = posts[p];
    const b = posts[p + 1];
    ctx.strokeStyle = 'rgba(20,20,20,0.8)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let t = 0; t <= 1.0001; t += 0.05) {
      const x = a + (b - a) * t;
      const sag = Math.sin(t * Math.PI) * 9;
      if (t === 0) ctx.moveTo(x, y + sag);
      else ctx.lineTo(x, y + sag);
    }
    ctx.stroke();
    for (let t = 0.06; t < 1; t += 0.11) {
      const x = a + (b - a) * t;
      const sag = Math.sin(t * Math.PI) * 9;
      const warm = ['#ffcf7a', '#ff9e6a', '#fff1b8', '#9fe8ff'][Math.floor(t * 40) % 4];
      const g = ctx.createRadialGradient(x, y + sag + 2, 0, x, y + sag + 2, 12);
      g.addColorStop(0, warm);
      g.addColorStop(0.2, warm);
      g.addColorStop(1, 'rgba(255,200,120,0)');
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = g;
      ctx.fillRect(x - 12, y + sag - 10, 24, 24);
      ctx.globalAlpha = 1;
      ctx.fillStyle = warm;
      ctx.beginPath();
      ctx.arc(x, y + sag + 2, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Pre-renders the static ground at the given pixel density. */
export function buildPitchLayer(dpr = 1) {
  const layer = document.createElement('canvas');
  layer.width = Math.round(VIEW.width * dpr);
  layer.height = Math.round(VIEW.height * dpr);
  const ctx = layer.getContext('2d');
  ctx.scale(dpr, dpr);
  const rng = createRandom(1957);
  drawGround(ctx, rng);
  drawVillage(ctx, rng);
  drawGrass(ctx, rng);
  drawPuddles(ctx);
  drawMarkings(ctx, rng);
  drawFence(ctx);
  drawBanner(ctx);
  drawLights(ctx);
  return layer;
}
