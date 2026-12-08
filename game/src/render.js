// Draws one frame of the match. The world (ground, crowd, goals, players, spray, ball) is drawn
// through a camera that holds the whole pitch in open play and pushes in on the scoring end after
// a goal; the rain and the night grade are drawn over it in screen space. Players are little
// people seen from above (shoulders, arms, head, legs that stride), not tokens, so a still frame
// shows who is running, sliding or celebrating.
import { BALL, MATCH, PENALTY, PITCH, REPLAY, TEAMS, VIEW } from './config.js';
import { FIELD, buildPitchLayer, drawGoal, toScreenX, toScreenY } from './pitch.js';
import { drawCrowd } from './crowd.js';
import { shakeOffset } from './fx.js';
import { PHASE_GOAL, PHASE_PENALTIES, PHASE_REPLAY } from './match.js';
import { createRandom } from './random.js';
import { clamp } from './vec.js';

const easeOut = (t) => 1 - (1 - t) ** 5;
const easeInOut = (t) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2);
const reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function createRenderer(canvas, dpr = 1) {
  const ctx = canvas.getContext('2d');
  const rng = createRandom(11);
  const drops = Array.from({ length: 420 }, () => ({
    x: rng.range(0, VIEW.width),
    y: rng.range(0, VIEW.height),
    s: rng.range(0.6, 1.5),
    near: rng.chance(0.25),
  }));
  return { ctx, dpr, layer: buildPitchLayer(dpr), drops };
}

/** Holds a camera's focus inside the picture at zoom z. */
function frameCam(z, x, y) {
  const W = VIEW.width;
  const H = VIEW.height;
  return { z, fx: clamp(x, W / (2 * z), W - W / (2 * z)), fy: clamp(y, H / (2 * z), H - H / (2 * z)) };
}

/**
 * Where the camera looks and how close: the whole pitch in open play, the scoring end after a
 * goal, the ball (smoothed) through a replay, and the Kites' box for the shoot-out.
 */
export function cameraFor(match) {
  const W = VIEW.width;
  const H = VIEW.height;
  if (match.phase === PHASE_REPLAY && match.replayCam) {
    return frameCam(reducedMotion ? 1 : REPLAY.zoom, toScreenX(match.replayCam.x), toScreenY(match.replayCam.y));
  }
  if (match.phase === PHASE_PENALTIES) return frameCam(1.75, toScreenX(PITCH.length - 7), toScreenY(PITCH.width / 2));
  if (match.phase !== PHASE_GOAL || reducedMotion) return { z: 1, fx: W / 2, fy: H / 2 };
  const t = match.phaseTime;
  const kIn = easeInOut(clamp((t - 0.12) / 0.65, 0, 1));
  const kOut = easeInOut(clamp((t - (MATCH.goalPauseSeconds - 0.55)) / 0.5, 0, 1));
  const k = kIn * (1 - kOut);
  const z = 1 + 0.6 * k;
  const goalX = match.goalTeam === 0 ? PITCH.length : 0;
  const lead = match.celebrant;
  const px = lead ? (goalX + lead.x) / 2 : goalX;
  const py = lead ? (PITCH.width / 2 + lead.y * 2) / 3 : PITCH.width / 2;
  let fx = W / 2 + (toScreenX(px) - W / 2) * k;
  let fy = H / 2 + (toScreenY(py) - H / 2) * k;
  fx = clamp(fx, W / (2 * z), W - W / (2 * z));
  fy = clamp(fy, H / (2 * z), H - H / (2 * z));
  return { z, fx, fy };
}

