// Time is match time, not wall time. A pause freezes the front, and a new
// round always starts in the same clear air, including in Free Range.
const PERIOD = 165;
const smooth = (from, to, t) => {
  const u = Math.max(0, Math.min(1, (t - from) / (to - from)));
  return u * u * (3 - 2 * u);
};

export function weatherName(settings) {
  return settings.dynamicWeather
    ? "dynamic"
    : settings.rain
      ? "squall"
      : "sunbreak";
}

export function rainLevel(settings, time) {
  if (!settings.dynamicWeather) return settings.rain ? 1 : 0;
  const t = time % PERIOD;
  return smooth(18, 58, t) * (1 - smooth(95, 135, t));
}

// Sample crossings rather than equality or wall timers, so even a slow
// frame plays each distant roll only once. The front moves west to east.
export function thunderCrossing(before, after) {
  const start = Math.floor(after / PERIOD) * PERIOD;
  if (before < start + 46 && after >= start + 46) return -1;
  if (before < start + 82 && after >= start + 82) return 1;
  return 0;
}
