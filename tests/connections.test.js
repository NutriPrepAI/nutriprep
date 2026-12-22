import test from "node:test";
import assert from "node:assert/strict";
import { zipSync, strToU8 } from "fflate";
import { build } from "esbuild";
import { readAppleHealth } from "../src/appleHealth.js";
import {
  reviewActivities,
  saveActivities,
  allWorkouts,
} from "../src/activityImports.js";
import { normalise, backup } from "../src/model.js";
import { readStrava } from "../src/strava.js";
const date = "2026-03-01";
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE HealthData [<!ELEMENT HealthData ANY>]>
<HealthData locale="en_US">
<Record type="HKQuantityTypeIdentifierStepCount" sourceName="Watch" unit="count" startDate="2026-03-01 08:20:00 +1100" endDate="2026-03-01 08:25:00 +1100" value="81"/>
<Record type="HKQuantityTypeIdentifierStepCount" sourceName="Watch" unit="count" startDate="2026-03-01 08:20:00 +1100" endDate="2026-03-01 08:25:00 +1100" value="81"/>
<Record type="HKQuantityTypeIdentifierStepCount" sourceName="Watch" startDate="2026-03-01 10:00:00 +1100" value="367"/>
<Record type="HKQuantityTypeIdentifierStepCount" sourceName="Phone" startDate="2026-03-01 10:00:00 +1100" value="280"/>
<Record type="HKQuantityTypeIdentifierHeartRate" value="secret" />
<Workout workoutActivityType="HKWorkoutActivityTypeRunning" duration="1800" durationUnit="s" totalDistance="3200" totalDistanceUnit="m" startDate="2026-03-01 08:20:00 +1100"><WorkoutRoute sourceName="private"/></Workout>
</HealthData>`;
const file = new File([xml], "export.xml");
const options = {
  from: date,
  to: date,
  device: "Watch",
  includeWorkouts: true,
};
test("Apple Health XML and zip keep local dates, separate step sources and omit other health data", async () => {
  const direct = await readAppleHealth(file);
  const zip = new File(
    [
      zipSync({
        "apple_health_export/route.gpx": strToU8("private"),
        "apple_health_export/export.xml": strToU8(xml),
      }),
    ],
    "export.zip",
  );
  const unpacked = await readAppleHealth(zip);
  assert.deepEqual(unpacked, direct);
  assert.deepEqual(unpacked.devices, [
    { name: "Watch", days: [[date, 448]] },
    { name: "Phone", days: [[date, 280]] },
  ]);
  assert.deepEqual(unpacked.workouts, [
    {
      date: "2026-02-28T21:20:00.000Z",
      day: "Running",
      source: "Apple Health",
      localDate: date,
      minutes: 30,
      distanceKm: 3.2,
    },
  ]);
  assert.doesNotMatch(JSON.stringify(unpacked), /secret|private/);
});
test("Apple Health import protects existing steps, skips repeats, and merges only confirmed summaries", async () => {
  const s = normalise({
    steps: { [date]: 0 },
    health: { [date]: { weight: 63 } },
  });
  const data = await readAppleHealth(file);
  const p = reviewActivities(s, data, options);
  assert.deepEqual(p.steps, []);
  assert.equal(p.skippedSteps, 1);
  assert.equal(s.importedWorkouts.length, 0);
  saveActivities(s, p);
  assert.equal(s.steps[date], 0);
  assert.equal(allWorkouts(s).length, 1);
  const update = reviewActivities(s, data, { ...options, replace: true });
  assert.equal(update.duplicates, 1);
  saveActivities(s, update);
  assert.deepEqual(s.health[date], { weight: 63, steps: 448 });
  assert.deepEqual(backup(JSON.stringify(s)), s);
  const other = {
    devices: [],
    workouts: [
      { ...data.workouts[0], source: "Strava", externalId: "strava-1" },
    ],
  };
  assert.equal(reviewActivities(s, other, options).duplicates, 1);
  assert.equal(
    reviewActivities(normalise({}), data, { ...options, from: "2026-03-02" })
      .workouts.length,
    0,
  );
});
test("unsupported, incomplete or empty exports never reach review", async () => {
  for (const bad of [
    new File(["<HealthData>"], "export.xml"),
    new File(["<Other/>"], "export.xml"),
    new File(["<HealthData/>"], "export.xml"),
    new File(["hello"], "export.zip"),
  ])
    await assert.rejects(readAppleHealth(bad));
});
test("Strava rejects cross-account, expired, replayed or denied callbacks before the API", async () => {
  let saved;
  globalThis.sessionStorage = {
    getItem: () => saved,
    removeItem: () => (saved = null),
  };
  const user = { id: "test" };
  const valid = {
    state: "np-strava-abc",
    code: "a-code",
    scope: "read,activity:read",
  };
  let calls = 0;
  const invoke = async () => {
    calls++;
    return { workouts: [{ day: "Run" }] };
  };
  for (const modify of [
    { state: "wrong" },
    { user: "other" },
    { started: 1 },
  ]) {
    saved = JSON.stringify({
      state: valid.state,
      user: user.id,
      started: Date.now(),
      ...modify,
    });
    await assert.rejects(readStrava(user, valid, invoke));
  }
  saved = JSON.stringify({
    state: valid.state,
    user: user.id,
    started: Date.now(),
  });
  await assert.rejects(readStrava(user, { ...valid, scope: "read" }, invoke));
  assert.equal(calls, 0);
  saved = JSON.stringify({
    state: valid.state,
    user: user.id,
    started: Date.now(),
  });
  await readStrava(user, valid, invoke);
  await assert.rejects(readStrava(user, valid, invoke));
  assert.equal(calls, 1);
});
test("Strava server authenticates first, exchanges codes privately and excludes private data", async () => {
  const { outputFiles } = await build({
    entryPoints: ["supabase/functions/strava-sync/index.ts"],
    write: false,
    format: "esm",
  });
  let handler,
    configured = false;
  globalThis.Deno = {
    serve: (fn) => (handler = fn),
    env: {
      get: (k) =>
        k === "STRAVA_CLIENT_ID"
          ? configured
            ? "12345"
            : ""
          : "server-secret",
    },
  };
  await import(
    "data:text/javascript;base64," +
      Buffer.from(outputFiles[0].contents).toString("base64")
  );
  const log = [];
  globalThis.fetch = async (url, opts) => {
    log.push({ url, opts });
    if (url.endsWith("auth/v1/user"))
      return Response.json({
        id: "user",
        is_anonymous: opts.headers.authorization === "Bearer anonymous",
      });
    if (url.endsWith("/oauth/token"))
      return Response.json({
        access_token: "access",
        refresh_token: "refresh",
      });
    const activity = {
      id: 4,
      start_date: "2026-03-01T08:00:00Z",
      start_date_local: "2026-03-01T19:00:00Z",
      sport_type: "Run",
      moving_time: 1720,
      elapsed_time: 1800,
      distance: 5100,
      name: "private title",
      map: { polyline: "secret" },
    };
    return Response.json([activity, { ...activity, id: 6, private: true }]);
  };
  const request = async (action, token = "user") =>
    handler(
      new Request("https://example.invalid", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { authorization: "Bearer " + token } : {}),
        },
        body: JSON.stringify(action),
      }),
    );
  const config = { action: "configure" };
  assert.equal((await request(config, "")).status, 401);
  assert.equal((await request(config, "anonymous")).status, 403);
  assert.equal((await request(config)).status, 503);
  configured = true;
  assert.deepEqual(await (await request(config)).json(), { clientId: "12345" });
  assert.equal((await request({ action: "activities", code: "" })).status, 400);
  assert.ok(log.every((l) => l.url.endsWith("/auth/v1/user")));
  const r = await request({ action: "activities", code: "testcode123" });
  assert.deepEqual(await r.json(), {
    workouts: [
      {
        day: "Run",
        date: "2026-03-01T08:00:00.000Z",
        source: "Strava",
        localDate: "2026-03-01",
        minutes: 29,
        distanceKm: 5.1,
        externalId: "strava-4",
      },
    ],
  });
  assert.equal(log.at(-2).opts.body.get("client_secret"), "server-secret");
  assert.equal(log.at(-1).opts.headers.authorization, "Bearer access");
});
