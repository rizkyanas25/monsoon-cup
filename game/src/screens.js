// The screens around the match: the title with the controls and difficulty, the pause card,
// and the full-time result with the match statistics.
import { TEAMS, VIEW } from './config.js';
import { possessionShare } from './match.js';
import { roundRect } from './hud.js';

function dim(ctx, alpha = 0.62) {
  ctx.fillStyle = `rgba(6,9,18,${alpha})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

const CONTROLS = [
  ['WASD / Arrows', 'move'],
  ['Shift', 'sprint (uses stamina)'],
  ['K or Left click', 'pass (click aims it)'],
  ['L', 'lofted through ball'],
  ['J / Space (hold)', 'charge and shoot'],
  ['Right mouse (hold)', 'shoot at the cursor'],
  ['K without the ball', 'sliding tackle'],
  ['Q', 'switch player'],
  ['P / Esc', 'pause'],
];

export function drawTitle(ctx, difficulty, time) {
  dim(ctx, 0.55);
  const cx = VIEW.width / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#9fe9df';
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText('KAMPUNG LEAGUE · RAINY SEASON FINAL', cx, 150);
  ctx.font = '900 84px system-ui, sans-serif';
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(6,9,18,0.9)';
  ctx.strokeText('MONSOON CUP', cx, 215);
  const grad = ctx.createLinearGradient(cx - 300, 0, cx + 300, 0);
  grad.addColorStop(0, TEAMS[0].kit);
  grad.addColorStop(1, TEAMS[1].kit);
  ctx.fillStyle = grad;
  ctx.fillText('MONSOON CUP', cx, 215);
  ctx.fillStyle = '#e9eef8';
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillText(`${TEAMS[0].name}  vs  ${TEAMS[1].name}`, cx, 272);

  roundRect(ctx, cx - 250, 300, 500, 250, 14);
  ctx.fillStyle = 'rgba(8,12,22,0.85)';
  ctx.fill();
  ctx.font = '600 14px system-ui, sans-serif';
  CONTROLS.forEach(([key, what], i) => {
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff36b';
    ctx.fillText(key, cx - 14, 326 + i * 24);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#d5deef';
    ctx.fillText(what, cx + 6, 326 + i * 24);
  });

  ctx.textAlign = 'center';
  const levels = ['easy', 'normal', 'hard'];
  levels.forEach((level, i) => {
    const x = cx - 150 + i * 150;
    const on = level === difficulty;
    roundRect(ctx, x - 60, 572, 120, 34, 8);
    ctx.fillStyle = on ? '#fff36b' : 'rgba(8,12,22,0.85)';
    ctx.fill();
    ctx.fillStyle = on ? '#141414' : '#d5deef';
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillText(`${i + 1}  ${level.toUpperCase()}`, x, 589);
  });
  const blink = 0.55 + 0.45 * Math.sin(time * 4);
  ctx.fillStyle = `rgba(255,255,255,${blink})`;
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER OR CLICK TO KICK OFF', cx, 640);
}

export function drawPause(ctx) {
  dim(ctx, 0.5);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 56px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 20);
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillStyle = '#d5deef';
  ctx.fillText('P or Esc to resume · R to restart', VIEW.width / 2, VIEW.height / 2 + 30);
}

export function drawFullTime(ctx, match, time) {
  dim(ctx, 0.66);
  const cx = VIEW.width / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff36b';
  ctx.font = '800 22px system-ui, sans-serif';
  ctx.fillText('FULL-TIME', cx, 140);
  const [a, b] = match.score;
  const winner = a === b ? null : a > b ? 0 : 1;
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${a} – ${b}`, cx, 200);
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillStyle = winner === null ? '#d5deef' : TEAMS[winner].kit;
  ctx.fillText(winner === null ? 'Honours even in the rain' : `${TEAMS[winner].name} lift the Monsoon Cup!`, cx, 252);

  const [ph, pa] = possessionShare(match);
  const rows = [
    ['Possession', `${ph}%`, `${pa}%`],
    ['Shots', match.stats.shots[0], match.stats.shots[1]],
    ['On target', match.stats.onTarget[0] + a, match.stats.onTarget[1] + b],
    ['Passes', match.stats.passes[0], match.stats.passes[1]],
    ['Tackles won', match.stats.tackles[0], match.stats.tackles[1]],
    ['Saves', match.stats.saves[0], match.stats.saves[1]],
  ];
  roundRect(ctx, cx - 230, 285, 460, 40 + rows.length * 32, 14);
  ctx.fillStyle = 'rgba(8,12,22,0.88)';
  ctx.fill();
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillStyle = TEAMS[0].kit;
  ctx.fillText(TEAMS[0].short, cx - 150, 308);
  ctx.fillStyle = TEAMS[1].kit;
  ctx.fillText(TEAMS[1].short, cx + 150, 308);
  rows.forEach(([label, h, w], i) => {
    const y = 340 + i * 32;
    ctx.fillStyle = '#9fb0cc';
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText(label, cx, y);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.fillText(String(h), cx - 150, y);
    ctx.fillText(String(w), cx + 150, y);
  });
  const scorers = match.events.filter((e) => e.text.startsWith('GOAL')).slice(-5);
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillStyle = '#d5deef';
  scorers.forEach((e, i) => ctx.fillText(`${e.minute}'  ${e.text}`, cx, 545 + i * 20));
  const blink = 0.55 + 0.45 * Math.sin(time * 4);
  ctx.fillStyle = `rgba(255,255,255,${blink})`;
  ctx.font = '800 18px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER FOR A REMATCH', cx, 665);
}
