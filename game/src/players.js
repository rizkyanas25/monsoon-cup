// Players: their bodies, movement and stamina, and the three things a player does with the ball:
// dribble it, pass it and shoot it. Both the person's input and the computer's AI call these.
import { BALL, FORMATION, PASS, PITCH, PLAYER, SHOT, TEAMS } from './config.js';
import { FORMATIONS } from './tactics.js';
import { kickBall } from './ball.js';
import { clamp, dist, normalize } from './vec.js';

/** A team's direction of attack: +1 toward the right goal, -1 toward the left. */
export const attackDir = (team) => (team === 0 ? 1 : -1);

/** The goal a team shoots at, as its centre point. */
export function targetGoal(team) {
  return { x: team === 0 ? PITCH.length : 0, y: PITCH.width / 2 };
}

export function ownGoal(team) {
  return { x: team === 0 ? 0 : PITCH.length, y: PITCH.width / 2 };
}

/** A formation spot turned into pitch metres for this team. */
export function homeSpot(team, slot, formationKey = '4-3-3') {
  const slots = FORMATIONS[formationKey] ?? FORMATION;
  const spot = slots[slot] ?? slots[0];
  const x = team === 0 ? spot.x * PITCH.length : (1 - spot.x) * PITCH.length;
  return { x, y: spot.y * PITCH.width };
}

export function createPlayers() {
  const players = [];
  for (let team = 0; team < 2; team += 1) {
    for (let slot = 0; slot < FORMATION.length; slot += 1) {
      const home = homeSpot(team, slot);
      players.push({
        id: players.length,
        team,
        slot,
        role: FORMATION[slot].role,
        number: FORMATION[slot].number,
        name: TEAMS[team].players[slot],
        x: home.x,
        y: home.y,
        vx: 0,
        vy: 0,
        faceX: attackDir(team),
        faceY: 0,
        stamina: 1,
        sprinting: false,
        slideTime: 0,
        slideCooldown: 0,
        stunned: 0,
        kickCooldown: 0,
        holding: 0,
        think: 0,
        stride: 0,
        celebrating: 0,
      });
    }
  }
  return players;
}

/** Top speed now: sprinting is faster, a tired player is slower. */
export function topSpeed(player, scale = 1) {
  const base = player.sprinting && player.stamina > 0.02 ? PLAYER.sprintSpeed : PLAYER.jogSpeed;
  const tired = player.stamina < PLAYER.tiredBelow ? 0.82 + 0.18 * (player.stamina / PLAYER.tiredBelow) : 1;
  return base * tired * scale;
}

/**
 * Steers a player toward a wanted velocity (wx, wy) in metres per second, limited by its
 * acceleration, and spends or recovers stamina.
 */
export function steerPlayer(player, wx, wy, dt) {
  if (player.stunned > 0) {
    player.stunned -= dt;
    wx = 0;
    wy = 0;
  }
  if (player.slideTime > 0) {
    player.slideTime -= dt;
  } else {
    const dvx = wx - player.vx;
    const dvy = wy - player.vy;
    const dv = Math.hypot(dvx, dvy);
    const maxDv = PLAYER.accel * dt;
    const k = dv > maxDv ? maxDv / dv : 1;
    player.vx += dvx * k;
    player.vy += dvy * k;
  }
  player.slideCooldown = Math.max(0, player.slideCooldown - dt);
  player.kickCooldown = Math.max(0, player.kickCooldown - dt);
  player.celebrating = Math.max(0, player.celebrating - dt);

  player.x = clamp(player.x + player.vx * dt, -3, PITCH.length + 3);
  player.y = clamp(player.y + player.vy * dt, -2, PITCH.width + 2);
  const speed = Math.hypot(player.vx, player.vy);
  if (speed > 0.4) {
    player.faceX = player.vx / speed;
    player.faceY = player.vy / speed;
  }
  player.stride += speed * dt;
  if (player.sprinting && speed > PLAYER.jogSpeed * 0.9) player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * dt);
  else player.stamina = Math.min(1, player.stamina + PLAYER.staminaRegen * dt * (speed < 2 ? 1.6 : 1));
}

/** Keeps the ball at the owner's feet, a little ahead in the direction it runs. */
export function carryBall(ball, owner) {
  const speed = Math.hypot(owner.vx, owner.vy);
  const reach = BALL.dribbleOffset + Math.min(0.5, speed * 0.04);
  // Where the ball was before this carry, so stepBall can tell when a dribble crosses a line.
  ball.carriedFrom = ball.x;
  if (owner.role === 'keeper') {
    // A keeper with the ball in hand stays in front of the line: never carried back into the net.
    const limit = 0.4 + reach;
    if (owner.x < limit || owner.x > PITCH.length - limit) {
      owner.x = clamp(owner.x, limit, PITCH.length - limit);
      owner.vx = 0;
    }
  }
  ball.x = owner.x + owner.faceX * reach;
  ball.y = owner.y + owner.faceY * reach;
  ball.z = 0;
  ball.vx = owner.vx;
  ball.vy = owner.vy;
  ball.vz = 0;
}

