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
    speed(now) {
      const a = samples[0],
        b = samples.at(-1);
      if (!b || now - b.timestamp > 15000 || b.timestamp <= a.timestamp)
        return null;
      return (3600 * (b.metres - a.metres)) / (b.timestamp - a.timestamp);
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
    ...(Number.isFinite(walk.gain) && walk.gain >= 0
      ? { gain: walk.gain }
      : {}),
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

// Ignore noisy or stale fixes. Time between a confirmed stop and renewed
// movement is removed from session time, independently of manual pauses.
export function motionClock(enabled, now, initial = 0) {
  const origin = now();
  let held,
    excluded = 0,
    anchor,
    lastFix,
    count = 0;
  function resume() {
    if (held != null) excluded += now() - held;
    held = undefined;
    anchor = undefined;
    count = 0;
  }
  return {
    seconds: () => initial + ((held ?? now()) - origin - excluded) / 1000,
    paused: () => held != null,
    disable() {
      enabled = false;
      resume();
    },
    observe({ coords: c, timestamp }, run) {
      if (
        !enabled ||
        ![c.latitude, c.longitude, c.accuracy, timestamp].every(
          Number.isFinite,
        ) ||
        Math.abs(c.latitude) > 90 ||
        Math.abs(c.longitude) > 180 ||
        c.accuracy < 0 ||
        c.accuracy > 12 ||
        timestamp <= lastFix
      )
        return;
      const gap = timestamp - lastFix;
      lastFix = timestamp;
      if (!anchor || (gap > 20000 && held == null)) {
        anchor = { latitude: c.latitude, longitude: c.longitude, timestamp };
        count = 1;
        return;
      }
      const distance = metres(anchor, c);
      const age = (timestamp - anchor.timestamp) / 1000;
      if (distance > (run ? 10 : 4) * age + 12) return;
      const speed = Number.isFinite(c.speed) && c.speed >= 0 ? c.speed : null;
      if (
        distance >= Math.max(6, c.accuracy) ||
        (speed != null && speed >= 0.9)
      ) {
        const restart = held != null;
        resume();
        anchor = { latitude: c.latitude, longitude: c.longitude, timestamp };
        count = 1;
        return restart ? "restart" : "moving";
      }
      if (held != null) return "hold";
      if (
        ++count >= 3 &&
        age >= 12 &&
        distance < 4 &&
        (speed == null || speed < 0.35)
      ) {
        held = now();
        return "hold";
      }
    },
  };
}

// Use a median and a vertical dead band to suppress small GPS height changes.
// Only aggregate ascent may enter a saved activity.
export function climbMeter(initial) {
  let base,
    values = [],
    gain = initial ?? 0,
    last;
  return ({ coords, timestamp }) => {
    const { altitude: h, altitudeAccuracy: a } = coords;
    if (
      ![h, a, timestamp].every(Number.isFinite) ||
      a < 0 ||
      a > 10 ||
      h < -500 ||
      h > 9000 ||
      timestamp <= last
    )
      return;
    if (timestamp - last > 60000) {
      base = undefined;
      values = [];
    }
    last = timestamp;
    values.push(h);
    if (values.length < 3) return;
    if (values.length > 3) values.shift();
    const height = [...values].sort((x, y) => x - y)[1];
    if (base == null || Math.abs(height - base) > 60) base = height;
    if (Math.abs(height - base) >= Math.max(4, a)) {
      gain += Math.max(0, height - base);
      base = height;
    }
    return { height: Math.round(height), gain: Math.round(gain) };
  };
}

// Split at kilometre boundaries for the pace layer, respecting GPS gaps.
export function paceSections(lines, splits) {
  const result = [];
  let covered = 0;
  for (const line of lines) {
    let section;
    for (let i = 1; i < line.length; i++) {
      const [y, x] = line[i - 1],
        [lat, lon] = line[i];
      const length = metres(
        { latitude: y, longitude: x },
        { latitude: lat, longitude: lon },
      );
      if (!length) continue;
      let used = 0;
      while (length - used > 0.00001) {
        const k = Math.floor(covered / 1000);
        if (!splits[k]) return result;
        const boundary = (k + 1) * 1000;
        const part = Math.min(length - used, boundary - covered);
        const at = (d) => [
          y + ((lat - y) * d) / length,
          x + ((lon - x) * d) / length,
        ];
        if (!section || section.index !== k) {
          section = { index: k, points: [at(used)] };
          result.push(section);
        }
        used += part;
        covered += part;
        section.points.push(at(used));
      }
    }
  }
  return result;
}

export function courseLength(points) {
  let length = 0;
  for (let i = 1; i < points.length; i++) {
    const [latitude, longitude] = points[i - 1];
    length += metres(
      { latitude, longitude },
      { latitude: points[i][0], longitude: points[i][1] },
    );
  }
  return length / 1000;
}
