// Wait-time estimation from the last 10 service durations.
// avgServiceSec = mean of last 10 (calledAt -> servedAt), clamped 60-1800s,
// default 300s until 3 samples exist.

export const DEFAULT_SERVICE_SEC = 300;
export const MIN_SERVICE_SEC = 60;
export const MAX_SERVICE_SEC = 1800;

export function computeAvgServiceSec(durationsSec = []) {
  const clean = durationsSec.filter((d) => typeof d === 'number' && d > 0).slice(-10);
  if (clean.length < 3) return { avgSec: DEFAULT_SERVICE_SEC, samples: clean.length };
  const mean = clean.reduce((a, b) => a + b, 0) / clean.length;
  const clamped = Math.min(MAX_SERVICE_SEC, Math.max(MIN_SERVICE_SEC, mean));
  return { avgSec: Math.round(clamped), samples: clean.length };
}

export function serviceDurationSec(calledAt, servedAt) {
  if (!calledAt || !servedAt) return null;
  const d = (servedAt - calledAt) / 1000;
  if (d <= 0 || d > 6 * 3600) return null;
  return d;
}

// waitingBefore = count of waiting tokens with a lower number.
// someoneCalled = true if a token is currently in "called" state.
export function estimateWaitSec(tokenNo, waitingBefore, someoneCalled, avgSec) {
  const people = (tokenNo !== null ? waitingBefore : 0) + (someoneCalled ? 1 : 0);
  const sec = people * (avgSec || DEFAULT_SERVICE_SEC);
  return { people, sec };
}

// Round UP to the next 5 minutes; show "Your turn is next" when 0.
export function waitMinutesLabel(sec) {
  if (sec <= 0) return 0;
  const mins = sec / 60;
  return Math.max(1, Math.ceil(mins / 5) * 5);
}

export function formatMinutes(totalSec) {
  const m = Math.max(0, Math.round(totalSec / 60));
  return `~${m} min`;
}

export function formatDurationLong(sec) {
  const s = Math.max(0, Math.round(sec));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${s % 60}s`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}
