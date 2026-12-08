// The crowd: the kampung turns out under umbrellas. Herons supporters stand along the left,
// Kites along the right, neighbours along the top and bottom fences. Seen from above a crowd in
// the rain is a field of umbrellas, so that is what is drawn: canopies in club colours (and the
// odd black or striped one) with their ribs, and bare heads in plastic ponchos between them.
// They sway with the game; when their side scores the umbrellas pump and spin, phones flash and
// two flares go up, while the beaten side goes quiet and dark.
import { TEAMS, VIEW } from './config.js';
import { createRandom } from './random.js';
import { FIELD } from './pitch.js';

const NEUTRAL_UMBRELLAS = ['#1c1d24', '#2b2f3a', '#6b2a3c', '#e6dcc4', '#3b5e3a'];
const PONCHOS = ['rgba(120,200,255,0.55)', 'rgba(255,230,120,0.55)', 'rgba(255,140,170,0.5)', 'rgba(200,255,200,0.45)'];
const SKIN = ['#e9bf98', '#c68d5f', '#8d5a3b', '#d9a274'];

export function createCrowd() {
  const rng = createRandom(2026);
  const fans = [];
  const add = (x0, y0, x1, y1, density, teamOf) => {
    const area = (x1 - x0) * (y1 - y0);
    const n = Math.round(area * density);
    for (let i = 0; i < n; i += 1) {
      const x = rng.range(x0, x1);
      const y = rng.range(y0, y1);
      const team = teamOf(x);
      const umbrella = rng.chance(0.62);
      const palette = TEAMS[team].crowd;
      fans.push({
        x,
        y,
        team,
        umbrella,
        r: umbrella ? rng.range(8, 11.5) : rng.range(3.4, 4.2),
        color: umbrella ? (rng.chance(0.75) ? palette[Math.floor(rng.next() * 2)] : NEUTRAL_UMBRELLAS[Math.floor(rng.next() * NEUTRAL_UMBRELLAS.length)]) : PONCHOS[Math.floor(rng.next() * PONCHOS.length)],
        stripe: umbrella && rng.chance(0.3) ? palette[2] : null,
        skin: SKIN[Math.floor(rng.next() * SKIN.length)],
        ribs: 8,
        spin: rng.range(0, Math.PI),
        phase: rng.range(0, Math.PI * 2),
      });
    }
  };
  const byHalf = (x) => (x < VIEW.width / 2 ? 0 : 1);
  // Behind each goal, the clubs' own ends.
  add(6, FIELD.y0 - 2, FIELD.x0 - 14, FIELD.y1 + 2, 0.0062, () => 0);
  add(FIELD.x1 + 14, FIELD.y0 - 2, VIEW.width - 6, FIELD.y1 + 2, 0.0062, () => 1);
  // Along the top fence, either side of the scoreboard, and the bottom, either side of the banner.
  add(FIELD.x0, 44, 372, 58, 0.006, byHalf);
  add(906, 44, FIELD.x1, 58, 0.006, byHalf);
  add(FIELD.x0 + 10, FIELD.y1 + 10, 398, VIEW.height + 2, 0.006, byHalf);
  add(882, FIELD.y1 + 10, 1162, VIEW.height + 2, 0.006, byHalf);
  fans.sort((a, b) => a.y - b.y);
  // Flares by the corners of each goal, lit by whoever scores at that end.
  const flares = [
    { side: 0, x: 44, y: FIELD.y0 + 80 },
    { side: 0, x: 58, y: FIELD.y1 - 200 },
    { side: 1, x: VIEW.width - 44, y: FIELD.y0 + 80 },
    { side: 1, x: VIEW.width - 58, y: FIELD.y1 - 200 },
  ];
  return { fans, flares };
}

