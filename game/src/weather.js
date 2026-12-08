// Dynamic monsoon weather: cycles through drizzle, monsoon and squall, shifting crosswind,
// puddle drag and brief lightning flashes during heavy rain or dramatic goals.
export const WEATHER_MODES = {
  drizzle: { label: 'DRIZZLE', rainScale: 0.7, windStrength: 0.4, dragBoost: 0.9 },
  monsoon: { label: 'MONSOON', rainScale: 1.0, windStrength: 1.0, dragBoost: 1.0 },
  squall: { label: 'SQUALL', rainScale: 1.45, windStrength: 1.75, dragBoost: 1.15 },
};

export function createWeather() {
  return {
    mode: 'monsoon',
    windX: 0.6,
    windY: 0.9,
    lightning: 0,
    nextFlash: 14,
  };
}

export function updateWeather(match, dt) {
  const w = match.weather;
  if (!w) return;
  // Transition weather intensity smoothly across match time.
  const t = match.time;
  if (t < 45) w.mode = 'drizzle';
  else if (t < 150) w.mode = 'monsoon';
  else w.mode = 'squall';

  const cfg = WEATHER_MODES[w.mode];
  const angle = Math.sin(t * 0.08) * 0.6 + 0.95;
  w.windX = Math.cos(angle) * cfg.windStrength;
  w.windY = Math.sin(angle) * cfg.windStrength;
  w.lightning = Math.max(0, w.lightning - dt * 2.4);
  if (w.mode === 'squall' && t >= w.nextFlash) {
    w.lightning = 0.85;
    w.nextFlash = t + 16 + (match.rng ? match.rng.range(0, 10) : 5);
  }
}

export function triggerGoalLightning(match) {
  if (match.weather) match.weather.lightning = Math.max(match.weather.lightning, 0.9);
}

/** Subtle crosswind drift on lofted passes and rising shots. */
export function applyWindDrift(ball, weather, dt) {
  if (!weather || ball.owner !== null || ball.z < 0.6) return;
  const liftFactor = Math.min(1.5, ball.z / 2.2);
  ball.vx += weather.windX * 0.7 * liftFactor * dt;
  ball.vy += weather.windY * 0.7 * liftFactor * dt;
}
