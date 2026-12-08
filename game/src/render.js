// Draws one frame of the match: the stadium layer, the crowd, the goals, the players with their
// kits and numbers, the ball with its shadow and height, and a light monsoon drizzle.
import { BALL, PITCH, TEAMS, VIEW } from './config.js';
import { buildPitchLayer, drawGoal, toScreenX, toScreenY } from './pitch.js';
import { drawCrowd } from './crowd.js';
import { createRandom } from './random.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const rng = createRandom(11);
  const drops = Array.from({ length: 140 }, () => ({ x: rng.range(0, VIEW.width), y: rng.range(0, VIEW.height), s: rng.range(0.6, 1.4) }));
  return { ctx, layer: buildPitchLayer(), drops };
}

function drawShadow(ctx, x, y, r, alpha = 0.28) {
  ctx.fillStyle = `rgba(0,0,0,${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x + 2, y + 3, r, r * 0.6, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayer(ctx, p, controlled, time) {
  const team = TEAMS[p.team];
  const x = toScreenX(p.x);
  const y = toScreenY(p.y);
  const r = 10;
  drawShadow(ctx, x, y, r);
  // Legs: two short strokes that swing with the stride.
  const swing = Math.sin(p.stride * 2.6) * 4;
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - p.faceY * 4, y + p.faceX * 4);
  ctx.lineTo(x - p.faceY * 4 + p.faceX * (7 + swing), y + p.faceX * 4 + p.faceY * (7 + swing));
  ctx.moveTo(x + p.faceY * 4, y - p.faceX * 4);
  ctx.lineTo(x + p.faceY * 4 + p.faceX * (7 - swing), y - p.faceX * 4 + p.faceY * (7 - swing));
  ctx.stroke();
  // Body in the kit; keepers wear their own colour.
  const lift = p.celebrating > 0 ? Math.abs(Math.sin(time * 10 + p.id)) * 5 : 0;
  ctx.fillStyle = p.role === 'keeper' ? team.keeper : team.kit;
  ctx.beginPath();
  ctx.arc(x, y - lift, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = p.slideTime > 0 ? '#ffffff' : team.trim;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Head toward the facing direction.
  ctx.fillStyle = '#2a1a12';
  ctx.beginPath();
  ctx.arc(x + p.faceX * 5, y - lift + p.faceY * 5, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = p.role === 'keeper' ? '#1a1a1a' : '#ffffff';
  ctx.fillText(String(p.number), x - p.faceX * 2, y - lift - p.faceY * 2 + 0.5);
  if (p.stunned > 0) {
    ctx.fillStyle = '#ffe066';
    ctx.fillText('✶', x + 7, y - 11);
  }
  if (controlled) {
    ctx.strokeStyle = '#fff36b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y + 2, r + 5, (r + 5) * 0.65, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fff36b';
    ctx.beginPath();
    ctx.moveTo(x, y - r - 6);
    ctx.lineTo(x - 5, y - r - 13);
    ctx.lineTo(x + 5, y - r - 13);
    ctx.fill();
    // Stamina under the controlled player.
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x - 12, y + r + 6, 24, 4);
    ctx.fillStyle = p.stamina > 0.3 ? '#8ef07a' : '#ff8a5c';
    ctx.fillRect(x - 12, y + r + 6, 24 * p.stamina, 4);
  }
}

function drawBall(ctx, ball) {
  const x = toScreenX(ball.x);
  const y = toScreenY(ball.y);
  const speed = Math.hypot(ball.vx, ball.vy);
  // A streak behind a fast ball, so it reads at speed.
  if (speed > 12 && ball.trail.length > 2) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ball.trail.forEach((t, i) => {
      const tx = toScreenX(t.x);
      const ty = toScreenY(t.y) - t.z * VIEW.scale * 0.9;
      if (i === 0) ctx.moveTo(tx, ty);
      else ctx.lineTo(tx, ty);
    });
    ctx.stroke();
  }
  const h = ball.z * VIEW.scale * 0.9;
  drawShadow(ctx, x, y, 3.5 + ball.z * 0.15, Math.max(0.12, 0.35 - ball.z * 0.04));
  const r = BALL.radius * VIEW.scale * 1.6 + Math.max(0, ball.z) * 0.5;
  ctx.fillStyle = '#fdfdf8';
  ctx.beginPath();
  ctx.arc(x, y - h, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1b1b1b';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#1b1b1b';
  ctx.beginPath();
  ctx.arc(x + Math.sin(ball.x) * 1.2, y - h + Math.cos(ball.y) * 1.2, r * 0.38, 0, Math.PI * 2);
  ctx.fill();
}

function drawRain(ctx, drops, time) {
  ctx.strokeStyle = 'rgba(190,215,255,0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const d of drops) {
    const y = (d.y + time * 420 * d.s) % VIEW.height;
    const x = (d.x + time * 60 * d.s) % VIEW.width;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 3, y - 11 * d.s);
  }
  ctx.stroke();
}

/** The name of the player on the ball, in a tag in the team's colour above the head. */
function drawOwnerTag(ctx, p) {
  const team = TEAMS[p.team];
  const x = toScreenX(p.x);
  const y = toScreenY(p.y) - 26;
  const text = `${p.name} #${p.number}`;
  ctx.font = 'bold 11px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 12;
  ctx.fillStyle = team.trim;
  ctx.globalAlpha = 0.88;
  ctx.fillRect(x - w / 2, y - 8, w, 16);
  ctx.globalAlpha = 1;
  ctx.fillStyle = team.kit;
  ctx.fillRect(x - w / 2, y + 7, w, 2);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 0.5);
}

/** Darkens the edges a touch, as floodlights fall off. */
function drawVignette(ctx) {
  const g = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.45, VIEW.width / 2, VIEW.height / 2, VIEW.width * 0.72);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.32)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

/** Floodlight glow from the four corners. */
function drawFloodlights(ctx) {
  for (const [fx, fy] of [[toScreenX(-5), toScreenY(-5)], [toScreenX(PITCH.length + 5), toScreenY(-5)], [toScreenX(-5), toScreenY(PITCH.width + 5)], [toScreenX(PITCH.length + 5), toScreenY(PITCH.width + 5)]]) {
    const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, 260);
    g.addColorStop(0, 'rgba(255,250,220,0.10)');
    g.addColorStop(1, 'rgba(255,250,220,0)');
    ctx.fillStyle = g;
    ctx.fillRect(fx - 260, fy - 260, 520, 520);
  }
}

/** Draws the whole scene for this frame. */
export function drawScene(renderer, match, crowd, time) {
  const { ctx, layer } = renderer;
  ctx.drawImage(layer, 0, 0);
  const roarTeam = match.goalTeam ?? 0;
  drawCrowd(ctx, crowd, time, match.excitement, match.roar, roarTeam);
  drawGoal(ctx, 0);
  drawGoal(ctx, 1);
  const order = [...match.players].sort((a, b) => a.y - b.y);
  for (const p of order) drawPlayer(ctx, p, p === match.controlled, time);
  if (match.ball.owner) drawOwnerTag(ctx, match.ball.owner);
  drawBall(ctx, match.ball);
  drawVignette(ctx);
  drawFloodlights(ctx);
  drawRain(ctx, renderer.drops, time);
}
