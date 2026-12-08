// Team tactics, formations and build-up flow bonuses: switching shape (4-3-3, 4-4-2, 3-5-2)
// and mentality (balanced, high press, counter) moves the team line and rewards chaining passes.
import { PITCH } from './config.js';
import { clamp } from './vec.js';

export const FORMATIONS = {
  '4-3-3': [
    { role: 'keeper', x: 0.035, y: 0.5, number: 1 },
    { role: 'back', x: 0.18, y: 0.15, number: 3 },
    { role: 'back', x: 0.16, y: 0.38, number: 4 },
    { role: 'back', x: 0.16, y: 0.62, number: 5 },
    { role: 'back', x: 0.18, y: 0.85, number: 2 },
    { role: 'mid', x: 0.34, y: 0.5, number: 6 },
    { role: 'mid', x: 0.42, y: 0.28, number: 8 },
    { role: 'mid', x: 0.42, y: 0.72, number: 10 },
    { role: 'wing', x: 0.61, y: 0.17, number: 11 },
    { role: 'striker', x: 0.68, y: 0.5, number: 9 },
    { role: 'wing', x: 0.61, y: 0.83, number: 7 },
  ],
  '4-4-2': [
    { role: 'keeper', x: 0.035, y: 0.5, number: 1 },
    { role: 'back', x: 0.17, y: 0.15, number: 3 },
    { role: 'back', x: 0.15, y: 0.38, number: 4 },
    { role: 'back', x: 0.15, y: 0.62, number: 5 },
    { role: 'back', x: 0.17, y: 0.85, number: 2 },
    { role: 'mid', x: 0.39, y: 0.16, number: 11 },
    { role: 'mid', x: 0.36, y: 0.39, number: 6 },
    { role: 'mid', x: 0.36, y: 0.61, number: 8 },
    { role: 'mid', x: 0.39, y: 0.84, number: 7 },
    { role: 'striker', x: 0.64, y: 0.37, number: 9 },
    { role: 'striker', x: 0.64, y: 0.63, number: 10 },
  ],
  '3-5-2': [
    { role: 'keeper', x: 0.035, y: 0.5, number: 1 },
    { role: 'back', x: 0.17, y: 0.24, number: 3 },
    { role: 'back', x: 0.15, y: 0.5, number: 4 },
    { role: 'back', x: 0.17, y: 0.76, number: 5 },
    { role: 'wing', x: 0.45, y: 0.12, number: 2 },
    { role: 'mid', x: 0.35, y: 0.36, number: 6 },
    { role: 'mid', x: 0.44, y: 0.5, number: 8 },
    { role: 'mid', x: 0.35, y: 0.64, number: 10 },
    { role: 'wing', x: 0.45, y: 0.88, number: 7 },
    { role: 'striker', x: 0.66, y: 0.38, number: 9 },
    { role: 'striker', x: 0.66, y: 0.62, number: 11 },
  ],
};

export const FORMATION_NAMES = ['4-3-3', '4-4-2', '3-5-2'];

export const MENTALITIES = {
  balanced: { label: 'BALANCED', linePush: 0, pressScale: 1, runnerPush: 0 },
  high_press: { label: 'HIGH PRESS', linePush: 0.09, pressScale: 1.24, runnerPush: 0.06 },
  counter: { label: 'COUNTER', linePush: -0.09, pressScale: 0.84, runnerPush: 0.1 },
};

export const MENTALITY_NAMES = ['balanced', 'high_press', 'counter'];

export function createTeamTactics() {
  return [
    { formation: '4-3-3', mentality: 'balanced', chain: 0, flowReady: false, flowTimer: 0 },
    { formation: '4-3-3', mentality: 'high_press', chain: 0, flowReady: false, flowTimer: 0 },
  ];
}

export function cycleFormation(match, team) {
  const tac = match.tactics?.[team];
  if (!tac) return null;
  const idx = FORMATION_NAMES.indexOf(tac.formation);
  tac.formation = FORMATION_NAMES[(idx + 1) % FORMATION_NAMES.length];
  return tac.formation;
}

export function cycleMentality(match, team) {
  const tac = match.tactics?.[team];
  if (!tac) return null;
  const idx = MENTALITY_NAMES.indexOf(tac.mentality);
  tac.mentality = MENTALITY_NAMES[(idx + 1) % MENTALITY_NAMES.length];
  return MENTALITIES[tac.mentality].label;
}

/** Formation anchor in pitch metres for a player given their team's active formation. */
export function tacticalHomeSpot(match, player) {
  const fName = match.tactics?.[player.team]?.formation ?? '4-3-3';
  const slots = FORMATIONS[fName] ?? FORMATIONS['4-3-3'];
  const spot = slots[player.slot] ?? slots[0];
  const x = player.team === 0 ? spot.x * PITCH.length : (1 - spot.x) * PITCH.length;
  return { x, y: spot.y * PITCH.width };
}

/** Shifts a player's off-ball target based on team mentality and attacking/defending state. */
export function applyTacticalLine(match, player, spot, attacking) {
  const tac = match.tactics?.[player.team];
  if (!tac) return spot;
  const m = MENTALITIES[tac.mentality] ?? MENTALITIES.balanced;
  const dir = player.team === 0 ? 1 : -1;
  const isRunner = player.role === 'striker' || player.role === 'wing';
  const shift = (m.linePush + (attacking && isRunner ? m.runnerPush : 0)) * PITCH.length;
  return { x: clamp(spot.x + dir * shift, 3, PITCH.length - 3), y: spot.y };
}

/** Updates pass-chain progress when a player gains control of the ball. */
export function recordPossessionChain(match, receiver, prevOwnerTeam) {
  if (!match.tactics) return;
  for (let t = 0; t < 2; t += 1) {
    if (t !== receiver.team) {
      match.tactics[t].chain = 0;
      match.tactics[t].flowReady = false;
    }
  }
  const tac = match.tactics[receiver.team];
  if (prevOwnerTeam === receiver.team && receiver.role !== 'keeper') {
    tac.chain += 1;
    if (tac.chain >= 3) {
      tac.flowReady = true;
      tac.flowTimer = 4.0;
    }
  } else {
    tac.chain = 1;
    tac.flowReady = false;
  }
}

export function consumeFlowShotBonus(match, shooter) {
  const tac = match.tactics?.[shooter.team];
  if (!tac || !tac.flowReady) return 0;
  tac.flowReady = false;
  tac.chain = 0;
  tac.flowTimer = 0;
  return 0.22;
}
