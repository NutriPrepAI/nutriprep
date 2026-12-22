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
import { normalise, backup, localDay } from "../src/model.js";
import { readStrava, startStrava } from "../src/strava.js";
import { readStravaExport } from "../src/stravaExport.js";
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
const csv =
  "\ufeffActivity ID,Activity Date,Activity Name,Activity Type,Activity Description,Elapsed Time,Distance,Moving Time,Distance\r\n" +
  '987654321011,"Mar 1, 2026, 12:15:05 PM","private, route",TrailRun,"private\nnotes",1800,3.11,1701.0,5001.2\r\n' +
  '22,"28 Feb 2026, 09:56:01",private,Ride,,2400,9.0,,14485.2\r\n' +
  '23,"Feb 30, 2026, 7:52:00 AM",private,Run,,750,2.3,,3400\r\n';
test("Strava archive and CSV keep only summaries, handle duplicate Distance columns, UTC dates and invalid rows", async () => {
  const result = await readStravaExport(new File([csv], "activities.csv"));
  const archive = new File(
    [
      zipSync({
        "private/route.gpx": strToU8("private location"),
        "export/activities.csv": strToU8(csv),
        "export/profile.csv": strToU8("private profile"),
      }),
    ],
    "export.zip",
  );
  assert.deepEqual(await readStravaExport(archive), result);
  assert.equal(result.skippedRows, 1);
  assert.equal(result.workouts.length, 2);
  assert.deepEqual(result.workouts[0], {
    source: "Strava",
    externalId: "strava-987654321011",
    day: "Trail Run",
    date: "2026-03-01T12:15:05.000Z",
    localDate: localDay(new Date("2026-03-01T12:15:05Z")),
    minutes: 28,
    distanceKm: 5,
  });
  assert.equal(result.workouts[1].minutes, 40);
  assert.equal(result.workouts[1].distanceKm, 14.49);
  assert.doesNotMatch(JSON.stringify(result), /private|route|notes/);
  const s = normalise({
    importedWorkouts: [
      { ...result.workouts[0], date: "2026-03-01T08:00:00.000Z" },
    ],
  });
  const review = reviewActivities(s, result, {
    ...options,
    from: "2026-02-01",
    to: "2026-03-10",
  });
  assert.equal(review.duplicates, 1);
  assert.deepEqual(review.workouts, [result.workouts[1]]);
  saveActivities(s, review);
  assert.deepEqual(backup(JSON.stringify(s)), s);
});
test("Strava uses labelled units and ignores ambiguous distances and invalid durations", async () => {
  const header =
    "Activity ID,Activity Date,Activity Type,Elapsed Time,Distance";
  const body =
    "\n1,2026-01-31T01:02:03+11:00,Run,1800,4.9\n2,2026-01-31T00:00:00Z,Run,0,0\n3,2026-01-31T00:00:00Z,Run,700000,0";
  const read = (unit) =>
    readStravaExport(new File([header + unit + body], "activities.csv"));
  const result = await read("");
  assert.equal(result.skippedRows, 2);
  assert.equal(result.workouts[0].date, "2026-01-30T14:02:03.000Z");
  assert.equal(result.workouts[0].distanceKm, undefined);
  assert.equal((await read(" (km)")).workouts[0].distanceKm, 4.9);
});
test("Strava rejects unrelated, oversize, empty or malformed exports", async () => {
  for (const bad of [
    new File([""], "activities.csv"),
    new File(["day,steps\n2026-01-01,22"], "activities.csv"),
    new File([csv + '33,"incomplete'], "activities.csv"),
    new File([csv], "activities.xml"),
    new File([zipSync({ "profile.csv": strToU8(csv) })], "export.zip"),
    { name: "activities.csv", size: 17 * 1024 ** 2 },
  ])
    await assert.rejects(readStravaExport(bad));
});
test("cancelled Strava sign-in cannot redirect even when configure resolves late", async () => {
  const controller = new AbortController();
  await assert.rejects(
    startStrava(
      { id: "user" },
      async () => {
        controller.abort();
        return { clientId: "123" };
      },
      controller.signal,
    ),
    { name: "AbortError" },
  );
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
    { started: undefined },
    { started: Date.now() + 60000 },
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
  const missing = await request(config);
  assert.equal(missing.status, 503);
  assert.equal((await missing.json()).code, "STRAVA_SETUP_REQUIRED");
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
