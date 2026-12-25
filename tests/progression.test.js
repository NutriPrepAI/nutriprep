import test from "node:test";
import assert from "node:assert/strict";
import { normalise } from "../src/model.js";
import { nextTarget } from "../src/trainingStats.js";
const exercise = { name: "Bench press", target: 3 };
const saved = (day, weight, reps) => ({
  date: "2026-01-" + day,
  items: [
    { ...exercise, sets: reps.map((n) => ({ weight, reps: n, unit: "reps" })) },
  ],
});
const result = (history, settings = {}, item = exercise, session = {}) =>
  nextTarget(
    normalise({ studioSessions: history, ...settings }),
    item,
    session,
    "2026-01-12",
  );
const a = saved("06", 40, [12, 12, 12]);
const b = saved("09", 40, [12, 13, 12]);

test("Progress from first weight to more reps, confirm the range twice, then suggest a small load", () => {
  assert.equal(result([]).stage, "start");
  assert.equal(result([saved("09", 40, [12, 12])]).stage, "repeat");
  assert.equal(result([saved("09", 40, [12, 10, 11])]).reps, 11);
  assert.equal(result([a]).stage, "confirm");
  assert.equal(result([a, a]).stage, "confirm");
  const t = result([a, b]);
  assert.equal(t.stage, "raise");
  assert.equal(t.load, 42);
  assert.equal(t.reps, 8);
  assert.deepEqual(t.options, [0.25, 0.5, 1, 1.25, 2]);
  assert.equal(result([a, b, saved("11", 42, [8, 8, 8])]).reps, 9);
});
test("Never raise weights for partial, mixed, light, limited, timed or assistance sessions", () => {
  const mixed = structuredClone(b);
  mixed.items[0].sets[0].weight = 20;
  assert.equal(result([a, mixed]).stage, "mixed");
  assert.equal(result([mixed, b]).stage, "confirm");
  const incomplete = structuredClone(b);
  incomplete.items[0].target = 4;
  assert.equal(result([a, incomplete]).stage, "repeat");
  assert.equal(result([incomplete, b]).stage, "confirm");
  assert.equal(result([a, saved("07", 35, [12, 12, 12]), b]).stage, "confirm");
  assert.equal(result([a, b], { settings: { healthnotes: "Review" } }), null);
  assert.equal(result([a, b], {}, exercise, { adjusted: true }), null);
  for (const item of [
    { light: true },
    { name: "Plank" },
    { name: "Assisted pull-up" },
    { equipment: "Bodyweight" },
    { suggested: 8 },
  ]) {
    assert.equal(result([a, b], {}, { ...exercise, ...item }), null);
  }
  const t = result([
    saved("06", 4, [12, 12, 12]),
    saved("09", 4, [12, 12, 12]),
  ]);
  assert.equal(t.stage, "hold");
});
test("Strength uses 6–8 and coaching respects recovery days", () => {
  const history = [saved("06", 60, [8, 8, 8]), saved("09", 60, [8, 8, 8])];
  const prefs = { trainingPrefs: { goal: "Strength" } };
  const standard = result(history, prefs);
  assert.equal(standard.reps, 6);
  assert.ok(standard.load > 60 && standard.load <= 63);
  const coached = { ...prefs, trainerGoal: { start: "2026-01-05", months: 3 } };
  const it = { ...exercise, suggested: 8, reps: "6–8 reps" };
  assert.equal(result(history, coached, it, { phase: "Build" }).stage, "raise");
  assert.equal(result(history, coached, it, { phase: "Consolidate" }), null);
  assert.equal(
    result(
      history,
      { ...coached, habits: { "2026-01-12": { energy: "Low" } } },
      it,
      { phase: "Build" },
    ),
    null,
  );
});
