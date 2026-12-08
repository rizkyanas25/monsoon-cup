// The heads-up display: one scoreboard pill at the top (club badges, the brush-lettered score,
// the clock), the bench line and the ticker bottom left, the key hints bottom right, the announcements (GOAL! slams in with the scorer under it, a
// save pops, a restart just fades), and the ticker of the match's events.
import { PENALTY, PITCH, TEAMS, VIEW } from './config.js';
import { FIELD, toScreenX, toScreenY } from './pitch.js';
import { clockMinutes } from './match.js';
import { humanRole } from './penalties.js';
import { MENTALITIES } from './tactics.js';
import { WEATHER_MODES } from './weather.js';
import { measureLettering, paintLettering } from './lettering.js';

const easeOut = (t) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 5;
const BOARD = '#15120e';
const BOARD_EDGE = '#4a3a24';
const CREAM = '#fff1d0';
const AMBER = '#ffd166';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** A dark board with a worn wooden edge, the surface everything in the HUD is painted on. */
export function board(ctx, x, y, w, h, r = 8, alpha = 0.92) {
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, x + 2, y + 4, w, h, r);
  ctx.fill();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = BOARD;
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = BOARD_EDGE;
  ctx.lineWidth = 2;
  ctx.stroke();
}

export function drawScoreboard(ctx, match) {
  // One pill at the top centre, nothing else up there: the club badges either side of the
  // brush-painted score, then the clock. Full names wait for kick-off and full time.
  const cx = VIEW.width / 2;
  const y = 10;
  board(ctx, cx - 168, y, 336, 44, 12);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  for (const team of [0, 1]) {
    const t = TEAMS[team];
    const bx = team === 0 ? cx - 134 : cx + 42;
    ctx.fillStyle = t.kit;
    roundRect(ctx, bx - 18, y + 9, 36, 26, 6);
    ctx.fill();
    ctx.fillStyle = t.trim;
    ctx.font = '800 12px system-ui, sans-serif';
    ctx.fillText(t.short, bx, y + 22.5);
  }
  // The score; the side that just scored pops and glows in its colour.
  const pop = match.scorePop;
  for (const team of [0, 1]) {
    const x = cx - 66 + team * 52;
    let s = 1;
    if (pop && pop.team === team && pop.t < 1.5) {
      s = 1 + 0.35 * (1 - easeOut(pop.t / 0.3));
      const glow = ctx.createRadialGradient(x, y + 22, 0, x, y + 22, 30);
      glow.addColorStop(0, hexA(TEAMS[team].kit, 0.5 * (1 - pop.t / 1.5)));
      glow.addColorStop(1, hexA(TEAMS[team].kit, 0));
      ctx.fillStyle = glow;
      ctx.fillRect(x - 30, y - 8, 60, 60);
    }
    ctx.save();
    ctx.translate(x, y + 23);
    ctx.scale(s, s);
    paintLettering(ctx, String(match.score[team]), 0, 0, 24, { fill: CREAM, shadow: null, seed: 4 + team, weight: 1.25 });
    ctx.restore();
  }
  paintLettering(ctx, '-', cx - 40, y + 24, 20, { fill: '#8a7a60', outline: null, shadow: null });
  // The clock, after a divider.
  ctx.fillStyle = BOARD_EDGE;
  ctx.fillRect(cx + 72, y + 10, 2, 24);
  ctx.fillStyle = AMBER;
  ctx.font = 'bold 18px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`${clockMinutes(match)}'`, cx + 84, y + 23);
  ctx.fillStyle = '#b9ab90';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText(match.half === 1 ? '1ST' : '2ND', cx + 126, y + 23);
}

/** '#rrggbb' with an alpha, for gradients in a club colour. */
export function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${Math.max(0, a)})`;
}

/**
 * The announcements, loudest for the rarest: GOAL! slams in (scale 1.6 to 1 with an ease-out),
 * a club-colour bar wipes under it and the scorer's name rises in; a save or the woodwork pops
 * in; a restart or the half only fades. Every one fades out over its last fifth of a second.
 */
