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
// Draw only the fixes used for distance. Pauses and GPS gaps start a new
// line, so the map never invents a straight trip between disconnected legs.
export function walkingDistance({ run = false, onPoint } = {}) {
  let anchor;
  let last = -Infinity;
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
    if (timestamp <= last) return 0;
    last = timestamp;
    const next = { latitude, longitude, accuracy, timestamp };
    const seconds = anchor && (timestamp - anchor.timestamp) / 1000;
    if (!anchor || seconds > 60) {
      anchor = next;
      onPoint?.(next, 0);
      return 0;
    }
    if (seconds <= 0) return 0;
    const distance = metres(anchor, next);
    if (distance < Math.max(5, (anchor.accuracy + accuracy) * 0.65)) return 0;
    if (distance / seconds > (run ? 10 : 4)) return null;
    anchor = next;
    onPoint?.(next, distance);
    return distance;
  };
}

// Active time is independent of GPS timestamps. Use it to interpolate
// kilometre crossings, excluding paused time without losing partial splits.
export function routeTracker(walk) {
  let samples = [],
    elapsed = 0;
  const distance = walkingDistance({
    run: walk.kind === "Run",
    onPoint({ latitude, longitude, timestamp }, delta) {
      const route = walk.route || [];
      const point = [latitude, longitude];
      if (!delta) {
        samples = [];
        walk.route = [...route, [point]];
      } else {
        const line = route.at(-1);
        walk.route = [...route.slice(0, -1), [...line, point]];
        const nextKm = (Math.floor(walk.metres / 1000) + 1) * 1000;
        if (walk.metres + delta >= nextKm) {
          const before = samples.at(-1).elapsed;
          const crossing =
            before + (elapsed - before) * ((nextKm - walk.metres) / delta);
          walk.kmTimes = [...(walk.kmTimes || []), crossing];
        }
        walk.metres += delta;
      }
      samples.push({ metres: walk.metres, timestamp, elapsed });
      while (samples.length > 1 && timestamp - samples[0].timestamp > 30000)
        samples.shift();
    },
  });
  return {
    fix(position, activeSeconds) {
      elapsed = activeSeconds;
      return distance(position);
    },
    pace(now) {
      const first = samples[0],
        latest = samples.at(-1);
      if (!latest || now - latest.timestamp > 15000) return "—";
      return walkPace(
        (latest.timestamp - first.timestamp) / 1000,
        (latest.metres - first.metres) / 1000,
      );
    },
  };
}

export function paceSplits(seconds, metres, kmTimes) {
  if (
    !Array.isArray(kmTimes) ||
    !kmTimes.length ||
    kmTimes.length !== Math.floor(metres / 1000)
  )
    return [];
  const rows = [];
  let start = 0;
  for (const end of kmTimes) {
    if (!Number.isFinite(end) || end <= start || end > seconds + 1) return [];
    rows.push({ km: 1, seconds: end - start });
    start = end;
  }
  const remainder = metres % 1000;
  if (remainder >= 10 && seconds > start)
    rows.push({ km: remainder / 1000, seconds: seconds - start });
  return rows;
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
    day: walk.kind === "Run" ? "Run" : "Walk",
    date,
    localDate,
    seconds,
    minutes: Math.max(1, Math.round(seconds / 60)),
    steps,
    distanceKm: Math.round(metres) / 1000,
    ...(paceSplits(seconds, Math.round(metres), walk.kmTimes).length
      ? { kmTimes: [...walk.kmTimes] }
      : {}),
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
