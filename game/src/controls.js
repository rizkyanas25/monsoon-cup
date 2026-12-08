// Turns the person's keys and mouse into what their player does:
//   move      WASD or arrows        sprint     Shift (spends stamina)
//   pass      K, or left click      a ground pass to the teammate you face, or to where you click
//   lob       L                     a lofted through ball over the defence
//   shoot     J or Space (hold)     hold to charge power, release to strike; right mouse shoots at the cursor
//   tackle    K without the ball    a sliding tackle
//   switch    Q                     take the teammate nearest the ball
import { PITCH, SHOT } from './config.js';
import { bestPass } from './ai.js';
import { passTo, shootAt, startSlide, topSpeed } from './players.js';
import { consumeFlowShotBonus } from './tactics.js';
import { switchPlayer } from './match.js';
import { isDown, wasPressed, wasReleased } from './input.js';
import { clamp, normalize } from './vec.js';

export function createControls() {
  return { charge: 0, charging: false, mouseCharge: false, lastAim: 0 };
}

/** The power a charge of this many seconds gives, 0..1 (held past full it stays full). */
export const chargePower = (seconds) => clamp(seconds / SHOT.chargeSeconds, 0, 1);

/** Reads the input for this frame and returns the control the match steps with. */
export function readControls(controls, input, match, frameDt) {
  const player = match.controlled;
  if (!player) return null;
  let mx = (isDown(input, 'KeyD', 'ArrowRight') ? 1 : 0) - (isDown(input, 'KeyA', 'ArrowLeft') ? 1 : 0);
  let my = (isDown(input, 'KeyS', 'ArrowDown') ? 1 : 0) - (isDown(input, 'KeyW', 'ArrowUp') ? 1 : 0);
  const move = normalize(mx, my);
  const sprint = isDown(input, 'ShiftLeft', 'ShiftRight');
  player.sprinting = sprint;
  const speed = topSpeed(player, 1);
  let action = null;
  const hasBall = match.ball.owner === player;

  // Shooting: charge while held, strike on release.
  const shootHeld = isDown(input, 'KeyJ', 'Space') || (input.mouse.right && hasBall);
  if (hasBall && shootHeld) {
    if (!controls.charging) controls.charge = 0;
    controls.charging = true;
    controls.mouseCharge = input.mouse.right;
    controls.charge += frameDt;
  }
  const shootReleased = wasReleased(input, 'KeyJ', 'Space') || input.mouse.rightRelease;
  if (controls.charging && (shootReleased || !hasBall)) {
    const power = chargePower(controls.charge);
    const aimAtCursor = controls.mouseCharge && input.pitchPoint;
    controls.charging = false;
    controls.charge = 0;
    if (hasBall) {
      action = (m, p) => {
        const aimY = aimAtCursor ? input.pitchPoint.y - PITCH.width / 2 : my * SHOT.aimSpread;
        const flowBonus = consumeFlowShotBonus(m, p);
        const curl = mx === 0 ? (flowBonus > 0 ? 4.2 : 0) : -mx * my * (flowBonus > 0 ? 5.6 : 4);
        shootAt(m.ball, p, power, aimY, curl, flowBonus);
        m.onShot(p, flowBonus > 0);
      };
    }
  }

  if (!action && hasBall && (wasPressed(input, 'KeyK') || input.mouse.leftClick)) {
    const clickPoint = input.mouse.leftClick ? input.pitchPoint : null;
    action = (m, p) => {
      if (clickPoint) {
        passTo(m.ball, p, clickPoint.x, clickPoint.y, false);
      } else {
        const face = move.x !== 0 || move.y !== 0 ? move : { x: p.faceX, y: p.faceY };
        const pass = bestPass(m, p, face);
        const target = pass ? pass.lead : { x: p.x + face.x * 14, y: p.y + face.y * 14 };
        passTo(m.ball, p, target.x, target.y, false);
      }
      m.onPass(p);
    };
  } else if (!action && hasBall && wasPressed(input, 'KeyL')) {
    action = (m, p) => {
      const face = move.x !== 0 || move.y !== 0 ? move : { x: p.faceX, y: p.faceY };
      const pass = bestPass(m, p, face);
      const target = pass ? { x: pass.lead.x + face.x * 5, y: pass.lead.y + face.y * 5 } : { x: p.x + face.x * 24, y: p.y + face.y * 24 };
      passTo(m.ball, p, target.x, target.y, true);
      m.onPass(p);
    };
  } else if (!action && !hasBall && wasPressed(input, 'KeyK')) {
    action = (m, p) => startSlide(p);
  }
  if (wasPressed(input, 'KeyQ') && !hasBall) switchPlayer(match);

  return { wx: move.x * speed, wy: move.y * speed, sprint, action };
}

/**
 * The shoot-out's controls. Taking a kick: up or down slides the aim along the goal line, the
 * shot key held builds power and its release strikes. Keeping goal: up or down held as the kick
 * is struck dives that way; nothing held stands tall in the middle.
 */
export function readPenaltyControls(controls, input, frameDt) {
  const aimDir = (isDown(input, 'KeyS', 'ArrowDown') ? 1 : 0) - (isDown(input, 'KeyW', 'ArrowUp') ? 1 : 0);
  const held = isDown(input, 'KeyJ', 'Space');
  let released = false;
  let power = 0;
  if (held) {
    if (!controls.charging) controls.charge = 0;
    controls.charging = true;
    controls.charge += frameDt;
  } else if (controls.charging) {
    released = true;
    power = chargePower(controls.charge);
    controls.charging = false;
    controls.charge = 0;
  }
  return { aimDir, charging: controls.charging, power, released };
}