function drawShadow(ctx, x, y, rx, ry, alpha = 0.3) {
  ctx.fillStyle = `rgba(0,0,0,${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x + 2, y + 3, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** A player from above, facing along (faceX, faceY). Local x is forward, local y is to the right. */
function drawPlayer(ctx, p, controlled, time, charge) {
  const team = TEAMS[p.team];
  const keeper = p.role === 'keeper';
  const x = toScreenX(p.x);
  const y = toScreenY(p.y);
  const speed = Math.hypot(p.vx, p.vy);
  const sliding = p.slideTime > 0;
  const celebrating = p.celebrating > 0;
  drawShadow(ctx, x, y, 12, 8);

  if (controlled) {
    // A ring on the grass, its arc the player's stamina, and a marker over the head.
    ctx.strokeStyle = 'rgba(255,209,102,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, y + 2, 17, 11, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = p.stamina > 0.3 ? '#ffd166' : '#ff7a59';
    ctx.beginPath();
    ctx.ellipse(x, y + 2, 17, 11, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.stamina);
    ctx.stroke();
    if (charge > 0) {
      ctx.strokeStyle = charge < 0.65 ? '#7ef0b0' : charge < 0.95 ? '#ffe066' : '#ff6a4d';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y, 23, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * charge);
      ctx.stroke();
    }
  }

  const a = Math.atan2(p.faceY, p.faceX);
  const swing = sliding ? 0 : Math.sin(p.stride * 2.6) * Math.min(1, speed / 3) * 5;
  const windUp = controlled ? -charge * 2 : 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.scale(1.12, 1.12);
  ctx.translate(windUp, 0);
  ctx.lineCap = 'round';
  // Legs: shorts colour at the hip, a boot at the end.
  const legs = sliding ? [[11, -3], [9, 3]] : [[swing + 1, -3.2], [-swing + 1, 3.2]];
  for (const [fx, fy] of legs) {
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(0, fy);
    ctx.lineTo(fx, fy);
    ctx.stroke();
    ctx.fillStyle = '#121212';
    ctx.beginPath();
    ctx.arc(fx, fy, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Arms: swinging against the legs, wide for the scorer, waving for teammates.
  const hand = keeper ? '#f4f4ee' : '#c68d5f';
  let arms;
  if ((celebrating && p === p.celebrant) || p.diving) arms = [[0, -17], [0, 17]];
  else if (celebrating) {
    const wave = Math.sin(time * 12 + p.id) * 2.5;
    arms = [[4 + wave, -12], [4 - wave, 12]];
  } else if (sliding) arms = [[-4, -11], [-4, 11]];
  else arms = [[-swing * 0.8, -10.5], [swing * 0.8, 10.5]];
  for (const [hx, hy] of arms) {
    ctx.strokeStyle = keeper ? team.keeper : team.kit;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(0, Math.sign(hy) * 7.5);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    ctx.fillStyle = hand;
    ctx.beginPath();
    ctx.arc(hx, hy, keeper ? 2.6 : 2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Shirt across the shoulders.
  ctx.fillStyle = keeper ? team.keeper : team.kit;
  ctx.beginPath();
  ctx.ellipse(0, 0, 5.6, 9.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = sliding ? '#ffffff' : team.trim;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  if (keeper) {
    // Keepers wear the club's colour darkened, with a band of the outfield kit across it.
    ctx.fillStyle = team.kit;
    ctx.fillRect(-1.2, -9, 2.4, 18);
  }
  // Head and hair, the hair at the back.
  ctx.fillStyle = '#b8835a';
  ctx.beginPath();
  ctx.arc(1.6, 0, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1b120c';
  ctx.beginPath();
  ctx.arc(0.4, 0, 3.7, Math.PI * 0.55, Math.PI * 1.45);
  ctx.fill();
  ctx.restore();

  // The shirt number, upright, on the back.
  ctx.font = 'bold 8px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillText(String(p.number), x - p.faceX * 4.8, y - p.faceY * 4.8 + 0.5);
  if (p.stunned > 0) {
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y - 3, 13, time * 8, time * 8 + 1.2);
    ctx.stroke();
  }
  if (controlled) {
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(x, y - 18);
    ctx.lineTo(x - 5, y - 25);
    ctx.lineTo(x + 5, y - 25);
    ctx.fill();
  }
}

function drawBall(ctx, ball) {
  const x = toScreenX(ball.x);
  const y = toScreenY(ball.y);
  const speed = Math.hypot(ball.vx, ball.vy);
  const n = ball.trail.length;
  // A tapered streak behind a fast ball, fading in with pace rather than popping on.
  const show = clamp((speed - 10) / 8, 0, 1);
  if (show > 0 && n > 2) {
    ctx.lineCap = 'round';
    const air = ball.z > 0.3;
    for (let i = 1; i < n; i += 1) {
      const t0 = ball.trail[i - 1];
      const t1 = ball.trail[i];
      const k = i / n;
      if (air) {
        // The ground track of a lofted ball, so its height reads in a still frame.
        ctx.strokeStyle = `rgba(0,0,0,${0.16 * k * show})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(toScreenX(t0.x), toScreenY(t0.y));
        ctx.lineTo(toScreenX(t1.x), toScreenY(t1.y));
        ctx.stroke();
      }
      ctx.strokeStyle = `rgba(253,253,240,${(0.04 + 0.5 * k) * show})`;
      ctx.lineWidth = 1 + k * 6;
      ctx.beginPath();
      ctx.moveTo(toScreenX(t0.x), toScreenY(t0.y) - t0.z * VIEW.scale * 0.9);
      ctx.lineTo(toScreenX(t1.x), toScreenY(t1.y) - t1.z * VIEW.scale * 0.9);
      ctx.stroke();
    }
  }
  const h = ball.z * VIEW.scale * 0.9;
  drawShadow(ctx, x - 1, y - 2, 3.8 + ball.z * 0.2, 2.6 + ball.z * 0.12, Math.max(0.12, 0.4 - ball.z * 0.04));
  const r = BALL.radius * VIEW.scale * 1.7 + Math.max(0, ball.z) * 0.5;
  ctx.fillStyle = '#fbfaf0';
  ctx.beginPath();
  ctx.arc(x, y - h, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1b1b1b';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#1b1b1b';
  ctx.beginPath();
  ctx.arc(x + Math.sin(ball.x) * 1.3, y - h + Math.cos(ball.y) * 1.3, r * 0.38, 0, Math.PI * 2);
  ctx.fill();
}

