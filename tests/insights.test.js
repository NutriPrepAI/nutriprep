import test from "node:test";
import assert from "node:assert/strict";
import {
  motionClock,
  climbMeter,
  paceSections,
  routeTracker,
} from "../src/walk.js";
import {
  weekDistance,
  recordsFor,
  trainingStats,
  nextTarget,
  estimate,
  reorderSession,
} from "../src/trainingStats.js";
import { normalise, backup } from "../src/model.js";
const fix = (sec, dist = 0, opts = {}) => ({
  timestamp: sec * 1000,
  coords: { latitude: dist / 111195, longitude: 0, accuracy: 3, ...opts },
});
test("Auto pause waits for several accurate fixes, freezes time and resumes on movement", () => {
  let t = 0;
  const clock = motionClock(true, () => t * 1000, 7);
  const step = (sec, m = 0, opts) => {
    t = sec;
    return clock.observe(fix(sec, m, opts), false);
  };
  step(0);
  step(5);
  step(7, 0, { accuracy: 100 });
  assert.equal(clock.paused(), false);
  assert.equal(step(12, 1), "hold");
  step(24, 0, { accuracy: 20 });
  assert.equal(clock.seconds(), 19);
  assert.equal(step(25, 12), "restart");
  step(28, 15);
  assert.equal(clock.seconds(), 22);
  step(34, 12);
  step(40, 12);
  assert.ok(clock.paused());
  t = 50;
  clock.disable();
  t = 51;
  assert.equal(clock.seconds(), 35);
  assert.equal(clock.paused(), false);
});
test("No pause for stale fixes, long signal gaps, poor accuracy or sustained movement", () => {
  const c = motionClock(true, () => 20000);
  [0, 12, 23, 34].forEach((t) => c.observe(fix(t, t * 2), false));
  c.observe(fix(50, 68, { accuracy: 35 }));
  c.observe(fix(87, 68));
  c.observe(fix(90, 68));
  c.observe(fix(78, 68));
  assert.equal(c.paused(), false);
});
test("Smoothed vertical gain ignores bad readings, jumps and gaps", () => {
  const meter = climbMeter(3);
  assert.equal(meter(fix(0)), undefined);
  let result;
  for (const [i, h] of [100, 100, 101, 108, 109, 108].entries())
    result = meter(fix(i + 1, 0, { altitude: h, altitudeAccuracy: 3 }));
  assert.equal(result.height, 108);
  assert.equal(result.gain, 11);
  assert.equal(
    meter(fix(9, 0, { altitude: 500, altitudeAccuracy: 25 })),
    undefined,
  );
  assert.equal(
    meter(fix(110, 0, { altitude: 600, altitudeAccuracy: 3 })),
    undefined,
  );
});
test("GPS speed expires and colour bands never connect gaps", () => {
  const w = { metres: 0, kind: "Run" },
    tracker = routeTracker(w);
  tracker.fix(fix(0), 0);
  tracker.fix(fix(10, 40), 10);
  assert.equal(tracker.speed(12000).toFixed(1), "14.4");
  assert.equal(tracker.speed(26000), null);
  const sections = paceSections(
    [
      [
        [0, 0],
        [0, 0.012],
      ],
      [
        [0, 2],
        [0, 2.004],
      ],
    ],
    [1, 2],
  );
  assert.deepEqual(
    sections.map((x) => x.index),
    [0, 1, 1],
  );
  assert.equal(sections.at(-1).points[0][1], 2);
});
test("Monday week boundary, activity-specific records and complete splits", () => {
  const list = [
    {
      localDate: "2026-01-04",
      day: "Run",
      seconds: 700,
      distanceKm: 2.1,
      kmTimes: [300, 620],
      steps: 2400,
    },
    {
      localDate: "2026-01-05",
      day: "Walk",
      seconds: 500,
      distanceKm: 1.1,
      kmTimes: [450],
      steps: 1100,
    },
    {
      localDate: "2026-01-06",
      day: "Run",
      seconds: 310,
      distanceKm: 1,
      kmTimes: [310],
      steps: 1500,
    },
  ];
  assert.deepEqual(weekDistance(list, "2026-01-05"), {
    monday: "2026-01-05",
    km: 1.1,
    count: 1,
    seconds: 500,
  });
  assert.equal(recordsFor(list, "Run").fastest.time, 300);
  assert.equal(recordsFor(list, "Walk").longest, list[1]);
});
test("Record estimates, muscle map, coaching guard and weekly streak", () => {
  const item = {
    name: "Seated row",
    sets: Array.from({ length: 3 }, () => ({ weight: 30, reps: 12 })),
  };
  const s = normalise({
    studioSessions: ["2025-12-28", "2026-01-01"].map((date) => ({
      date,
      items: [item],
    })),
  });
  const stats = trainingStats(s, "2026-01-06");
  assert.equal(stats.streak, 2);
  assert.equal(stats.muscles.get("Back").count, 3);
  assert.equal(stats.lifts.get(item.name).best, null);
  assert.equal(estimate({ weight: 40, reps: 6 }, "Press"), 48);
  assert.equal(estimate({ weight: 40, reps: 6 }, "Plank"), null);
  assert.equal(estimate({ weight: 40, reps: 1 }, "Press"), 40);
  assert.equal(nextTarget(s, item, {}).stage, "raise");
  assert.equal(nextTarget(s, item, { adjusted: true }), null);
  s.settings.conditions = ["Injury"];
  assert.equal(nextTarget(s, item, {}), null);
  assert.deepEqual(backup(JSON.stringify(s)).studioSessions, s.studioSessions);
});
test("Reordering a workout preserves the active exercise and its sets", () => {
  const a = {
    index: 1,
    items: [{ name: "A" }, { name: "B", sets: [{ reps: 5 }] }, { name: "C" }],
  };
  reorderSession(a, 1, 2);
  assert.equal(a.index, 2);
  reorderSession(a, 0, 2);
  assert.deepEqual(a.items[a.index], { name: "B", sets: [{ reps: 5 }] });
});

test("Existing and new activity records round trip without guide data", () => {
  const s = normalise({});
  const row = {
    date: "2026-05-22T14:35:00.000Z",
    localDate: "2026-05-22",
    day: "Walk",
    source: "NutriPrep",
    steps: 620,
    seconds: 500,
    minutes: 8,
    distanceKm: 0.5,
  };
  s.studioWalks = [
    row,
    { ...row, date: "2026-05-22T15:35:00.000Z", gain: 14, favourite: true },
  ];
  assert.deepEqual(backup(JSON.stringify(s)), s);
  s.studioWalks[1].gain = -5;
  assert.throws(() => backup(JSON.stringify(s)));
});