export function drawBanner(ctx, banner, team, netSide = team === 0 ? 1 : 0) {
  if (!banner) return;
  const e = banner.total - banner.t;
  const exit = banner.t < 0.2 ? banner.t / 0.2 : 1;
  // A goal's banner stands off to the side away from the net, so it never covers the celebration.
  const cx = VIEW.width / 2 + (banner.kind === 'goal' ? (netSide === 1 ? -190 : 190) : 0);
  ctx.save();
  if (banner.kind === 'goal') {
    const cy = VIEW.height / 2 - 70;
    const s = (1.6 - 0.6 * easeOut(e / 0.24)) * (0.96 + 0.04 * exit);
    ctx.globalAlpha = Math.min(1, e / 0.12) * exit;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    paintLettering(ctx, banner.text, 0, 0, 104, { fill: TEAMS[team].kit, outline: '#0c0a08', seed: 21, weight: 1.3 });
    ctx.restore();
    const wipe = easeOut((e - 0.12) / 0.2);
    if (wipe > 0) {
      ctx.fillStyle = TEAMS[team].kit;
      ctx.fillRect(cx - 170, cy + 72, 340 * wipe, 7);
      ctx.fillStyle = TEAMS[team].trim;
      ctx.fillRect(cx - 170, cy + 79, 340 * wipe, 3);
    }
    if (banner.sub) {
      const k = easeOut((e - 0.18) / 0.22);
      ctx.globalAlpha = k * exit;
      const w = measureLettering(banner.sub, 22) + 36;
      board(ctx, cx - w / 2, cy + 94 + (1 - k) * 8, w, 40, 8);
      paintLettering(ctx, banner.sub, cx, cy + 114 + (1 - k) * 8, 22, { fill: CREAM, shadow: null, seed: 5 });
    }
  } else if (banner.kind === 'event') {
    const s = (0.94 + 0.06 * easeOut(e / 0.18));
    ctx.globalAlpha = Math.min(1, e / 0.18) * (banner.t < 0.15 ? banner.t / 0.15 : 1);
    ctx.translate(cx, VIEW.height / 2 - 60);
    ctx.scale(s, s);
    paintLettering(ctx, banner.text, 0, 0, 46, { fill: CREAM, seed: 8 });
  } else {
    ctx.globalAlpha = Math.min(1, e / 0.12) * (banner.t < 0.12 ? banner.t / 0.12 : 1);
    paintLettering(ctx, banner.text, cx, VIEW.height / 2 - 60, 32, { fill: CREAM, seed: 2 });
  }
  ctx.restore();
}

/** The last few match events, bottom left. */
export function drawTicker(ctx, match) {
  const recent = match.events.slice(-3);
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  recent.forEach((e, i) => {
    const y = VIEW.height - 104 + i * 22;
    const text = `${e.minute}'  ${e.text}`;
    const w = ctx.measureText(text).width + 18;
    board(ctx, 150, y - 10, w, 20, 6, 0.82);
    ctx.fillStyle = e.text.startsWith('GOAL') ? AMBER : '#efe6d2';
    ctx.fillText(text, 159, y + 0.5);
  });
}

/**
 * The keys that matter right now, as one line on the strip of grass below the bottom touchline,
 * right-aligned to the corner: what you can do with the ball when you have it, how to win it back
 * when you do not. No panel, so it never covers play; the shot key lights while a shot winds up.
 */
export function drawControlHints(ctx, match, open, charging) {
  const player = match.controlled;
  if (!open || !player) return;
  const onBall = match.ball.owner === player;
  const items = onBall
    ? [['SPACE', 'shoot', true], ['K', 'pass'], ['L', 'lob'], ['SHIFT', 'sprint'], ['P', 'pause']]
    : [['K', 'tackle'], ['Q', 'switch'], ['SHIFT', 'sprint'], ['T', 'shape'], ['M', 'mentality'], ['P', 'pause']];
  drawKeyLine(ctx, items, charging);
}

