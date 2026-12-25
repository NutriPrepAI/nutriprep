import test from "node:test";
import assert from "node:assert/strict";
import {
  demo,
  localDay,
  weekday,
  movements,
  normalise,
  plan,
  musclePairs,
  backup,
} from "../src/model.js";
import { gentleGuide } from "../src/gentle.js";
import { exerciseDemo } from "../src/exerciseDemos.js";
import {
  regions,
  conditions,
  limits,
  preferences,
  tailoredPool,
  withYogaDay,
  review,
} from "../src/adaptations.js";

const paired = () =>
  normalise({
    studioTraining: { split: "Muscle pairs", days: [0, 2, 4, 6] },
  });
function adjusted(selected = [], options = {}) {
  const s = paired();
  s.trainingPrefs = { tailor: true, conditions: selected, ...options };
  return s;
}
const named = (items) => items.map((x) => x.name);

test("muscle pairs rotate by training day and cover both muscles in each session", () => {
  const s = paired();
  for (const [index, day] of s.studioTraining.days.entries()) {
    const p = plan(s, day);
    assert.equal(p.focus, musclePairs[index % 3]);
    for (const group of p.focus.split(" & "))
      assert.ok(p.items.some((x) => x.group === group));
    assert.equal(new Set(named(p.items)).size, 5);
    assert.ok(p.items.every((x) => exerciseDemo(x.name)));
  }
  assert.deepEqual(plan(s, 1), { focus: "Rest & recovery", items: [] });
  s.studioTraining.assign = { 0: "Legs & Core" };
  assert.equal(plan(s, 0).focus, "Legs & Core");
  assert.equal(plan(s, 2).focus, "Chest & Triceps");
  s.trainingPrefs = { equipment: ["Dumbbells"] };
  assert.deepEqual(plan(s, 0).missing, ["Core"]);
  assert.ok(plan(s, 0).items.every((x) => x.equipment === "Dumbbells"));
});

test("custom days keep separate saved exercises for each focus through a backup", () => {
  const s = paired();
  s.studioTraining.split = "Custom";
  s.studioTraining.assign = {
    0: "Back & Biceps",
    2: "Chest & Triceps",
    4: "Legs & Core",
  };
  s.studioTraining.focusWorkouts = {
    0: { "Back & Biceps": [{ name: "Hammer curl", target: 4 }] },
  };
  assert.equal(plan(s, 0).items[0].target, 4);
  s.studioTraining.assign[0] = "Chest & Triceps";
  assert.ok(
    plan(s, 0).items.every((x) => ["Chest", "Triceps"].includes(x.group)),
  );
  s.studioTraining.assign[0] = "Back & Biceps";
  assert.deepEqual(plan(backup(JSON.stringify(s)), 0), plan(s, 0));
  assert.equal(plan(s, 0).items[0].name, "Hammer curl");
  s.studioTraining.focusWorkouts[0]["Back & Biceps"] = [null];
  assert.throws(() => backup(JSON.stringify(s)), /Backup validation failed/);
});

test("every supported injury, condition and movement limit uses light exercises with videos or illustrated instructions and preserves rest", () => {
  for (const choice of Object.keys({ ...regions, ...conditions, ...limits })) {
    const s =
      choice in limits
        ? adjusted([], { limits: [choice] })
        : adjusted([choice]);
    const pool = tailoredPool(s, movements);
    assert.ok(pool.length > 0, choice);
    assert.equal(preferences(s).guidance.length, 1);
    for (const day of s.studioTraining.days) {
      const p = plan(s, day);
      assert.ok(p.adjusted && p.items.length && !p.blocked, choice);
      assert.ok(
        p.items.every(
          (x) =>
            named(pool).includes(x.name) &&
            x.target === 1 &&
            x.light &&
            (x.gentle
              ? gentleGuide(x)?.steps.length === 3
              : exerciseDemo(x.name)),
        ),
      );
      assert.ok(!p.omitted.some((x) => named(p.items).includes(x)));
    }
    assert.deepEqual(plan(s, 1), { focus: "Rest & recovery", items: [] });
  }
});

test("health adjustments respect injuries, available equipment and movement limits together", () => {
  const s = adjusted(["High blood pressure"]);
  const p = plan(s, 0);
  assert.equal(p.items[0].name, "Cycling");
  assert.match(p.items[0].reps, /easy min/);
  assert.deepEqual(
    p.items.map((x) => x.group),
    ["Cardio", "Back", "Biceps"],
  );
  s.trainingPrefs.conditions.push("Knee pain");
  s.trainingPrefs.limits = ["No standing"];
  assert.deepEqual(named(tailoredPool(s, movements).filter((x) => !x.gentle)), [
    "Chest press",
  ]);
  s.trainingPrefs.equipment = ["Bodyweight"];
  assert.ok(plan(s, 0).chairYoga);
  assert.ok(
    plan(s, 0).items.every(
      (x) => x.equipment === "Bodyweight" && x.group === "Chair yoga",
    ),
  );
  delete s.trainingPrefs.equipment;
  s.trainingPrefs.conditions.push("Shoulder injury");
  assert.ok(tailoredPool(s, movements).every((x) => x.gentle));
  assert.ok(
    plan(s, 4).items.some((x) => x.name === "Supported knee extension"),
  );
  s.trainingPrefs.equipment = ["Machines"];
  assert.deepEqual(tailoredPool(s, movements), []);
  assert.equal(plan(s, 4).blocked, true);
  assert.ok(plan(s, 4).bodyweightOff);
});

