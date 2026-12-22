import test from "node:test";
import assert from "node:assert/strict";
import {
  demo,
  normalise,
  backup,
  delta,
  plan,
  weekday,
  splits,
  estimate,
  fromRecipe,
  groceries,
  total,
  water,
  matches,
  localDay,
} from "../src/model.js";
import { recipes } from "../src/catalog.js";
import { applyHealth, parseHealth } from "../src/health.js";
import { writer } from "../src/store.js";
test("legacy account values and unknown fields survive a new edit", () => {
  const before = {
    settings: { name: "Original", extra: 123 },
    unknown: [1],
    habits: { a: { water: 4 } },
    work: [{ entries: [] }],
    meals: {},
    schedule: { days: [0], split: "Full body" },
    customWorkouts: { 0: [{ name: "Custom movement", target: 5 }] },
  };
  const s = normalise(before);
  s.settings.name = "Other";
  assert.equal(before.settings.name, "Original");
  assert.deepEqual(s.unknown, [1]);
  assert.equal(water(s, "a"), 1000);
  assert.equal(plan(s, 0).items[0].target, 5);
  assert.equal(s.settings.extra, 123);
  assert.deepEqual(backup(JSON.stringify(s)), s);
});
test("invalid backup does not initialise an empty account", () => {
  for (const v of ["{}", "null", '{"settings":{},"meals":{"d":9},"work":[]}'])
    assert.throws(() => backup(v));
});
test("calendar arithmetic covers leap days, boundaries and Monday indexing", () => {
  assert.equal(delta("2024-03-01", -1), "2024-02-29");
  assert.equal(delta("2024-12-31", 1), "2025-01-01");
  assert.equal(weekday("2024-12-30"), 0);
});
test("the sample is isolated and its totals match its visible diary", () => {
  const s = demo();
  assert.equal(total(s.meals[localDay()]).cal, 1240);
  assert.deepEqual(normalise({}).meals, {});
});
test("recipe portions and combined ingredients scale consistently", () => {
  assert.equal(fromRecipe({ i: 0, q: 0.5 }).cal, 247.5);
  assert.equal(
    new Map(
      groceries([
        { i: 0, q: 0.5 },
        { i: 1, q: 1 },
      ]),
    ).get("Dry rice"),
    90,
  );
  assert.equal(matches(recipes[1], "Vegan"), false);
  assert.equal(matches(recipes[8], "Vegan"), true);
});
test("Gemini portions rescale all nutrient totals and reject malformed food", () => {
  const item = {
    name: "rice",
    grams: 100,
    calories: 130,
    protein: 3,
    carbs: 28,
    fat: 0.2,
    fibre: 1,
  };
  assert.equal(estimate({ items: [item] }, [75]).cal, 97.5);
  for (const partial of [
    { grams: 0 },
    { protein: null },
    { fat: -1 },
    { calories: "10" },
  ])
    assert.throws(() => estimate({ items: [{ ...item, ...partial }] }));
  assert.throws(() => estimate({ isFood: false, items: [item] }));
});
test("ten workout splits, rest days and restrictions", () => {
  const s = normalise({});
  assert.equal(Object.keys(splits).length, 10);
  for (const split of Object.keys(splits)) {
    s.studioTraining.split = split;
    assert.ok(plan(s, 0).items.length > 0);
    assert.equal(plan(s, 2).items.length, 0);
  }
  s.settings.conditions = ["Knee pain"];
  assert.equal(plan(s, 0).blocked, true);
  s.studioTraining.custom[0] = ["Hand cycle"];
  assert.equal(plan(s, 0).items[0].name, "Hand cycle");
});
test("health import merges fields without replacing sleep or body metrics", () => {
  const s = normalise({ health: { "2026-01-01": { fat: 20 } } });
  applyHealth(s, parseHealth("date,weight,steps\n2026-01-01,60,2212"));
  assert.equal(s.steps["2026-01-01"], 2212);
  assert.equal(s.health["2026-01-01"].fat, 20);
  assert.throws(() => parseHealth('[{"date":"2026-02-31","fat":20}]'));
  assert.throws(() => parseHealth("date,weight\n2026-01-01,-1"));
});
test("saves are ordered and coalesced, conflicts stop automatic overwrites", async () => {
  const updates = [],
    states = [];
  const queue = writer(
    2,
    async (data, rev) => {
      updates.push([data, rev]);
      return rev === 3 ? null : { revision: rev + 1 };
    },
    (v) => states.push(v),
  );
  queue.save("a");
  queue.save("b");
  await queue.save("c");
  assert.deepEqual(updates, [
    ["a", 2],
    ["c", 3],
  ]);
  assert.equal(states.at(-1), "conflict");
  await queue.save("d");
  assert.equal(updates.length, 2);
  assert.ok(queue.dirty());
});
test("a failed save can retry the same revision", async () => {
  let attempt = 0;
  const q = writer(
    4,
    async (v, rev) => {
      assert.equal(rev, 4);
      if (!attempt++) throw Error();
      return { revision: 5 };
    },
    () => {},
  );
  await q.save({});
  assert.ok(q.dirty());
  await q.flush();
  assert.ok(!q.dirty());
});
test("generated plans honour diet, servings and target changes", async () => {
  const { generatePlan, defaults } = await import("../src/model.js");
  const pool = recipes
    .map((r, i) => i)
    .filter((i) => matches(recipes[i], "Vegan"));
  const small = generatePlan(pool, defaults, () => 0.4);
  const larger = generatePlan(pool, { ...defaults, cal: 2500 }, () => 0.4);
  assert.equal(small.length, 4);
  assert.ok(small.every((x) => pool.includes(x.i) && (x.q * 4) % 1 === 0));
  assert.ok(
    total(larger.map(fromRecipe)).cal > total(small.map(fromRecipe)).cal,
  );
});
test("backups retain current history and reject malformed sessions", () => {
  const data = demo();
  assert.deepEqual(backup(JSON.stringify(data)), data);
  data.studioActive = { items: [{}] };
  assert.throws(() => backup(JSON.stringify(data)));
});

test("restore rejects unusable active sessions and broken custom plans before a replacement", () => {
  const data = demo();
  const item = { name: "Bench press", sets: [{ weight: 10, reps: 8 }] };
  data.studioActive = { items: [item], index: 0 };
  assert.deepEqual(backup(JSON.stringify(data)), data);
  data.studioActive.index = 1;
  assert.throws(() => backup(JSON.stringify(data)));
  data.studioActive = { items: [], index: 0 };
  assert.throws(() => backup(JSON.stringify(data)));
  delete data.studioActive;
  data.studioTraining.custom[2] = [null];
  assert.throws(() => backup(JSON.stringify(data)));
});
