// The computer's football brain. Every player the person does not steer asks it what to do each
// step: keepers guard the line, the nearest defender presses, a second covers, the rest hold a
// shape that slides with the ball, and the player on the ball weighs a shot, a pass or a dribble.
import { GOALKEEPER, PITCH, PLAYER } from './config.js';
import { ballAt, ballSpeed } from './ball.js';
import { attackDir, keeperInHands, ownGoal, passTo, shootAt, targetGoal, topSpeed } from './players.js';
import { MENTALITIES, applyTacticalLine, consumeFlowShotBonus, tacticalHomeSpot } from './tactics.js';
import { clamp, dirTo, dist, distToSegment, lerp } from './vec.js';

/** Seconds a player needs to reach a point at its top speed. */
function timeToReach(player, point) {
  return dist(player, point) / Math.max(1, topSpeed(player));
}

/** For a free ball: where each player can first meet it, and how soon. */
function interceptFor(player, ball) {
  if (ballSpeed(ball) < 0.5) return { point: { x: ball.x, y: ball.y }, t: timeToReach(player, ball) };
  for (let t = 0.1; t <= 2.5; t += 0.1) {
    const p = ballAt(ball, t);
    if (timeToReach(player, p) <= t) return { point: p, t };
  }
  const p = ballAt(ball, 2.5);
  return { point: p, t: timeToReach(player, p) };
}

/** Which players chase the ball this step: for each team, the one who meets it soonest. */
export function chooseChasers(match) {
  const chasers = [null, null];
  const covers = [null, null];
  const ball = match.ball;
  for (let team = 0; team < 2; team += 1) {
    let best = null;
    let bestT = Infinity;
    let second = null;
    let secondT = Infinity;
    for (const p of match.players) {
      if (p.team !== team || p.role === 'keeper') continue;
      const target = ball.owner !== null ? ball.owner : ball;
      const t = ball.owner !== null ? timeToReach(p, target) : interceptFor(p, ball).t;
      if (t < bestT) {
        second = best;
        secondT = bestT;
        best = p;
        bestT = t;
      } else if (t < secondT) {
        second = p;
        secondT = t;
      }
    }
    chasers[team] = best;
    covers[team] = second;
  }
  return { chasers, covers };
}

/** How open a pass lane is: the nearest opponent's distance to the line from ball to target. */
function laneOpenness(match, from, to, team) {
  let nearest = Infinity;
  for (const p of match.players) {
    if (p.team === team) continue;
    nearest = Math.min(nearest, distToSegment(p, from, to));
  }
  return nearest;
}

function nearestOpponentDist(match, player) {
  let nearest = Infinity;
  for (const p of match.players) if (p.team !== player.team) nearest = Math.min(nearest, dist(p, player));
  return nearest;
}

/** The best teammate to pass to right now, with a score; null when no pass is worth it. */
export function bestPass(match, owner, preferDir = null) {
  const dir = attackDir(owner.team);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of match.players) {
    if (mate.team !== owner.team || mate === owner) continue;
    const d = dist(owner, mate);
    if (d < 4 || d > 42) continue;
    const lead = { x: mate.x + mate.vx * 0.45, y: mate.y + mate.vy * 0.45 };
    const open = laneOpenness(match, owner, lead, owner.team);
    const progress = (lead.x - owner.x) * dir;
    const space = nearestOpponentDist(match, mate);
    let score = progress * 0.9 + Math.min(open, 6) * 3 + Math.min(space, 8) * 1.4 - d * 0.15;
    if (mate.role === 'keeper') score -= 25;
    if (preferDir) {
      const along = ((mate.x - owner.x) * preferDir.x + (mate.y - owner.y) * preferDir.y) / d;
      score += along * 14;
    }
    if (open < 1.4) score -= 30;
    if (score > bestScore) {
      bestScore = score;
      best = { mate, lead, score, lofted: open < 2.2 && d > 16 };
    }
  }
  return best;
}

/** How good a shot is from here: distance, angle to the goal mouth and the keeper's cover. */
function shotQuality(match, owner, range) {
  const goal = targetGoal(owner.team);
  const d = dist(owner, goal);
  if (d > range) return 0;
  const angle = Math.abs(owner.y - goal.y) / Math.max(1, Math.abs(owner.x - goal.x));
  const blocked = laneOpenness(match, owner, goal, owner.team) < 1.2 ? 0.45 : 1;
  return clamp(1 - d / range, 0, 1) * clamp(1.3 - angle, 0.15, 1) * blocked;
}

