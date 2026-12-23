import { test } from "node:test";
import assert from "node:assert/strict";
import { normalise, plan, backup } from "../src/model.js";
import { dailyMessage, milestone } from "../src/goals.js";
import { endDate, programStatus } from "../src/program.js";
import { readAppleHealth } from "../src/appleHealth.js";
import { reviewActivities, saveActivities } from "../src/activityImports.js";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
const day = "2026-01-05";
const record = () =>
  normalise({
    trainerGoal: { months: 3, start: day },
    trainingPrefs: { goal: "Strength" },
    studioTraining: { days: [0, 2, 4], split: "Full body" },
  });
test("Calendar goals, weekly session targets, logged sets, fatigue, deload and end of program", () => {
  assert.equal(endDate("2024-01-31", 1), "2024-02-29");
  const s = record();
  assert.equal(programStatus(s, day).target, 39);
  const x = plan(s, 0, day).items[0];
  assert.equal(x.target, 2);
  assert.equal(x.rest, 120);
  assert.deepEqual(plan(s, 1, day).items, []);
  for (const date of [day, day, "2026-01-07"])
    s.studioSessions.push({
      date,
      items: [{ ...x, sets: [{ reps: 6 }, { reps: 6 }] }],
    });
  assert.equal(programStatus(s, "2026-01-12").done, 2);
  const next = plan(s, 0, "2026-01-12").items[0];
  assert.equal(next.suggested, 7);
  assert.equal(next.target, 3);
  assert.equal(plan(s, 0, "2026-01-26").items[0].target, 1);
  s.habits["2026-01-12"] = { energy: "Low" };
  assert.equal(plan(s, 0, "2026-01-12").items[0].target, 1);
  assert.equal(plan(s, 0, "2026-04-05").coached, undefined);
  s.trainerGoal.months = 6;
  assert.equal(programStatus(s, day).weeks, 26);
  assert.deepEqual(backup(JSON.stringify(s)).trainerGoal, s.trainerGoal);
});
test("Goals select different movements and preserve equipment, custom sets and health limits", () => {
  const s = record();
  const strength = plan(s, 0, day);
  s.trainingPrefs.goal = "Endurance";
  assert.notDeepEqual(
    plan(s, 0, day).items.map((x) => x.name),
    strength.items.map((x) => x.name),
  );
  s.trainingPrefs.equipment = ["Bodyweight"];
  assert.ok(plan(s, 0, day).items.every((x) => x.equipment === "Bodyweight"));
  s.studioTraining.custom[0] = [{ name: "Push-up", target: 1 }];
  assert.equal(plan(s, 0, day).items[0].target, 1);
  s.trainingPrefs = { conditions: ["Shoulder injury"], tailor: true };
  const limited = plan(s, 0, day);
  delete s.trainerGoal;
  assert.deepEqual(plan(s, 0, day), limited);
});
test("Daily praise happens on reaching a target, never on editing the target or resaving", () => {
  const a = record(),
    b = record();
  b.steps[day] = 8000;
  assert.equal(milestone(a, b, day).key, "stepGoal");
  assert.equal(milestone(b, b, day), null);
  a.settings.stepGoal = 10000;
  a.steps[day] = 8000;
  assert.equal(milestone(a, b, day), null);
  assert.notEqual(dailyMessage(day), dailyMessage("2026-01-06"));
});
test("RENPHO via Health selects latest daily percentage by source, keeps existing values by default", async () => {
  const xml =
    "<HealthData>" +
    [
      ["09", "0.229"],
      ["07", "21"],
      ["10", "123"],
    ]
      .map(
        ([hour, v]) =>
          '<Record type="HKQuantityTypeIdentifierBodyFatPercentage" unit="%" value="' +
          v +
          '" startDate="' +
          day +
          " " +
          hour +
          ':01:00 +1100" sourceName="RENPHO Health"/>',
      )
      .join("") +
    "</HealthData>";
  const data = await readAppleHealth(new File([xml], "export.xml"));
  const s = record();
  s.health[day] = { weight: 65, fat: 20 };
  const options = { from: day, to: day };
  assert.equal(reviewActivities(s, data, options).bodyFat.length, 0);
  options.fatDevice = "RENPHO Health";
  assert.equal(reviewActivities(s, data, options).keptFat, 1);
  options.replaceFat = true;
  saveActivities(s, reviewActivities(s, data, options));
  assert.deepEqual(s.health[day], { weight: 65, fat: 22.9 });
});
test("Push opt-in, permission refusal, time changes and pause use a single generic schedule", async () => {
  let allowed = false,
    rows = [],
    writes = 0;
  const subscription = { endpoint: "mock", toJSON: () => ({}) };
  const window = {
    npAuth: { getSession: async () => ({ user: { id: "sample" } }) },
    NP_CONFIG: { url: "https://example.invalid", key: "test" },
    Notification: {
      requestPermission: async () => (allowed ? "granted" : "denied"),
    },
    PushManager: {},
  };
  const navigator = {
    serviceWorker: {
      register: async () => {},
      ready: Promise.resolve({
        pushManager: { getSubscription: async () => subscription },
      }),
    },
  };
  const fetch = async (url, { method, body }) => {
    if (url.includes("push_reminders") && method !== "GET") {
      writes++;
      rows = [{ ...rows[0], ...JSON.parse(body) }];
    }
    return {
      ok: true,
      json: async () =>
        url.includes("send-push") ? { publicKey: "YWJj" } : rows,
    };
  };
  runInNewContext(readFileSync("notifications.js", "utf8"), {
    window,
    document: { getElementById: () => true },
    navigator,
    Notification: window.Notification,
    fetch,
    atob,
  });
  const params = {
    userId: "sample",
    enabled: true,
    time: "08:00",
    zone: "Australia/Sydney",
  };
  assert.equal(writes, 0);
  await assert.rejects(window.npDailyPush.save(params), /off/);
  assert.equal(writes, 0);
  allowed = true;
  const first = await window.npDailyPush.save(params);
  assert.equal(first.reminder_type, "daily_cheer");
  assert.equal(first.days.length, 7);
  assert.equal(
    (await window.npDailyPush.save({ ...params, time: "09:15" })).reminder_time,
    "09:15",
  );
  assert.equal(
    (await window.npDailyPush.save({ ...params, enabled: false })).enabled,
    false,
  );
  assert.equal(writes, 3);
  const handlers = {};
  let received;
  runInNewContext(readFileSync("sw.js", "utf8"), {
    self: {
      addEventListener: (k, v) => (handlers[k] = v),
      registration: {
        showNotification: (title, options) => {
          received = options.body;
        },
      },
    },
  });
  handlers.push({
    data: { json: () => ({ title: first.title, body: first.message }) },
    waitUntil() {},
  });
  const now = new Date();
  assert.equal(
    received,
    dailyMessage(
      new Date(now - now.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 10),
    ),
  );
});