/** Spray, splash rings and skid marks from fx.js, on the ground in world space. */
function drawGroundFx(ctx, fx) {
  for (const m of fx.marks) {
    const k = 1 - m.t / m.life;
    ctx.strokeStyle = `rgba(52,38,22,${0.45 * k})`;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(toScreenX(m.x0), toScreenY(m.y0));
    ctx.lineTo(toScreenX(m.x1), toScreenY(m.y1));
    ctx.stroke();
  }
  for (const r of fx.rings) {
    const k = r.t / r.life;
    const rad = 2 + easeOut(k) * r.r * VIEW.scale;
    ctx.strokeStyle = `rgba(210,232,255,${0.55 * (1 - k)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(toScreenX(r.x), toScreenY(r.y), rad, rad * 0.7, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawSpray(ctx, fx) {
  for (const p of fx.parts) {
    const a = Math.min(1, (p.life / p.total) * 1.4);
    ctx.fillStyle = `rgba(214,234,255,${0.8 * a})`;
    ctx.fillRect(toScreenX(p.x) - 1, toScreenY(p.y) - p.z * VIEW.scale * 0.9 - 1, 2.2, 2.2);
  }
}

/** Raindrops landing on the field: small rings, more of them in the puddles. Pure in time. */
function drawRainRings(ctx, time) {
  ctx.lineWidth = 1;
  for (let i = 0; i < 46; i += 1) {
    const cycle = time / 0.42 + i * 0.37;
    const n = Math.floor(cycle);
    const age = cycle - n;
    const h1 = Math.sin(n * 12.99 + i * 78.2) * 43758.5;
    const h2 = Math.sin(n * 39.35 + i * 11.1) * 24634.6;
    const x = FIELD.x0 + (h1 - Math.floor(h1)) * (FIELD.x1 - FIELD.x0);
    const y = FIELD.y0 + (h2 - Math.floor(h2)) * (FIELD.y1 - FIELD.y0);
    ctx.strokeStyle = `rgba(200,225,255,${0.32 * (1 - age)})`;
    ctx.beginPath();
    ctx.ellipse(x, y, 1 + age * 4, (1 + age * 4) * 0.7, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawRain(ctx, drops, time, density = 1) {
  const count = Math.round(drops.length * clamp(density, 0, 1));
  for (const near of [false, true]) {
    ctx.strokeStyle = near ? 'rgba(205,225,255,0.38)' : 'rgba(190,212,255,0.22)';
    ctx.lineWidth = near ? 1.5 : 1;
    ctx.beginPath();
    for (let i = 0; i < count; i += 1) {
      const d = drops[i];
      if (d.near !== near) continue;
      const fall = near ? 900 : 560;
      const len = (near ? 22 : 12) * d.s;
      const y = (d.y + time * fall * d.s) % (VIEW.height + 30);
      const x = (d.x + time * fall * 0.18 * d.s) % VIEW.width;
      ctx.moveTo(x, y);
      ctx.lineTo(x - len * 0.2, y - len);
    }
    ctx.stroke();
  }
}

/** The name of the player on the ball, in a tag in the team's colour above the head. */
export function drawOwnerTag(ctx, p, x = toScreenX(p.x), y = toScreenY(p.y) - 32) {
  const team = TEAMS[p.team];
  const text = `${p.name} #${p.number}`;
  ctx.font = 'bold 11px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 12;
  ctx.fillStyle = team.trim;
  ctx.globalAlpha = 0.9;
  ctx.fillRect(x - w / 2, y - 8, w, 16);
  ctx.globalAlpha = 1;
  ctx.fillStyle = team.kit;
  ctx.fillRect(x - w / 2, y + 7, w, 2);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 0.5);
}

