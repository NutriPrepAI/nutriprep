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

// Conservative double progression. Do not override adapted or coached plans.
export function nextTarget(s, item, session) {
  if (
    session.adjusted ||
    restricted(s) ||
    item.light ||
    item.suggested != null ||
    ["Plank", "Cycling"].includes(item.name)
  )
    return null;
  const past = [];
  for (let i = s.studioSessions.length - 1; i >= 0 && past.length < 2; i--) {
    const w = s.studioSessions[i];
    const found = w.items.find((it) => it.name === item.name && it.sets.length);
    if (found) {
      if (w.adjusted || found.light) break;
      past.push(found.sets);
    }
  }
  if (!past.length) return null;
  const load = +past[0].at(-1).weight;
  const cap = s.trainingPrefs?.goal === "Strength" ? 8 : 12;
  const n = item.target || 3;
  const matches = (sets) =>
    sets.length >= n &&
    sets.every((set) => strengthSet(set, item.name) && +set.weight === load);
  if (!matches(past[0])) return null;
  const min = Math.min(...past[0].map((set) => +set.reps));
  if (min < (cap === 8 ? 6 : 8)) return null;
  if (
    min >= cap &&
    past.length === 2 &&
    matches(past[1]) &&
    past[1].every((set) => set.reps >= cap)
  ) {
    return (
      "You reached " +
      cap +
      " reps on every set twice. If both sessions felt comfortable, consider the smallest available increase (up to 5%) or repeat " +
      load +
      " kg."
    );
  }
  return (
    "Keep " +
    load +
    " kg. If comfortable, aim for " +
    Math.min(cap, min + 1) +
    " reps per set with steady form."
  );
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
