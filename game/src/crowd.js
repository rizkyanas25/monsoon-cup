// The crowd: a few thousand fans in the stands around the pitch, Herons supporters on the left,
// Kites on the right. They sway with the excitement, jump and wave scarves when their side
// scores, and flash cameras when the ball crosses the line.
import { PITCH, TEAMS, VIEW } from './config.js';
import { createRandom } from './random.js';
import { toScreenX, toScreenY } from './pitch.js';

export function createCrowd() {
  const rng = createRandom(2026);
  const fans = [];
  const addBlock = (x0, y0, x1, y1, step) => {
    for (let y = y0; y < y1; y += step) {
      for (let x = x0; x < x1; x += step) {
        if (rng.chance(0.1)) continue;
        const team = x + rng.range(-160, 160) < VIEW.width / 2 ? 0 : 1;
        const palette = TEAMS[team].crowd;
        fans.push({
          x: x + rng.range(-1.5, 1.5),
          y: y + rng.range(-1.5, 1.5),
          team,
          color: palette[Math.floor(rng.next() * palette.length)],
          skin: ['#f1c9a5', '#c68d5f', '#8d5a3b', '#e0ac7d'][Math.floor(rng.next() * 4)],
          phase: rng.range(0, Math.PI * 2),
          scarf: rng.chance(0.18),
        });
      }
    }
  };
  const left = toScreenX(-6);
  const right = toScreenX(PITCH.length + 6);
  addBlock(left, 6, right, toScreenY(-6.6), 7);
  addBlock(left, toScreenY(PITCH.width + 7), right, VIEW.height + 4, 7);
  addBlock(4, toScreenY(-4), toScreenX(-5.5), toScreenY(PITCH.width + 4), 7);
  addBlock(toScreenX(PITCH.length + 5.5), toScreenY(-4), VIEW.width - 2, toScreenY(PITCH.width + 4), 7);
  return { fans, flashes: [] };
}

/**
 * Draws the fans. excitement (0..1) sets how much they sway; roar (0..1) and roarTeam make one
 * side's supporters jump; time drives the motion.
 */
export function drawCrowd(ctx, crowd, time, excitement, roar, roarTeam) {
  for (const fan of crowd.fans) {
    const cheering = roar > 0.05 && fan.team === roarTeam;
    const bob = cheering
      ? Math.abs(Math.sin(time * 11 + fan.phase)) * 4 * roar
      : Math.sin(time * 2.2 + fan.phase) * 0.9 * excitement;
    const y = fan.y - bob;
    ctx.fillStyle = fan.color;
    ctx.fillRect(fan.x - 2.5, y - 1, 5, 4);
    ctx.fillStyle = fan.skin;
    ctx.fillRect(fan.x - 1.5, y - 4, 3, 3);
    if (cheering || (fan.scarf && excitement > 0.6)) {
      ctx.fillStyle = TEAMS[fan.team].crowd[0];
      const wave = Math.sin(time * 9 + fan.phase) * 3;
      ctx.fillRect(fan.x - 3 + wave, y - 8, 6, 2);
    }
  }
  // Camera flashes after a goal.
  if (roar > 0.3) {
    for (let i = 0; i < 26; i += 1) {
      const fan = crowd.fans[(Math.floor(time * 37) * 13 + i * 97) % crowd.fans.length];
      if (fan.team !== roarTeam) continue;
      ctx.fillStyle = `rgba(255,255,240,${0.5 + 0.5 * roar})`;
      ctx.beginPath();
      ctx.arc(fan.x, fan.y - 3, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