/** A line of keycaps and labels below the bottom touchline, right-aligned to the corner. */
function drawKeyLine(ctx, items, charging) {
  const right = toScreenX(PITCH.length);
  const cy = (toScreenY(PITCH.width) + FIELD.y1) / 2 + 1;
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 3;
  // Measure first, then lay out from the right edge.
  const keyFont = '800 9px system-ui, sans-serif';
  const labelFont = '700 11px system-ui, sans-serif';
  const laid = items.map(([key, label, shot]) => {
    ctx.font = keyFont;
    const kw = Math.max(15, ctx.measureText(key).width + 8);
    ctx.font = labelFont;
    return { key, label, lit: shot && charging, kw, lw: ctx.measureText(label).width };
  });
  const gap = 12;
  let x = right - laid.reduce((w, it) => w + it.kw + 4 + it.lw, 0) - gap * (laid.length - 1);
  for (const it of laid) {
    ctx.fillStyle = it.lit ? AMBER : 'rgba(255,241,208,0.9)';
    roundRect(ctx, x, cy - 7.5, it.kw, 15, 3.5);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#1a140c';
    ctx.font = keyFont;
    ctx.textAlign = 'center';
    ctx.fillText(it.key, x + it.kw / 2, cy + 0.5);
    ctx.shadowBlur = 3;
    ctx.fillStyle = it.lit ? AMBER : 'rgba(255,241,208,0.92)';
    ctx.font = labelFont;
    ctx.textAlign = 'left';
    ctx.fillText(it.label, x + it.kw + 4, cy + 0.5);
    x += it.kw + 4 + it.lw + gap;
  }
  ctx.restore();
}

export { roundRect };

/**
 * The shoot-out card under the scoreboard: a row of five kicks a side (more in sudden death),
 * each a filled ball for a goal, a cross for a miss or a save, an empty ring still to come.
 */