test("a shoulder restriction replaces pressing without changing the custom routine or history", () => {
  const s = demo();
  const today = weekday(localDay());
  const before = structuredClone(s);
  s.trainingPrefs = { conditions: ["Shoulder injury"], tailor: true };
  const p = plan(s, today);
  assert.equal(p.focus, "Push");
  assert.deepEqual(named(p.items), [
    "Supported shoulder blade glide",
    "Supported elbow extension",
  ]);
  assert.ok(p.items.every((x) => x.gentle && x.light && x.target === 1));
  assert.ok(
    !tailoredPool(s, movements).some((x) =>
      /press|pushdown|row|fly|lateral raise/i.test(x.name),
    ),
  );
  assert.ok(!plan(s, (today + 1) % 7).items.some((x) => x.group === "Legs"));
  s.trainingPrefs.equipment = ["Machines"];
  const unavailable = plan(s, today);
  assert.equal(unavailable.focus, "Push");
  assert.ok(unavailable.blocked && !unavailable.items.length);
  delete s.trainingPrefs.equipment;
  assert.deepEqual(p.omitted, before.studioTraining.custom[today]);
  assert.deepEqual(s.studioTraining, before.studioTraining);
  assert.deepEqual(s.studioSessions, before.studioSessions);
  s.trainingPrefs.conditions = [];
  assert.deepEqual(plan(s, today), plan(before, today));
});

test("existing restrictions stay opt-in, recognised aliases combine, and notes or unrecognised conditions pause generation", () => {
  const s = paired();
  s.settings.conditions = ["hypertension", "knee injury"];
  assert.equal(preferences(s).enabled, false);
  assert.equal(plan(s, 0).blocked, true);
  s.trainingPrefs = { tailor: true, conditions: ["Knee pain"] };
  assert.deepEqual(preferences(s).selected, [
    "High blood pressure",
    "Knee pain",
  ]);
  assert.ok(!named(plan(s, 0).items).includes("Cycling"));
  s.studioTraining.custom[0] = ["Squat"];
  for (const condition of [...review, "An unrecognised diagnosis"]) {
    s.trainingPrefs.conditions = [condition];
    assert.equal(preferences(s).needsReview, true);
    assert.deepEqual(plan(s, 0).items, []);
    assert.equal(plan(s, 0).blocked, true);
  }
  s.trainingPrefs.conditions = [];
  s.settings.healthnotes = "Limits specified separately";
  assert.ok(plan(s, 0).blocked);
  delete s.settings.healthnotes;
  s.trainingPrefs.notes = "See clinician";
  assert.ok(plan(s, 0).blocked);
});

test("every affected area has a seated option on a relevant day with all four movement limits", () => {
  const cases = [
    ["Knee pain", "Legs", "Supported knee extension"],
    ["Shoulder injury", "Push", "Supported shoulder blade glide"],
    ["Back pain", "Pull", "Supported rib breathing"],
    ["Neck pain", "Push", "Supported neck relaxation"],
    ["Wrist or elbow injury", "Pull", "Supported hand opening"],
    ["Hip or ankle injury", "Legs", "Supported ankle pumps"],
  ];
  assert.deepEqual(
    cases.map(([label]) => label),
    Object.keys(regions),
  );
  for (const [label, focus, movement] of cases) {
    const s = adjusted([label], {
      limits: Object.keys(limits),
      equipment: ["Bodyweight"],
    });
    s.studioTraining.assign = { 0: focus };
    const p = plan(s, 0);
    assert.equal(p.focus, focus);
    assert.ok(named(p.items).includes(movement), label);
    assert.ok(
      p.items.every(
        (x) =>
          x.light &&
          x.gentle &&
          gentleGuide(x).why &&
          gentleGuide(x).steps.length === 3,
      ),
    );
    assert.ok(p.canChooseYoga);
    s.trainingPrefs = withYogaDay(s.trainingPrefs, 0, true);
    const yoga = plan(s, 0);
    assert.ok(yoga.chairYoga);
    assert.ok(
      yoga.items.length >= 3 &&
        yoga.items.every((x) => x.group === "Chair yoga" && x.gentle),
    );
    assert.equal(plan(s, 1).items.length, 0);
    assert.equal(plan(s, 2).chairYoga, false);
    assert.deepEqual(plan(backup(JSON.stringify(s)), 0), yoga);
    s.trainingPrefs = withYogaDay(s.trainingPrefs, 0, false);
    assert.deepEqual(plan(s, 0), p);
  }
});

test("combined restrictions still exclude conflicting guides, including a saved yoga day", () => {
  const s = adjusted(
    [
      "shoulder pain",
      "elbow injury",
      "Neck pain",
      "Knee pain",
      "Back pain",
      "Hip or ankle injury",
    ],
    { yogaDays: [0] },
  );
  const pool = tailoredPool(s, movements);
  assert.ok(pool.every((x) => x.gentle));
  assert.ok(
    !pool.some((x) =>
      /cat–cow|elbow|shoulder blade|knee extension|heel slide/i.test(x.name),
    ),
  );
  assert.ok(plan(s, 0).chairYoga);
  s.settings.conditions = ["Recent surgery"];
  assert.deepEqual(tailoredPool(s, movements), []);
  assert.equal(plan(s, 0).blocked, true);
  assert.equal(plan(s, 0).chairYoga, false);
  s.settings.conditions = [];
  s.trainingPrefs.notes = "Personal restrictions";
  assert.deepEqual(plan(s, 0).items, []);
});