function drawUmbrella(ctx, fan, scale, spin) {
  const r = fan.r * scale;
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.arc(fan.x + 2, fan.y + 3, r, 0, Math.PI * 2);
  ctx.fill();
  // The canopy as eight panels, alternate ones striped when the umbrella has a second colour.
  for (let i = 0; i < fan.ribs; i += 1) {
    const a0 = spin + (i / fan.ribs) * Math.PI * 2;
    const a1 = a0 + (Math.PI * 2) / fan.ribs;
    ctx.fillStyle = fan.stripe && i % 2 ? fan.stripe : fan.color;
    ctx.beginPath();
    ctx.moveTo(fan.x, fan.y);
    ctx.lineTo(fan.x + Math.cos(a0) * r, fan.y + Math.sin(a0) * r);
    ctx.lineTo(fan.x + Math.cos(a1) * r, fan.y + Math.sin(a1) * r);
    ctx.closePath();
    ctx.fill();
  }
  // Ribs and the shine of the wet canopy.
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let i = 0; i < fan.ribs; i += 1) {
    const a = spin + (i / fan.ribs) * Math.PI * 2;
    ctx.moveTo(fan.x, fan.y);
    ctx.lineTo(fan.x + Math.cos(a) * r, fan.y + Math.sin(a) * r);
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.ellipse(fan.x - r * 0.3, fan.y - r * 0.35, r * 0.4, r * 0.18, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(fan.x, fan.y, 1.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawPonchoFan(ctx, fan, jump, arms) {
  const y = fan.y - jump;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.arc(fan.x + 1.5, fan.y + 2.5, fan.r + 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = fan.color;
  ctx.beginPath();
  ctx.ellipse(fan.x, y, fan.r + 2.4, fan.r + 1.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = fan.skin;
  ctx.beginPath();
  ctx.arc(fan.x, y - 0.5, fan.r * 0.62, 0, Math.PI * 2);
  ctx.fill();
  if (arms) {
    ctx.fillStyle = fan.skin;
    ctx.beginPath();
    ctx.arc(fan.x - fan.r - 2, y - 4 - jump * 0.3, 1.6, 0, Math.PI * 2);
    ctx.arc(fan.x + fan.r + 2, y - 4 - jump * 0.3, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFlare(ctx, flare, t) {
  // Smoke drifts off with the rain; the core burns pink-red.
  for (let i = 0; i < 9; i += 1) {
    const age = (t * 0.9 + i / 9) % 1;
    const x = flare.x + Math.sin(i * 2.1) * 6 + age * 26 * (flare.x < VIEW.width / 2 ? 1 : -1);
    const y = flare.y - age * 46;
    ctx.fillStyle = `rgba(255,120,140,${0.28 * (1 - age)})`;
    ctx.beginPath();
    ctx.arc(x, y, 6 + age * 18, 0, Math.PI * 2);
    ctx.fill();
  }
  const g = ctx.createRadialGradient(flare.x, flare.y, 0, flare.x, flare.y, 46);
  g.addColorStop(0, 'rgba(255,240,230,0.95)');
  g.addColorStop(0.15, 'rgba(255,70,80,0.75)');
  g.addColorStop(1, 'rgba(255,40,60,0)');
  ctx.fillStyle = g;
  ctx.fillRect(flare.x - 46, flare.y - 46, 92, 92);
}

/**
 * Draws the fans. excitement (0..1) sets the sway; roar (0..1) and roarTeam make that side
 * celebrate; goalTime is the seconds since a goal (or null), which darkens the beaten side and
 * lights the flares.
 */
export function drawCrowd(ctx, crowd, time, excitement, roar, roarTeam, goalTime = null) {
  for (const fan of crowd.fans) {
    const cheering = roar > 0.05 && fan.team === roarTeam;
    const sway = Math.sin(time * 2.2 + fan.phase) * 0.06 * excitement;
    if (fan.umbrella) {
      const pump = cheering ? 1 + Math.abs(Math.sin(time * 9 + fan.phase)) * 0.18 * roar : 1;
      const spin = fan.spin + sway + (cheering ? time * 6 * roar : 0);
      drawUmbrella(ctx, fan, pump, spin);
    } else {
      const jump = cheering ? Math.abs(Math.sin(time * 11 + fan.phase)) * 5 * roar : Math.sin(time * 2.2 + fan.phase) * 0.8 * excitement;
      drawPonchoFan(ctx, fan, jump, cheering);
    }
  }
  if (goalTime !== null) {
    // The beaten end goes dark and still.
    const k = Math.min(1, goalTime / 0.4);
    const dim = 0.3 * (1 - (1 - k) ** 3);
    ctx.fillStyle = `rgba(4,6,12,${dim})`;
    if (roarTeam === 0) ctx.fillRect(FIELD.x1 + 8, 0, VIEW.width - FIELD.x1, VIEW.height);
    else ctx.fillRect(0, 0, FIELD.x0 - 8, VIEW.height);
    const side = roarTeam === 0 ? 1 : 0;
    for (const flare of crowd.flares) if (flare.side === side) drawFlare(ctx, flare, goalTime);
  }
  // Phones held up, flashing, on the scoring side.
  if (roar > 0.3) {
    for (let i = 0; i < 30; i += 1) {
      const fan = crowd.fans[(Math.floor(time * 37) * 13 + i * 97) % crowd.fans.length];
      if (fan.team !== roarTeam) continue;
      ctx.fillStyle = `rgba(255,255,240,${0.5 + 0.5 * roar})`;
      ctx.beginPath();
      ctx.arc(fan.x, fan.y - 3, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
