// The stadium: striped grass, the white markings, both goals with their nets, the stands around
// the pitch and the floodlit rain-season sky. Drawn once into an offscreen canvas and reused.
import { PITCH, VIEW } from './config.js';

/** Metres on the pitch to canvas pixels. */
export const toScreenX = (x) => VIEW.originX + x * VIEW.scale;
export const toScreenY = (y) => VIEW.originY + 52 + y * VIEW.scale;

/** Canvas pixels back to pitch metres (for the mouse). */
export function toPitch(px, py) {
  return { x: (px - VIEW.originX) / VIEW.scale, y: (py - VIEW.originY - 52) / VIEW.scale };
}

function drawGrass(ctx) {
  const x0 = toScreenX(-4);
  const y0 = toScreenY(-3);
  const w = (PITCH.length + 8) * VIEW.scale;
  const h = (PITCH.width + 6) * VIEW.scale;
  const grass = ctx.createLinearGradient(0, y0, 0, y0 + h);
  grass.addColorStop(0, '#2f7d3a');
  grass.addColorStop(1, '#276b31');
  ctx.fillStyle = grass;
  ctx.fillRect(x0, y0, w, h);
  // Mown stripes, ten across the pitch.
  const stripe = PITCH.length / 10;
  for (let i = 0; i < 10; i += 2) {
    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    ctx.fillRect(toScreenX(i * stripe), toScreenY(0), stripe * VIEW.scale, PITCH.width * VIEW.scale);
  }
}

function drawMarkings(ctx) {
  const s = VIEW.scale;
  ctx.strokeStyle = 'rgba(245,250,240,0.9)';
  ctx.lineWidth = 2;
  ctx.strokeRect(toScreenX(0), toScreenY(0), PITCH.length * s, PITCH.width * s);
  ctx.beginPath();
  ctx.moveTo(toScreenX(PITCH.length / 2), toScreenY(0));
  ctx.lineTo(toScreenX(PITCH.length / 2), toScreenY(PITCH.width));
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(toScreenX(PITCH.length / 2), toScreenY(PITCH.width / 2), PITCH.centreRadius * s, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(245,250,240,0.9)';
  ctx.beginPath();
  ctx.arc(toScreenX(PITCH.length / 2), toScreenY(PITCH.width / 2), 3, 0, Math.PI * 2);
  ctx.fill();
  for (const side of [0, 1]) {
    const lineX = side === 0 ? 0 : PITCH.length;
    const dir = side === 0 ? 1 : -1;
    const box = (depth, width) => {
      const x = side === 0 ? lineX : lineX - depth;
      ctx.strokeRect(toScreenX(x), toScreenY((PITCH.width - width) / 2), depth * s, width * s);
    };
    box(PITCH.boxDepth, PITCH.boxWidth);
    box(PITCH.sixDepth, PITCH.sixWidth);
    const spotX = lineX + dir * PITCH.penaltySpot;
    ctx.beginPath();
    ctx.arc(toScreenX(spotX), toScreenY(PITCH.width / 2), 2.5, 0, Math.PI * 2);
    ctx.fill();
    // The arc at the edge of the box.
    ctx.beginPath();
    const start = side === 0 ? -0.93 : Math.PI - 0.93;
    ctx.arc(toScreenX(spotX), toScreenY(PITCH.width / 2), 8 * s, start, start + 1.86);
    ctx.stroke();
    // Corner arcs.
    for (const cy of [0, PITCH.width]) {
      ctx.beginPath();
      const a0 = side === 0 ? (cy === 0 ? 0 : -Math.PI / 2) : cy === 0 ? Math.PI / 2 : Math.PI;
      ctx.arc(toScreenX(lineX), toScreenY(cy), 1 * s, a0, a0 + Math.PI / 2);
      ctx.stroke();
    }
  }
}

/** A goal frame and its net, seen from above: the net fans out behind the line. */
export function drawGoal(ctx, side) {
  const s = VIEW.scale;
  const top = (PITCH.width - PITCH.goalWidth) / 2;
  const lineX = side === 0 ? 0 : PITCH.length;
  const backX = side === 0 ? -PITCH.goalDepth : PITCH.length + PITCH.goalDepth;
  const x0 = toScreenX(Math.min(lineX, backX));
  const y0 = toScreenY(top);
  const w = PITCH.goalDepth * s;
  const h = PITCH.goalWidth * s;
  ctx.fillStyle = 'rgba(230,235,240,0.16)';
  ctx.fillRect(x0, y0, w, h);
  ctx.strokeStyle = 'rgba(235,240,245,0.35)';
  ctx.lineWidth = 1;
  for (let gx = 0; gx <= w; gx += 5) {
    ctx.beginPath();
    ctx.moveTo(x0 + gx, y0);
    ctx.lineTo(x0 + gx, y0 + h);
    ctx.stroke();
  }
  for (let gy = 0; gy <= h; gy += 5) {
    ctx.beginPath();
    ctx.moveTo(x0, y0 + gy);
    ctx.lineTo(x0 + w, y0 + gy);
    ctx.stroke();
  }
  ctx.strokeStyle = '#fbfbf6';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(toScreenX(backX), y0);
  ctx.lineTo(toScreenX(lineX), y0);
  ctx.lineTo(toScreenX(lineX), y0 + h);
  ctx.lineTo(toScreenX(backX), y0 + h);
  ctx.stroke();
}

function drawStands(ctx) {
  // The night sky and the stand roofs behind the crowd.
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#0d1424');
  sky.addColorStop(1, '#141b2c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#1c2438';
  ctx.fillRect(toScreenX(-6), toScreenY(-6.5), (PITCH.length + 12) * VIEW.scale, 3.2 * VIEW.scale);
  ctx.fillRect(toScreenX(-6), toScreenY(PITCH.width + 3.3), (PITCH.length + 12) * VIEW.scale, 3.6 * VIEW.scale);
  // Advertising boards: the club names and the competition, original.
  const boards = ['MONSOON CUP', 'TIDEWATER HERONS', 'EMBER KITES', 'RAIN OR SHINE', 'MONSOON CUP', 'KAMPUNG LEAGUE'];
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const boardW = (PITCH.length * VIEW.scale) / boards.length;
  for (let i = 0; i < boards.length; i += 1) {
    const bx = toScreenX(0) + i * boardW;
    for (const by of [toScreenY(-3.2), toScreenY(PITCH.width + 2.2)]) {
      ctx.fillStyle = i % 2 === 0 ? '#22304d' : '#2a1f3d';
      ctx.fillRect(bx + 2, by, boardW - 4, 12);
      ctx.fillStyle = i % 2 === 0 ? '#7fe3d6' : '#ffb08f';
      ctx.fillText(boards[i], bx + boardW / 2, by + 6.5);
    }
  }
}

/** Pre-renders the static stadium. */
export function buildPitchLayer() {
  const layer = document.createElement('canvas');
  layer.width = VIEW.width;
  layer.height = VIEW.height;
  const ctx = layer.getContext('2d');
  drawStands(ctx);
  drawGrass(ctx);
  drawMarkings(ctx);
  return layer;
}