/** The taker's aim on the goal line: a chalk crosshair that slides between (and past) the posts. */
function drawPenaltyAim(ctx, s, time) {
  const x = toScreenX(PITCH.length);
  const y = toScreenY(PITCH.width / 2 + s.aim * PENALTY.aimWidth);
  const wide = Math.abs(s.aim * PENALTY.aimWidth) > PITCH.goalWidth / 2 - BALL.radius;
  const pulse = 1 + 0.12 * Math.sin(time * 8);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(pulse, pulse);
  ctx.strokeStyle = wide ? '#ff7a59' : '#ffd166';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.moveTo(-11, 0);
  ctx.lineTo(-4, 0);
  ctx.moveTo(4, 0);
  ctx.lineTo(11, 0);
  ctx.moveTo(0, -11);
  ctx.lineTo(0, -4);
  ctx.moveTo(0, 4);
  ctx.lineTo(0, 11);
  ctx.stroke();
  ctx.restore();
}

/** The rainy-night grade: cooler and darker at the edges, where the lamps do not reach. */
function drawGrade(ctx) {
  const W = VIEW.width;
  const H = VIEW.height;
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, W * 0.7);
  g.addColorStop(0, 'rgba(10,22,40,0)');
  g.addColorStop(1, 'rgba(6,12,26,0.42)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(30,60,100,0.06)';
  ctx.fillRect(0, 0, W, H);
}

/**
 * Draws the whole scene for this frame. view carries what the person is doing that the match
 * does not know: charge (0..1, a shot being wound up).
 */
export function drawScene(renderer, match, crowd, time, view = {}) {
  const { ctx, layer, dpr } = renderer;
  const W = VIEW.width;
  const H = VIEW.height;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cam = cameraFor(match);
  const shake = reducedMotion ? { x: 0, y: 0 } : shakeOffset(match.fx, time);
  ctx.save();
  ctx.translate(W / 2 + shake.x, H / 2 + shake.y);
  ctx.scale(cam.z, cam.z);
  ctx.translate(-cam.fx, -cam.fy);
  ctx.drawImage(layer, 0, 0, W, H);
  drawRainRings(ctx, time);
  const s = match.shootout;
  const penGoal = match.phase === PHASE_PENALTIES && s.stage === 'result' && s.outcome === 'goal';
  const goalTime = match.phase === PHASE_GOAL ? match.phaseTime : penGoal ? s.t : null;
  drawCrowd(ctx, crowd, time, match.excitement, match.roar, match.goalTeam ?? 0, goalTime);
  const ball = match.ball;
  // The net that bulges: the far end of whoever scored, or the shoot-out's end.
  const netSide = penGoal ? 1 : match.goalTeam === 0 ? 1 : 0;
  for (const side of [0, 1]) {
    const hit = goalTime !== null && netSide === side;
    drawGoal(ctx, side, hit ? { x: toScreenX(ball.x), y: toScreenY(ball.y), t: goalTime } : null);
  }
  drawGroundFx(ctx, match.fx);
  for (const p of match.players) p.celebrant = match.celebrant;
  const order = [...match.players].sort((a, b) => a.y - b.y);
  for (const p of order) drawPlayer(ctx, p, p === match.controlled, time, p === match.controlled ? view.charge ?? 0 : 0);
  if (ball.owner && match.phase !== PHASE_GOAL) drawOwnerTag(ctx, ball.owner);
  drawSpray(ctx, match.fx);
  drawBall(ctx, ball);
  if (match.phase === PHASE_PENALTIES && s.stage === 'aim' && match.controlled === s.taker) drawPenaltyAim(ctx, s, time);
  ctx.restore();
  drawGrade(ctx);
  drawRain(ctx, renderer.drops, time);
}

/**
 * The screen-space layer drawn over the 3D world: clears the 2D canvas, then the falling rain.
 * The HUD is drawn on top of it after.
 */
export function drawOverlay(renderer, time, density = 1) {
  const { ctx, dpr } = renderer;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawRain(ctx, renderer.drops, time, density);
}