export function drawShootout(ctx, match) {
  const s = match.shootout;
  if (!s) return;
  const n = Math.max(PENALTY.kicks, s.kicks[0].length, s.kicks[1].length);
  const gap = n > 7 ? 15 : 20;
  const w = 120 + n * gap;
  const cx = VIEW.width / 2;
  const y = 62;
  board(ctx, cx - w / 2, y, w, 52, 8);
  ctx.textBaseline = 'middle';
  for (const team of [0, 1]) {
    const row = y + 15 + team * 22;
    ctx.fillStyle = TEAMS[team].kit;
    ctx.font = '800 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(TEAMS[team].short, cx - w / 2 + 12, row + 0.5);
    const goals = s.kicks[team].filter(Boolean).length;
    ctx.fillStyle = CREAM;
    ctx.font = 'bold 14px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(String(goals), cx + w / 2 - 12, row + 0.5);
    for (let i = 0; i < n; i += 1) {
      const x = cx - w / 2 + 56 + i * gap;
      const kick = s.kicks[team][i];
      const next = i === s.kicks[team].length && s.turn === team && s.stage !== 'done';
      ctx.lineWidth = 2;
      if (kick === true) {
        ctx.fillStyle = TEAMS[team].kit;
        ctx.beginPath();
        ctx.arc(x, row, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = CREAM;
        ctx.stroke();
      } else if (kick === false) {
        ctx.strokeStyle = '#ff7a59';
        ctx.beginPath();
        ctx.moveTo(x - 5, row - 5);
        ctx.lineTo(x + 5, row + 5);
        ctx.moveTo(x + 5, row - 5);
        ctx.lineTo(x - 5, row + 5);
        ctx.stroke();
      } else {
        ctx.strokeStyle = next ? AMBER : 'rgba(255,241,208,0.35)';
        ctx.beginPath();
        ctx.arc(x, row, 5.5, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
}

/** What the person does on this kick, as one line of keycaps where the control hints sit. */
export function drawPenaltyHints(ctx, match, charging) {
  const s = match.shootout;
  const role = humanRole(match);
  if (!s || !role || (s.stage !== 'aim' && s.stage !== 'run' && s.stage !== 'setup')) return;
  const items = role === 'taker'
    ? [['W/S', 'aim'], ['SPACE', charging ? 'release to shoot' : 'hold for power', true]]
    : [['W', 'hold to dive up'], ['S', 'hold to dive down']];
  drawKeyLine(ctx, items, charging);
}

/** The REPLAY tag over the slowed-down seconds before a goal, and how to skip it. */
export function drawReplayTag(ctx, time) {
  board(ctx, 12, 12, 138, 36, 8);
  ctx.fillStyle = `rgba(255,70,80,${0.6 + 0.4 * Math.sin(time * 6)})`;
  ctx.beginPath();
  ctx.arc(30, 30, 5, 0, Math.PI * 2);
  ctx.fill();
  paintLettering(ctx, 'REPLAY', 88, 31, 15, { fill: CREAM, shadow: null, seed: 9 });
  drawKeyLine(ctx, [['SPACE', 'skip']], false);
}

/**
 * The bench line, bottom left above the ticker: the person's shape and mentality (T and M change
 * them), the pass-chain flow (three passes in a row charge the next shot; the pips glow green
 * when it is ready), and tonight's weather with the wind as an arrow.
 */
export function drawTacticsCard(ctx, match, team = 0) {
  const tac = match.tactics?.[team];
  if (!tac) return;
  const w = match.weather;
  const x = 150;
  const y = VIEW.height - 140;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = '800 12px system-ui, sans-serif';
  const shape = tac.formation;
  const mood = MENTALITIES[tac.mentality].label;
  const weather = w ? WEATHER_MODES[w.mode].label : '';
  const wShape = ctx.measureText(shape).width;
  const wMood = ctx.measureText(mood).width;
  const wWeather = ctx.measureText(weather).width;
  const width = 26 + wShape + 10 + wMood + 18 + 74 + (w ? 18 + 24 + wWeather : 0) + 12;
  board(ctx, x, y - 13, width, 26, 7, 0.82);
  ctx.fillStyle = TEAMS[team].kit;
  ctx.fillRect(x + 9, y - 6, 4, 12);
  let cx = x + 20;
  ctx.fillStyle = CREAM;
  ctx.fillText(shape, cx, y + 0.5);
  cx += wShape + 10;
  ctx.fillStyle = AMBER;
  ctx.fillText(mood, cx, y + 0.5);
  cx += wMood + 18;
  ctx.fillStyle = tac.flowReady ? '#7ef0b0' : '#b9ab90';
  ctx.fillText('FLOW', cx, y + 0.5);
  for (let i = 0; i < 3; i += 1) {
    const lit = tac.flowReady || i < tac.chain;
    ctx.fillStyle = tac.flowReady ? '#7ef0b0' : lit ? AMBER : 'rgba(255,241,208,0.22)';
    ctx.beginPath();
    ctx.arc(cx + 44 + i * 11, y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  cx += 74;
  if (!w) return;
  // Wind as an arrow, longer when it blows harder, then the weather by name.
  const ax = cx + 18;
  const len = 6 + 5 * Math.hypot(w.windX, w.windY);
  const ang = Math.atan2(w.windY, w.windX);
  const tipX = ax + (Math.cos(ang) * len) / 2;
  const tipY = y + (Math.sin(ang) * len) / 2;
  ctx.strokeStyle = '#9fc4ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ax - (Math.cos(ang) * len) / 2, y - (Math.sin(ang) * len) / 2);
  ctx.lineTo(tipX, tipY);
  ctx.lineTo(tipX + Math.cos(ang + 2.6) * 4, tipY + Math.sin(ang + 2.6) * 4);
  ctx.stroke();
  ctx.fillStyle = '#9fc4ff';
  ctx.fillText(weather, cx + 34, y + 0.5);
}

/** The controlled player's stamina, a slim bar at their feet: amber, coral once they tire. */
export function drawStamina(ctx, x, y, stamina) {
  const w = 34;
  ctx.fillStyle = 'rgba(12,10,8,0.75)';
  roundRect(ctx, x - w / 2 - 2, y - 2, w + 4, 7, 3);
  ctx.fill();
  ctx.fillStyle = stamina > 0.3 ? AMBER : '#ff7a59';
  roundRect(ctx, x - w / 2, y, Math.max(2, w * stamina), 3, 1.5);
  ctx.fill();
}

/**
 * A one-time tip, bottom centre: shown the first time a mechanic comes up in play (tactics, flow,
 * the shoot-out, a squall), never blocking the game, and gone after a few seconds.
 */
export function drawTip(ctx, tip) {
  if (!tip || tip.t <= 0) return;
  const alpha = Math.min(1, tip.t / 0.4, (tip.total - tip.t) / 0.25);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = ctx.measureText(tip.text).width + 64;
  const x = VIEW.width / 2;
  const y = VIEW.height - 190;
  board(ctx, x - w / 2, y - 18, w, 36, 10);
  ctx.fillStyle = '#7ef0b0';
  ctx.fillRect(x - w / 2 + 12, y - 8, 4, 16);
  ctx.fillStyle = CREAM;
  ctx.fillText(tip.text, x + 6, y + 0.5);
  ctx.restore();
}
