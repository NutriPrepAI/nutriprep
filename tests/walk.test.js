import test from "node:test";
import assert from "node:assert/strict";
import { normalise, backup } from "../src/model.js";
import {
  pedometer,
  walkingDistance,
  saveWalk,
  widgetReading,
  clock,
  walkPace,
} from "../src/walk.js";
import { reviewActivities, allWorkouts } from "../src/activityImports.js";
test("Motion waits for walking cadence and rejects jitter and missing sensor values", () => {
  const count = pedometer();
  const sample = (z, t) => count({ x: 0, y: 0, z }, t);
  assert.equal(count(null, 0), null);
  assert.equal(count({ x: null, y: null, z: null }, 5), null);
  let total = 0;
  for (let t = 0; t < 2000; t += 20)
    total += sample(9.81 + 0.1 * Math.sin(t), t);
  total += sample(13, 2000);
  assert.equal(total, 0);
  for (let i = 0; i < 18; i++) {
    const t = 4000 + i * 550;
    total += sample(9.8, t);
    total += sample(12, t + 40);
    total += sample(12.2, t + 70);
    total += sample(8, t + 170);
  }
  assert.equal(total, 18);
});
test("GPS drops inaccurate, stationary, implausible and out-of-order fixes and starts a new leg after a gap", () => {
  const measure = walkingDistance();
  const fix = (latitude, timestamp, accuracy = 4) =>
    measure({ coords: { latitude, longitude: 120, accuracy }, timestamp });
  assert.equal(fix(0, 0), 0);
  assert.equal(fix(0.00001, 5000), 0);
  assert.equal(fix(0.00008, 6500, 60), null);
  assert.equal(fix(0.2, 7000), null);
  assert.ok(Math.abs(fix(0.0001, 10000) - 11.12) < 0.01);
  assert.equal(fix(0.00012, 9500), 0);
  assert.equal(fix(0.0008, 90000), 0);
  assert.equal(clock(3601), "1:00:01");
  assert.equal(walkPace(360, 0.5), "12:00");
  assert.equal(walkPace(30, 0), "—");
});
test("Walk summary saves once, protects existing health data and never includes location", () => {
  const day = "2026-06-03";
  const s = normalise({
    steps: { [day]: 450 },
    health: { [day]: { weight: 66 } },
  });
  const w = {
    date: day + "T12:00:00Z",
    localDate: day,
    steps: 100,
    metres: 71,
    seconds: 56,
    coords: { latitude: 80 },
    rawSamples: [1, 2],
  };
  saveWalk(s, w, true);
  saveWalk(s, w, true);
  assert.equal(s.steps[day], 550);
  assert.deepEqual(s.health[day], { steps: 550, weight: 66 });
  assert.equal(allWorkouts(s).length, 1);
  assert.doesNotMatch(JSON.stringify(s), /rawSamples|coords|latitude/);
  assert.deepEqual(backup(JSON.stringify(s)), s);
  assert.equal(
    reviewActivities(
      s,
      { devices: [], workouts: [w] },
      { includeWorkouts: true, from: day, to: day },
    ).duplicates,
    1,
  );
  saveWalk(s, { ...w, date: day + "T13:00:00Z" }, false);
  assert.equal(s.steps[day], 550);
  assert.throws(() =>
    saveWalk(s, { ...w, date: day + "T14:00:00Z", steps: 200000 }, true),
  );
  assert.equal(s.studioWalks.length, 2);
});
test("Native widgets can only propose valid readings from today", () => {
  const today = "2026-12-02";
  assert.equal(widgetReading("#other"), null);
  assert.deepEqual(widgetReading("#np-steps=1523&day=" + today, today), {
    count: 1523,
    day: today,
  });
  for (const hash of [
    "#np-steps=2&day=2026-12-01",
    "#np-steps=400000&day=" + today,
    "#np-steps=-5&day=" + today,
  ])
    assert.ok(widgetReading(hash, today).error);
});