/**
 * A keeper with the ball in hand inside their own box: by the laws of the game nobody may
 * challenge them there, so they get room to look up and play it.
 */
export function keeperInHands(player, ball) {
  if (!player || player.role !== 'keeper' || ball.owner !== player || !player.inHands) return false;
  // Six seconds, as the laws allow; hold it longer and the protection is gone.
  if ((player.heldFor ?? 0) > 6) return false;
  const fromLine = player.team === 0 ? player.x : PITCH.length - player.x;
  return fromLine < PITCH.boxDepth && Math.abs(player.y - PITCH.width / 2) < PITCH.boxWidth / 2;
}

/**
 * Is the free ball within this player's reach? Any loose ball counts, a teammate's pass or the
 * other side's: on the ground within a stretched leg, up to the chest a little closer. How fast it
 * comes decides only how the touch goes (see firstTouch), never whether it passes through them.
 */
export function canControl(player, ball) {
  if (ball.owner !== null || player.stunned > 0 || player.kickCooldown > 0) return false;
  if (ball.z > BALL.chestHeight) return false;
  let reach = player.role === 'keeper' ? BALL.receiveReach + 0.4 : BALL.receiveReach;
  if (ball.z > BALL.controlMaxHeight) reach *= 0.75;
  return dist(player, ball) <= reach;
}

/**
 * The chance a player kills the ball dead with the first touch: certain up to a clean-touch speed,
 * falling to a sliver for the hardest-struck balls. Keepers use their hands.
 */
export function firstTouchChance(player, ball) {
  if (player.role === 'keeper') return 1;
  const rel = Math.hypot(ball.vx - player.vx, ball.vy - player.vy);
  if (rel <= BALL.cleanTouchSpeed) return 1;
  return clamp(1 - (rel - BALL.cleanTouchSpeed) / (BALL.hardestTouchSpeed - BALL.cleanTouchSpeed), 0.12, 1);
}

/**
 * A ground or lofted pass from the owner to a point: the speed is chosen so the ball arrives with
 * some pace left, and a lob gets lift to clear the players between.
 */
export function passTo(ball, player, tx, ty, lofted = false) {
  const d = Math.hypot(tx - ball.x, ty - ball.y);
  if (lofted) {
    const flight = clamp(d / 22, 0.6, 1.6);
    const speed = clamp(d / flight, PASS.minSpeed, PASS.maxSpeed + 4);
    kickBall(ball, tx - ball.x, ty - ball.y, speed * 0.9, PASS.lobLift * flight * 0.55);
  } else {
    const speed = clamp(Math.sqrt(2 * 5.2 * d) * 1.12 + 2, PASS.minSpeed, PASS.maxSpeed);
    kickBall(ball, tx - ball.x, ty - ball.y, speed, 0);
  }
  ball.lastTouch = player;
  player.kickCooldown = 0.3;
}

/**
 * A shot at the goal the player attacks. power is 0..1 from how long the button was held; aimY
 * shifts the aim across the goal mouth in metres; a full charge rises, an overcharge sails.
 */
export function shootAt(ball, player, power, aimY, curl = 0, powerBonus = 0) {
  const goal = targetGoal(player.team);
  const tx = goal.x;
  const ty = clamp(goal.y + aimY, goal.y - PITCH.goalWidth / 2 - 1, goal.y + PITCH.goalWidth / 2 + 1);
  const p = clamp(power + powerBonus, 0, 1.15);
  const speed = SHOT.minSpeed + (SHOT.maxSpeed - SHOT.minSpeed) * p;
  const lift = SHOT.minLift + (SHOT.maxLift - SHOT.minLift) * Math.min(1, p) * Math.min(1, p);
  kickBall(ball, tx - ball.x, ty - ball.y, speed, lift, curl);
  ball.lastTouch = player;
  player.kickCooldown = PLAYER.kickCooldown;
  return { tx, ty, speed };
}

/** Starts a sliding tackle in the facing direction. */
export function startSlide(player) {
  if (player.slideCooldown > 0 || player.slideTime > 0 || player.stunned > 0) return false;
  const face = normalize(player.faceX, player.faceY);
  player.vx = face.x * PLAYER.slideSpeed;
  player.vy = face.y * PLAYER.slideSpeed;
  player.slideTime = PLAYER.slideTime;
  player.slideCooldown = PLAYER.slideCooldown;
  player.stamina = Math.max(0, player.stamina - 0.06);
  return true;
}

/** Keeps two players from standing inside each other. */
export function separatePlayers(players) {
  const minD = PLAYER.radius * 2;
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0 && d < minD) {
        // The player on the ball holds their ground: whoever bumps into them gives way.
        const overlap = minD - d;
        const shareA = a.onBall ? 0.15 : b.onBall ? 0.85 : 0.5;
        a.x -= (dx / d) * overlap * shareA;
        a.y -= (dy / d) * overlap * shareA;
        b.x += (dx / d) * overlap * (1 - shareA);
        b.y += (dy / d) * overlap * (1 - shareA);
      }
    }
  }
}
