import { programStatus } from "./program.js";
import {
  delta,
  weekday,
  localDay,
  sessionDay,
  lookup,
  restricted,
} from "./model.js";
import { paceSplits } from "./walk.js";

export function weekDistance(records, today = localDay()) {
  const monday = delta(today, -weekday(today));
  const list = records.filter(
    (r) => r.localDate >= monday && r.localDate <= today,
  );
  return {
    monday,
    count: list.length,
    km: list.reduce((sum, r) => sum + r.distanceKm, 0),
    seconds: list.reduce((sum, r) => sum + r.seconds, 0),
  };
}

export function recordsFor(records, kind) {
  let longest = null,
    fastest = null,
    mostSteps = null;
  for (const r of records) {
    if (r.day !== kind) continue;
    if (r.distanceKm > (longest?.distanceKm ?? 0)) longest = r;
    if (r.steps > (mostSteps?.steps ?? 0)) mostSteps = r;
    for (const row of paceSplits(
      r.seconds,
      Math.round(r.distanceKm * 1000),
      r.kmTimes,
    )) {
      if (row.km === 1 && row.seconds < (fastest?.time ?? Infinity))
        fastest = { record: r, time: row.seconds };
    }
  }
  return { longest, fastest, mostSteps };
}

export function strengthSet(set, name) {
  return (
    !["Plank", "Cycling"].includes(name) &&
    (!set.unit || set.unit === "reps") &&
    Number.isInteger(+set.reps) &&
    set.reps > 0 &&
    Number.isFinite(+set.weight) &&
    set.weight > 0
  );
}
export function estimate(set, name) {
  if (!strengthSet(set, name) || set.reps > 10) return null;
  return (
    Math.round(10 * set.weight * (+set.reps === 1 ? 1 : 1 + set.reps / 30)) / 10
  );
}

export function trainingStats(s, today = localDay()) {
  const days = new Set(),
    muscles = new Map(),
    lifts = new Map();
  for (const w of s.studioSessions) {
    if (!w.localDate && !Number.isFinite(Date.parse(w.date))) continue;
    const date = sessionDay(w);
    if (date > today) continue;
    for (const item of w.items) {
      if (!item.sets.length) continue;
      days.add(date);
      const group = item.group || lookup(item.name).group;
      const old = muscles.get(group);
      if (!old || old.date < date)
        muscles.set(group, { date, count: item.sets.length });
      else if (old.date === date) old.count += item.sets.length;
      for (const set of item.sets) {
        if (!strengthSet(set, item.name)) continue;
        const score = estimate(set, item.name);
        const current = lifts.get(item.name) || {
          max: 0,
          best: null,
          name: item.name,
        };
        if (
          current.max < set.weight ||
          (current.max === +set.weight && current.reps < set.reps)
        ) {
          current.max = +set.weight;
          current.reps = +set.reps;
          current.date = date;
        }
        if (score > current.best) {
          current.best = score;
          current.bestDate = date;
        }
        lifts.set(item.name, current);
      }
    }
  }
  const weeks = new Set([...days].map((d) => delta(d, -weekday(d))));
  let start = delta(today, -weekday(today)),
    streak = 0;
  if (!weeks.has(start)) start = delta(start, -7);
  while (weeks.has(start)) {
    streak++;
    start = delta(start, -7);
  }
  return { muscles, lifts, days, streak };
}

// Progress one variable at a time. A repeated success must be at the
// same weight, on the same lift, across two separate completed workouts.
export function nextTarget(s, item, session, today = localDay()) {
  const equipment = item.equipment || lookup(item.name).equipment;
  if (
    session.adjusted ||
    session.blocked ||
    restricted(s) ||
    item.light ||
    ["Plank", "Cycling"].includes(item.name) ||
    /assisted/i.test(item.name) ||
    ["Bodyweight", "Bands"].includes(equipment) ||
    item.group === "Cardio"
  )
    return null;
  const coached = item.suggested != null;
  const status = s.trainerGoal ? programStatus(s, today) : null;
  if (
    (status && !status.complete && status.phase !== "Build") ||
    (coached && (status?.phase !== "Build" || session.phase !== "Build"))
  )
    return null;

  const range =
    item.reps && String(item.reps).match(/^(\d+)\s*[–-]\s*(\d+)\s*reps?$/i);
  if (item.reps && !range) return null;
  const [floor, cap] = range
    ? [+range[1], +range[2]]
    : s.trainingPrefs?.goal === "Strength"
      ? [6, 8]
      : [8, 12];
  const n = +(item.target || 3);
  if (!Number.isInteger(n) || n < 1 || floor < 1 || floor >= cap || cap > 30)
    return null;
  const base = { n, floor, cap };
  const past = [];
  for (let i = s.studioSessions.length - 1; i >= 0 && past.length < 2; i--) {
    const w = s.studioSessions[i];
    const matches = w.items.filter(
      (it) => it.name === item.name && it.sets.length,
    );
    if (!matches.length) continue;
    if (
      w.adjusted ||
      matches.some(
        (it) =>
          it.light || (it.equipment && equipment && it.equipment !== equipment),
      ) ||
      (coached && !status.sessions.includes(w))
    )
      break;
    if (w.date && past.some((p) => p.date === w.date)) continue;
    past.push({
      date: w.date,
      sets: matches.flatMap((it) => it.sets),
      required: Math.max(
        n,
        matches.reduce((sum, it) => sum + (+it.target || 0), 0),
      ),
    });
  }
  if (!past.length) return coached ? null : { ...base, stage: "start" };
  const latest = past[0].sets;
  const weight = +latest.at(-1).weight;
  if (!strengthSet(latest.at(-1), item.name) || weight > 1000) return null;
  const sameLoad = (sets) =>
    sets.every((set) => strengthSet(set, item.name) && +set.weight === weight);
  if (!sameLoad(latest)) return { ...base, stage: "mixed" };
  const lastReps = Math.min(...latest.map((set) => +set.reps));
  const previous = {
    ...base,
    weight,
    lastReps,
    completed: latest.length,
    required: past[0].required,
  };
  if (latest.length < previous.required || lastReps < floor)
    return { ...previous, stage: "repeat" };
  if (lastReps < cap)
    return { ...previous, stage: "reps", reps: Math.min(cap, lastReps + 1) };
  const earlier = past[1]?.sets;
  if (
    !earlier ||
    earlier.length < past[1].required ||
    !sameLoad(earlier) ||
    earlier.some((set) => +set.reps < cap)
  )
    return { ...previous, stage: "confirm", reps: cap };
  const options = [0.25, 0.5, 1, 1.25, 2, 2.5, 5].filter(
    (step) => step <= weight * 0.05 && weight + step <= 1000,
  );
  if (!options.length) return { ...previous, stage: "hold", reps: cap };
  const step = options.at(-1);
  return {
    ...previous,
    stage: "raise",
    options,
    step,
    load: +(weight + step).toFixed(3),
    reps: floor,
  };
}

export function reorderSession(a, from, to) {
  if (
    ![from, to].every(
      (i) => Number.isInteger(i) && i >= 0 && i < a.items.length,
    ) ||
    from === to
  )
    return;
  const current = a.items[a.index];
  a.items.splice(to, 0, a.items.splice(from, 1)[0]);
  a.index = a.items.indexOf(current);
}