/** The decision of the player on the ball, re-made every reaction interval. */
function decideOnBall(match, owner, level) {
  const rng = match.rng;
  const quality = shotQuality(match, owner, level.shootRange);
  const pressure = nearestOpponentDist(match, owner);
  // Through on goal, a striker shoots rather than trying to walk it past the keeper.
  const goalAhead = targetGoal(owner.team);
  const closeIn = dist(owner, goalAhead) < 9 && Math.abs(owner.y - goalAhead.y) < PITCH.boxWidth / 2;
  if (closeIn || quality > 0.34 || (quality > 0.2 && pressure < 2.5)) {
    const keeper = match.players.find((p) => p.team !== owner.team && p.role === 'keeper');
    const goal = targetGoal(owner.team);
    const far = keeper && keeper.y < goal.y ? 1 : -1;
    const aim = far * rng.range(1.6, PITCH.goalWidth / 2 - 0.6);
    const flowBonus = consumeFlowShotBonus(match, owner);
    const curl = flowBonus > 0 ? far * 4.8 : rng.range(-3, 3);
    shootAt(match.ball, owner, rng.range(0.45, 0.88), aim, curl, flowBonus);
    match.onShot(owner, flowBonus > 0);
    return;
  }
  const pass = bestPass(match, owner);
  const wantPass = pressure < 2.6 ? 0.85 : pressure < 5 ? 0.25 : 0.06;
  if (pass && pass.score > 8 && rng.chance(wantPass)) {
    passTo(match.ball, owner, pass.lead.x, pass.lead.y, pass.lofted);
    match.onPass(owner);
  }
}

/** Where a player stands in the team's shape, given who has the ball and where it is. */
function shapeSpot(match, player) {
  const ball = match.ball;
  const home = tacticalHomeSpot(match, player);
  const dir = attackDir(player.team);
  const owner = ball.owner;
  const attacking = owner !== null ? owner.team === player.team : match.lastPossession === player.team;
  const push = attacking ? 0.22 : -0.04;
  let x = home.x + dir * push * PITCH.length + (ball.x - PITCH.length / 2) * (attacking ? 0.42 : 0.48);
  let y = lerp(home.y, ball.y, player.role === 'back' ? 0.2 : 0.3);
  if (!attacking) {
    // Defenders stay goal-side of the ball.
    const goalSide = player.team === 0 ? Math.min(x, ball.x - 2) : Math.max(x, ball.x + 2);
    x = player.role === 'back' || player.role === 'mid' ? goalSide : x;
  } else if (player.role === 'striker' || player.role === 'wing') {
    // Runners stretch the line and drift into space ahead.
    x += dir * 5.5 * Math.sin(match.time * 0.4 + player.slot);
  }
  return applyTacticalLine(match, player, { x: clamp(x, 3, PITCH.length - 3), y: clamp(y, 3, PITCH.width - 3) }, attacking);
}

/** The keeper: hold a spot on the line between ball and goal, come out for loose balls, save shots. */
function keeperIntent(match, keeper) {
  const ball = match.ball;
  const goal = ownGoal(keeper.team);
  const dir = attackDir(keeper.team);
  const toBall = dirTo(goal, ball);
  const depth = clamp(dist(goal, ball) * 0.12, 1, 4.5);
  let spot = { x: goal.x + toBall.x * depth, y: goal.y + toBall.y * depth };
  spot.y = clamp(spot.y, goal.y - PITCH.goalWidth / 2 - 0.5, goal.y + PITCH.goalWidth / 2 + 0.5);
  let sprint = false;

  const headingIn = ball.owner === null && ball.vx * -dir > 6;
  if (headingIn) {
    // Read the shot: where it crosses the keeper's line.
    const tCross = (spot.x - ball.x) / (ball.vx || 1e-6);
    if (tCross > 0 && tCross < 1.6) {
      spot = { x: spot.x, y: clamp(ball.y + ball.vy * tCross, goal.y - PITCH.goalWidth / 2 - 1, goal.y + PITCH.goalWidth / 2 + 1) };
      sprint = true;
    }
  } else if (ball.owner === null && ballSpeed(ball) < 9) {
    const inBox = Math.abs(ball.x - goal.x) < PITCH.boxDepth && Math.abs(ball.y - goal.y) < PITCH.boxWidth / 2;
    if (inBox) {
      spot = { x: ball.x, y: ball.y };
      sprint = true;
    }
  }
  const d = dist(keeper, spot);
  const speed = sprint ? GOALKEEPER.diveSpeed : PLAYER.jogSpeed;
  const v = d > 0.15 ? Math.min(speed, d * 6) : 0;
  const u = dirTo(keeper, spot);
  return { wx: u.x * v, wy: u.y * v, sprint };
}

/**
 * The AI's wish for one player this step: a velocity and whether to sprint. A player on the ball
 * also decides to shoot or pass, at most once per reaction interval.
 */
