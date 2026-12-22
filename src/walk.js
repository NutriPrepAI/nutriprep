import { localDay } from "./model.js";
import { applyHealth } from "./health.js";

// Count sustained motion peaks independent of phone orientation. Wait for
// a short regular cadence before counting, so picking up a phone isn't a walk.
export function pedometer() {
  let baseline,
    lastSample,
    lastPeak = -Infinity,
    armed = true,
    streak = 0;
  return (motion, time) => {
    if (![motion?.x, motion?.y, motion?.z, time].every(Number.isFinite))
      return null;
    const magnitude = Math.hypot(motion.x, motion.y, motion.z);
    if (magnitude > 45) return 0;
    const dt = time - lastSample;
    if (baseline == null || dt > 1800 || dt < 0) {
      baseline = magnitude;
      lastSample = time;
      lastPeak = -Infinity;
      streak = 0;
      armed = true;
      return 0;
    }
    lastSample = time;
    baseline += (magnitude - baseline) * (1 - Math.exp(-dt / 800));
    const amplitude = magnitude - baseline;
    if (amplitude < 0.18) armed = true;
    const gap = time - lastPeak;
    if (!armed || amplitude < 1.05 || gap < 300) return 0;
    armed = false;
    lastPeak = time;
    streak = gap > 1500 ? 1 : streak + 1;
    return streak < 3 ? 0 : streak === 3 ? 3 : 1;
  };
}

const radians = (n) => (n * Math.PI) / 180;
function metres(a, b) {
  const h =
    Math.sin(radians(b.latitude - a.latitude) / 2) ** 2 +
    Math.cos(radians(a.latitude)) *
      Math.cos(radians(b.latitude)) *
      Math.sin(radians(b.longitude - a.longitude) / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(Math.min(1, h)));
}
// Keep a single anchor in memory. Ignore jitter, stale fixes, and jumps
// faster than a plausible walk. A resumed leg always gets a new anchor.
export function walkingDistance() {
  let anchor;
  return ({ coords, timestamp }) => {
    const { latitude, longitude, accuracy } = coords;
    if (
      ![latitude, longitude, accuracy, timestamp].every(Number.isFinite) ||
      Math.abs(latitude) > 90 ||
      Math.abs(longitude) > 180 ||
      accuracy < 0 ||
      accuracy > 25
    )
      return null;
    const next = { latitude, longitude, accuracy, timestamp };
    const seconds = anchor && (timestamp - anchor.timestamp) / 1000;
    if (!anchor || seconds > 60) {
      anchor = next;
      return 0;
    }
    if (seconds <= 0) return 0;
    const distance = metres(anchor, next);
    if (distance < Math.max(5, (anchor.accuracy + accuracy) * 0.65)) return 0;
    if (distance / seconds > 4) return null;
    anchor = next;
    return distance;
  };
}

export function clock(seconds) {
  const t = Math.max(0, Math.floor(seconds));
  const pad = (n) => String(n).padStart(2, "0");
  return (
    (t >= 3600 ? Math.floor(t / 3600) + ":" : "") +
    pad(Math.floor(t / 60) % 60) +
    ":" +
    pad(t % 60)
  );
}
export function walkPace(seconds, km) {
  return km >= 0.01 && seconds > 0 ? clock(Math.round(seconds / km)) : "—";
}
export function dailySteps(s, date) {
  return Number(s.steps[date] ?? s.health[date]?.steps ?? 0);
}
export function saveWalk(s, walk, addSteps) {
  const { date, localDate, seconds, steps, metres } = walk;
  if (s.studioWalks.some((w) => w.date === date)) return;
  const total = dailySteps(s, localDate) + steps;
  if (
    !Number.isInteger(steps) ||
    steps < 0 ||
    steps > 200000 ||
    !Number.isFinite(metres) ||
    metres < 0 ||
    metres > 500000 ||
    !Number.isFinite(seconds) ||
    seconds < 1 ||
    (addSteps && total > 200000)
  )
    throw Error("Check the walk totals before saving.");
  s.studioWalks.push({
    source: "NutriPrep",
    day: "Walk",
    date,
    localDate,
    seconds,
    minutes: Math.max(1, Math.round(seconds / 60)),
    steps,
    distanceKm: Math.round(metres) / 1000,
  });
  if (addSteps && steps > 0) applyHealth(s, [[localDate, { steps: total }]]);
}

// The native widgets send a proposed total in a URL fragment. It never
// reaches the host, and it must be reviewed before changing a daily total.
export function widgetReading(hash, today = localDay()) {
  const values = new URLSearchParams(hash.slice(1));
  if (!values.has("np-steps")) return null;
  const raw = values.get("np-steps");
  if (!/^\d{1,6}$/.test(raw) || +raw > 200000 || values.get("day") !== today) {
    return {
      error:
        "This reading is out of date or invalid. Refresh your phone widget.",
    };
  }
  return { count: Number(raw), day: today };
}
