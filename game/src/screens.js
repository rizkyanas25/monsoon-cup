// The screens around the match: the title (a brush-painted poster over the attract match), the
// pause card, and full-time (the trophy, the score, the player of the match and the statistics).
import { TEAMS, VIEW } from './config.js';
import { possessionShare } from './match.js';
import { board, hexA, roundRect } from './hud.js';
import { paintLettering } from './lettering.js';

const CREAM = '#fff1d0';
const AMBER = '#ffd166';
const INK = '#efe6d2';
const MUTED = '#b9ab90';

function dim(ctx, alpha = 0.62) {
  ctx.fillStyle = `rgba(6,8,14,${alpha})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

const CONTROLS = [
  ['W A S D', 'run (or the arrows)'],
  ['Shift', 'sprint, while stamina lasts'],
  ['K', 'pass; without the ball, slide in'],
  ['L', 'lofted ball over the top'],
  ['J / Space', 'hold to wind up, release to shoot'],
  ['Q', 'switch to the nearest teammate'],
  ['Mouse', 'click to pass, right-hold to shoot'],
  ['T · M', 'change shape · mentality'],
  ['FLOW', '3 passes in a row: a harder next shot'],
  ['P · H', 'pause · show or hide the keys'],
  ['Pad', 'A pass · X shoot · B lob · Y switch'],
];

function keycap(ctx, label, x, y) {
  ctx.font = '800 12px system-ui, sans-serif';
  const w = Math.max(28, ctx.measureText(label).width + 16);
  ctx.fillStyle = '#2b241a';
  roundRect(ctx, x - w, y - 12, w, 24, 5);
  ctx.fill();
  ctx.fillStyle = '#3b3224';
  roundRect(ctx, x - w, y - 12, w, 20, 5);
  ctx.fill();
  ctx.fillStyle = CREAM;
  ctx.textAlign = 'center';
  ctx.fillText(label, x - w / 2, y - 1.5);
}

export function drawTitle(ctx, difficulty, time) {
  // Darker on the left where the poster sits; the match plays on in the rain to the right.
  const g = ctx.createLinearGradient(0, 0, VIEW.width, 0);
  g.addColorStop(0, 'rgba(6,8,14,0.9)');
  g.addColorStop(0.5, 'rgba(6,8,14,0.62)');
  g.addColorStop(1, 'rgba(6,8,14,0.35)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  const x = 92;
  paintLettering(ctx, 'MONSOON', x, 196, 104, { align: 'left', fill: CREAM, outline: '#0c0a08', seed: 31, weight: 1.3 });
  paintLettering(ctx, 'CUP', x + 6, 330, 104, { align: 'left', fill: AMBER, outline: '#0c0a08', seed: 12, weight: 1.3 });
  // A strip of the two clubs' colours under the name, like tape on a banner pole.
  ctx.fillStyle = TEAMS[0].kit;
  ctx.fillRect(x + 300, 300, 150, 10);
  ctx.fillStyle = TEAMS[1].kit;
  ctx.fillRect(x + 300, 314, 150, 10);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = INK;
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillText('The rainy-season final of the kampung league.', x, 412);
  ctx.fillStyle = MUTED;
  ctx.font = '500 16px system-ui, sans-serif';
  ctx.fillText(`${TEAMS[0].name} against ${TEAMS[1].name}: eleven a side, one muddy pitch.`, x, 442);

  const levels = ['easy', 'normal', 'hard'];
  levels.forEach((level, i) => {
    const bx = x + i * 132;
    const on = level === difficulty;
    if (on) {
      ctx.fillStyle = AMBER;
      roundRect(ctx, bx, 482, 120, 38, 8);
      ctx.fill();
    } else board(ctx, bx, 482, 120, 38, 8, 0.85);
    ctx.fillStyle = on ? '#1a140c' : INK;
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${i + 1}  ${level.toUpperCase()}`, bx + 60, 501.5);
  });
  ctx.globalAlpha = 0.8 + 0.2 * Math.sin(time * 3.2);
  paintLettering(ctx, 'PRESS ENTER TO KICK OFF', x, 572, 22, { align: 'left', fill: CREAM, seed: 6, slant: 0.1 });
  ctx.globalAlpha = 1;

  // How to play, on a board to the right.
  const px = 836;
  const py = 80;
  board(ctx, px, py, 420, 550, 12, 0.9);
  paintLettering(ctx, 'HOW TO PLAY', px + 26, py + 40, 22, { align: 'left', fill: AMBER, shadow: null, seed: 17 });
  CONTROLS.forEach(([key, what], i) => {
    const y = py + 90 + i * 40;
    keycap(ctx, key, px + 112, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = INK;
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillText(what, px + 126, y - 1);
  });
}

/**
 * The pause menu: play on, restart (it asks first, so a stray key never throws a match away), back
 * to the title, and every control, so help is one key away in the middle of a match.
 */