export function aiIntent(match, player, roles, dt) {
  const level = match.level;
  const ball = match.ball;
  if (player.role === 'keeper') {
    if (ball.owner === player) return keeperDistribute(match, player, dt);
    return keeperIntent(match, player);
  }

  if (ball.owner === player) {
    player.think -= dt;
    if (player.think <= 0) {
      player.think = level.reaction;
      decideOnBall(match, player, level);
    }
    if (ball.owner !== player) return { wx: player.vx, wy: player.vy, sprint: false };
    // Dribble at the goal, bending away from the nearest opponent.
    const goal = targetGoal(player.team);
    let u = dirTo(player, { x: goal.x, y: lerp(player.y, goal.y, 0.5) });
    let threat = null;
    let threatD = Infinity;
    for (const p of match.players) {
      if (p.team === player.team) continue;
      const d = dist(p, player);
      if (d < threatD) {
        threatD = d;
        threat = p;
      }
    }
    if (threat && threatD < 6) {
      // A defender in the way is gone round, not backed away from: step across their line,
      // to whichever side is already open, and keep going forward.
      const toThreat = dirTo(player, threat);
      const ahead = toThreat.x * u.x + toThreat.y * u.y;
      if (ahead > 0.3) {
        let sx = -u.y;
        let sy = u.x;
        if (sx * toThreat.x + sy * toThreat.y > 0) {
          sx = -sx;
          sy = -sy;
        }
        const k = clamp((6 - threatD) / 4, 0, 1) * 1.1;
        u = dirTo({ x: 0, y: 0 }, { x: u.x + sx * k, y: u.y + sy * k });
      } else {
        const away = dirTo(threat, player);
        u = dirTo({ x: 0, y: 0 }, { x: u.x + away.x * 0.4, y: u.y + away.y * 0.4 });
      }
    }
    // Keep the ball in play: the lines push back harder the closer the dribble gets to them,
    // so dodging a defender never carries it over the touchline or past the goal line.
    const margin = 4;
    const push = (gap) => clamp(1 - gap / margin, 0, 1) * 1.6;
    let px = 0;
    let py = push(player.y) - push(PITCH.width - player.y);
    const mouth = Math.abs(player.y - PITCH.width / 2) < PITCH.goalWidth / 2;
    if (!mouth) px = push(player.x) - push(PITCH.length - player.x);
    if (px || py) u = dirTo({ x: 0, y: 0 }, { x: u.x + px, y: u.y + py });
    const s = topSpeed(player, level.speedScale) * 0.92;
    return { wx: u.x * s, wy: u.y * s, sprint: threatD < 4 && player.stamina > 0.35 };
  }

  const chaser = roles.chasers[player.team];
  const cover = roles.covers[player.team];
  const opponentsHave = ball.owner !== null && ball.owner.team !== player.team;
  const free = ball.owner === null;

  // The other side's keeper has it in hand: back off to give them room, as the laws require,
  // and wait in shape for the kick.
  if (opponentsHave && keeperInHands(ball.owner, ball)) {
    const keeper = ball.owner;
    const d = dist(player, keeper);
    if (d < 9) {
      const away = d > 0.1 ? dirTo(keeper, player) : { x: attackDir(keeper.team), y: 0 };
      const out = { x: keeper.x + away.x * 10, y: keeper.y + away.y * 10 };
      const v = dirTo(player, out);
      const s = topSpeed(player, level.speedScale) * 0.8;
      return { wx: v.x * s, wy: v.y * s, sprint: false };
    }
  }
  if (player === chaser && (free || opponentsHave)) {
    // On a free ball, meet it. Against a carrier, go for the ball at their feet, from the
    // goal side: a defender challenges the ball instead of running through the man.
    let target;
    if (free) target = interceptFor(player, ball).point;
    else {
      const back = dirTo(ball, ownGoal(player.team));
      target = { x: ball.x + back.x * 0.5, y: ball.y + back.y * 0.5 };
    }
    const u = dirTo(player, target);
    const pressScale = MENTALITIES[match.tactics?.[player.team]?.mentality ?? 'balanced']?.pressScale ?? 1;
    const s = topSpeed(player, level.speedScale * (opponentsHave ? level.press * pressScale : 1));
    return { wx: u.x * s, wy: u.y * s, sprint: player.stamina > 0.2 };
  }
  if (player === cover && opponentsHave) {
    // Cover: stand between the ball and our goal, a few metres off.
    const goal = ownGoal(player.team);
    const u = dirTo(ball, goal);
    const spot = { x: ball.x + u.x * 7, y: ball.y + u.y * 7 };
    const v = dirTo(player, spot);
    const s = Math.min(topSpeed(player, level.speedScale), dist(player, spot) * 3);
    return { wx: v.x * s, wy: v.y * s, sprint: dist(player, spot) > 8 };
  }
  const spot = shapeSpot(match, player);
  const d = dist(player, spot);
  const v = dirTo(player, spot);
  const s = Math.min(topSpeed(player, level.speedScale), d * 2.2);
  return { wx: v.x * s, wy: v.y * s, sprint: d > 14 && player.stamina > 0.5 };
}

/** A keeper holding the ball waits a moment, then plays it short or long. */
function keeperDistribute(match, keeper, dt) {
  keeper.holding += dt;
  if (keeper.holding > 1.1) {
    keeper.holding = 0;
    const pass = bestPass(match, keeper);
    if (pass) {
      passTo(match.ball, keeper, pass.lead.x, pass.lead.y, dist(keeper, pass.mate) > 18);
      match.onPass(keeper);
    } else {
      const dir = attackDir(keeper.team);
      passTo(match.ball, keeper, keeper.x + dir * 35, PITCH.width / 2 + match.rng.range(-12, 12), true);
    }
  }
  return { wx: 0, wy: 0, sprint: false };
}
