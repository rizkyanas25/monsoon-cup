// The heads-up display: the scoreboard with both clubs and the clock, the possession bar, the
// shot power meter while a shot charges, the big announcements (GOAL!, SAVED!) and the ticker of
// the match's events.
import { TEAMS, VIEW } from './config.js';
import { clockMinutes, possessionShare } from './match.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawScoreboard(ctx, match) {
  const cx = VIEW.width / 2;
  const y = 10;
  ctx.fillStyle = 'rgba(8,12,22,0.86)';
  roundRect(ctx, cx - 250, y, 500, 44, 10);
  ctx.fill();
  ctx.textBaseline = 'middle';
  for (const team of [0, 1]) {
    const t = TEAMS[team];
    const side = team === 0 ? -1 : 1;
    ctx.fillStyle = t.kit;
    roundRect(ctx, cx + side * 210 - 14, y + 10, 28, 24, 5);
    ctx.fill();
    ctx.fillStyle = t.trim;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(t.short, cx + side * 210, y + 22.5);
    ctx.fillStyle = '#e9eef8';
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.textAlign = team === 0 ? 'right' : 'left';
    ctx.fillText(t.name, cx + side * 56, y + 22);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${match.score[0]}  –  ${match.score[1]}`, cx, y + 23);

  // The clock, beside the board.
  ctx.fillStyle = 'rgba(8,12,22,0.86)';
  roundRect(ctx, cx + 260, y + 6, 92, 32, 8);
  ctx.fill();
  ctx.fillStyle = '#fff36b';
  ctx.font = 'bold 18px ui-monospace, Menlo, monospace';
  const minutes = clockMinutes(match);
  ctx.fillText(`${String(minutes).padStart(2, '0')}'`, cx + 290, y + 22);
  ctx.fillStyle = '#9fb0cc';
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillText(match.half === 1 ? '1ST' : '2ND', cx + 330, y + 22);

  // Possession, under the board.
  const [home, away] = possessionShare(match);
  const bw = 220;
  ctx.fillStyle = TEAMS[0].kit;
  ctx.fillRect(cx - bw / 2, y + 48, (bw * home) / 100, 4);
  ctx.fillStyle = TEAMS[1].kit;
  ctx.fillRect(cx - bw / 2 + (bw * home) / 100, y + 48, (bw * away) / 100, 4);
}

/** The shot power meter beside the scoreboard while the person charges a shot. */
export function drawPowerMeter(ctx, power) {
  const x = VIEW.width / 2 - 360;
  const y = 18;
  ctx.fillStyle = 'rgba(8,12,22,0.86)';
  roundRect(ctx, x - 6, y - 4, 112, 30, 8);
  ctx.fill();
  const grad = ctx.createLinearGradient(x, 0, x + 100, 0);
  grad.addColorStop(0, '#7ef0b0');
  grad.addColorStop(0.65, '#ffe066');
  grad.addColorStop(1, '#ff6a4d');
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x, y + 8, 100, 10);
  ctx.fillStyle = grad;
  ctx.fillRect(x, y + 8, 100 * power, 10);
  ctx.fillStyle = '#e9eef8';
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SHOT POWER', x, y + 3);
}

export function drawBanner(ctx, banner, team) {
  if (!banner) return;
  const t = 1 - banner.t / banner.total;
  const scale = banner.text === 'GOAL!' ? 1 + Math.sin(Math.min(1, t * 4) * Math.PI) * 0.25 : 1;
  ctx.save();
  ctx.translate(VIEW.width / 2, VIEW.height / 2 - 40);
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const big = banner.text === 'GOAL!';
  ctx.font = big ? '900 96px system-ui, sans-serif' : '800 40px system-ui, sans-serif';
  ctx.lineWidth = big ? 10 : 6;
  ctx.strokeStyle = 'rgba(8,12,22,0.85)';
  ctx.strokeText(banner.text, 0, 0);
  ctx.fillStyle = big ? TEAMS[team].kit : '#ffffff';
  ctx.fillText(banner.text, 0, 0);
  ctx.restore();
}

/** The last few match events, bottom left. */
export function drawTicker(ctx, match) {
  const recent = match.events.slice(-3);
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  recent.forEach((e, i) => {
    const y = VIEW.height - 86 + i * 20;
    const text = `${e.minute}'  ${e.text}`;
    const w = ctx.measureText(text).width + 16;
    ctx.fillStyle = 'rgba(8,12,22,0.75)';
    roundRect(ctx, 150, y - 9, w, 18, 6);
    ctx.fill();
    ctx.fillStyle = '#e9eef8';
    ctx.fillText(text, 158, y);
  });
}

/** The name of the player the person controls, top left. */
export function drawControlledName(ctx, player) {
  if (!player) return;
  ctx.fillStyle = 'rgba(8,12,22,0.8)';
  roundRect(ctx, 12, 14, 128, 34, 8);
  ctx.fill();
  ctx.fillStyle = TEAMS[player.team].kit;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`#${player.number} ${player.name.toUpperCase()}`, 22, 25);
  ctx.fillStyle = '#9fb0cc';
  ctx.font = '600 9px system-ui, sans-serif';
  ctx.fillText(`STAMINA ${Math.round(player.stamina * 100)}%`, 22, 39);
}

export { roundRect };