export function drawPause(ctx, confirmRestart = false) {
  dim(ctx, 0.62);
  const cx = VIEW.width / 2;
  paintLettering(ctx, 'PAUSED', cx, 96, 56, { fill: CREAM, seed: 3 });
  const menu = [
    ['P · Esc', 'play on'],
    ['R', confirmRestart ? 'press R again to restart: this match is lost' : 'restart the match'],
    ['Q', 'back to the title'],
  ];
  board(ctx, cx - 250, 150, 500, 130, 12, 0.92);
  menu.forEach(([key, what], i) => {
    const y = 182 + i * 34;
    keycap(ctx, key, cx - 120, y);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = i === 1 && confirmRestart ? '#ff9a7a' : INK;
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText(what, cx - 104, y - 1);
  });
  board(ctx, cx - 250, 296, 500, 32 + CONTROLS.length * 28, 12, 0.85);
  CONTROLS.forEach(([key, what], i) => {
    const y = 318 + i * 28;
    keycap(ctx, key, cx - 120, y);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = INK;
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(what, cx - 104, y - 1);
  });
}

/** The Monsoon Cup itself: a battered gold cup with the winners' ribbons, wet with rain. */
function drawTrophy(ctx, x, y, ribbons) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(6, 120, 70, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  const gold = ctx.createLinearGradient(-60, 0, 60, 0);
  gold.addColorStop(0, '#8a5a12');
  gold.addColorStop(0.35, '#f7d36a');
  gold.addColorStop(0.55, '#fff0b0');
  gold.addColorStop(1, '#a8701a');
  // Handles.
  ctx.strokeStyle = '#c99532';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(-54, -12, 24, Math.PI * 0.5, Math.PI * 1.45);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(54, -12, 24, Math.PI * 1.55, Math.PI * 0.5);
  ctx.stroke();
  // Bowl, stem, base.
  ctx.fillStyle = gold;
  ctx.beginPath();
  ctx.moveTo(-58, -50);
  ctx.lineTo(58, -50);
  ctx.quadraticCurveTo(58, 30, 0, 44);
  ctx.quadraticCurveTo(-58, 30, -58, -50);
  ctx.fill();
  ctx.fillStyle = '#6d4510';
  ctx.beginPath();
  ctx.ellipse(0, -50, 58, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = gold;
  ctx.fillRect(-9, 42, 18, 34);
  ctx.fillStyle = '#3a2614';
  roundRect(ctx, -46, 76, 92, 34, 4);
  ctx.fill();
  ctx.fillStyle = '#5a3d20';
  roundRect(ctx, -40, 82, 80, 22, 3);
  ctx.fill();
  paintLettering(ctx, 'MONSOON', 0, 93, 9, { fill: '#e8c46a', outline: null, shadow: null, weight: 0.9, slant: 0, tilt: 0 });
  // Ribbons tied to the handles in the winners' colours (both, for a draw).
  ribbons.forEach((color, i) => {
    const side = i % 2 === 0 ? -1 : 1;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(side * 74, -14);
    ctx.lineTo(side * 86, 60);
    ctx.lineTo(side * 76, 52);
    ctx.lineTo(side * 66, 62);
    ctx.closePath();
    ctx.fill();
  });
  // Raindrops beaded on the gold.
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  for (const [dx, dy] of [[-30, -20], [-12, 6], [22, -30], [34, 4], [6, 24], [-40, -38]]) {
    ctx.beginPath();
    ctx.ellipse(dx, dy, 1.6, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** The player of the match: goals count three, saves and tackles one each; the winners break ties. */
export function playerOfTheMatch(match, winner) {
  let best = null;
  let bestScore = -1;
  for (const p of match.players) {
    const score = (p.goals ?? 0) * 3 + (p.saves ?? 0) + (p.team === winner ? 0.5 : 0) + (p.role === 'striker' ? 0.1 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

export function drawFullTime(ctx, match, time) {
  dim(ctx, 0.7);
  const cx = VIEW.width / 2;
  const [a, b] = match.score;
  const pens = match.shootout && match.shootout.winner !== null ? match.shootout : null;
  const winner = a !== b ? (a > b ? 0 : 1) : pens ? pens.winner : null;
  paintLettering(ctx, 'FULL-TIME', cx, 104, 28, { fill: AMBER, seed: 41 });
  paintLettering(ctx, `${a} - ${b}`, cx, 178, 76, { fill: CREAM, outline: '#0c0a08', seed: 7, weight: 1.3 });
  ctx.textBaseline = 'middle';
  for (const team of [0, 1]) {
    ctx.fillStyle = TEAMS[team].kit;
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.textAlign = team === 0 ? 'right' : 'left';
    ctx.fillText(TEAMS[team].name, cx + (team === 0 ? -190 : 190), 180);
  }
  ctx.textAlign = 'center';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillStyle = winner === null ? INK : TEAMS[winner].kit;
  let verdict = winner === null ? 'Honours even in the rain. The cup is shared.' : `${TEAMS[winner].name} lift the Monsoon Cup!`;
  if (pens) {
    const [pa, pb] = pens.kicks.map((k) => k.filter(Boolean).length);
    verdict = `${TEAMS[winner].name} lift the Monsoon Cup, ${Math.max(pa, pb)}-${Math.min(pa, pb)} on penalties!`;
  }
  ctx.fillText(verdict, cx, 248);

  // The cup on the left, the statistics in the middle, the player of the match on the right.
  drawTrophy(ctx, 250, 400, winner === null ? [TEAMS[0].kit, TEAMS[1].kit] : [TEAMS[winner].kit, TEAMS[winner].kit]);

  const [ph, pa] = possessionShare(match);
  const rows = [
    ['Possession', `${ph}%`, `${pa}%`],
    ['Shots', match.stats.shots[0], match.stats.shots[1]],
    ['On target', match.stats.onTarget[0], match.stats.onTarget[1]],
    ['Passes', match.stats.passes[0], match.stats.passes[1]],
    ['Tackles won', match.stats.tackles[0], match.stats.tackles[1]],
    ['Saves', match.stats.saves[0], match.stats.saves[1]],
  ];
  board(ctx, cx - 200, 282, 400, 50 + rows.length * 34, 12);
  ctx.font = '800 14px system-ui, sans-serif';
  ctx.fillStyle = TEAMS[0].kit;
  ctx.fillText(TEAMS[0].short, cx - 130, 308);
  ctx.fillStyle = TEAMS[1].kit;
  ctx.fillText(TEAMS[1].short, cx + 130, 308);
  rows.forEach(([label, h, w], i) => {
    const y = 344 + i * 34;
    const hv = parseFloat(h);
    const wv = parseFloat(w);
    ctx.fillStyle = MUTED;
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText(label, cx, y);
    ctx.font = '800 18px ui-monospace, Menlo, monospace';
    ctx.fillStyle = hv > wv ? CREAM : '#a89a80';
    ctx.fillText(String(h), cx - 130, y);
    ctx.fillStyle = wv > hv ? CREAM : '#a89a80';
    ctx.fillText(String(w), cx + 130, y);
  });

  const star = playerOfTheMatch(match, winner);
  if (star) {
    const sx = 1030;
    const sy = 400;
    board(ctx, sx - 130, sy - 104, 260, 208, 12);
    ctx.fillStyle = MUTED;
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText('PLAYER OF THE MATCH', sx, sy - 78);
    const kit = TEAMS[star.team].kit;
    const g = ctx.createRadialGradient(sx, sy - 22, 0, sx, sy - 22, 46);
    g.addColorStop(0, hexA(kit, 0.45));
    g.addColorStop(1, hexA(kit, 0));
    ctx.fillStyle = g;
    ctx.fillRect(sx - 50, sy - 70, 100, 96);
    ctx.fillStyle = kit;
    ctx.beginPath();
    ctx.arc(sx, sy - 22, 26, 0, Math.PI * 2);
    ctx.fill();
    paintLettering(ctx, String(star.number), sx, sy - 22, 24, { fill: CREAM, shadow: null, seed: 2 });
    paintLettering(ctx, star.name, sx, sy + 30, 26, { fill: CREAM, seed: 13 });
    const goals = star.goals ?? 0;
    const saves = star.saves ?? 0;
    const line = goals > 0 ? `${goals} goal${goals > 1 ? 's' : ''} for ${TEAMS[star.team].name}` : saves > 0 ? `${saves} save${saves > 1 ? 's' : ''} for ${TEAMS[star.team].name}` : TEAMS[star.team].name;
    ctx.fillStyle = INK;
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillText(line, sx, sy + 66);
  }

  // Every goal, each side's in its own column either side of the middle: "Fajar #9 28'".
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillStyle = INK;
  for (const team of [0, 1]) {
    const tag = `GOAL ${TEAMS[team].short}: `;
    const goals = match.events.filter((e) => e.text.startsWith(tag)).slice(0, 5);
    ctx.textAlign = team === 0 ? 'right' : 'left';
    goals.forEach((e, i) => ctx.fillText(team === 0 ? `${e.text.slice(tag.length)}  ${e.minute}'` : `${e.minute}'  ${e.text.slice(tag.length)}`, cx + (team === 0 ? -18 : 18), 552 + i * 17));
  }
  ctx.textAlign = 'center';
  ctx.globalAlpha = 0.8 + 0.2 * Math.sin(time * 3.2);
  paintLettering(ctx, 'ENTER FOR A REMATCH · ESC FOR THE TITLE', cx, 648, 18, { fill: CREAM, seed: 5 });
  ctx.globalAlpha = 1;
}
