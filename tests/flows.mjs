import { verifyWalk } from "./walk.mjs";
import { verifyPlayback } from "./playback.mjs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { once } from "node:events";
const proc = spawn(process.execPath, ["preview.mjs"], {
  env: { ...process.env, PORT: "4315" },
});
const address = "http://127.0.0.1:4315/";
const executablePath =
  process.env.CHROMIUM_PATH ||
  (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined);
let browser;
try {
  await Promise.race([
    once(proc.stdout, "data"),
    once(proc, "exit").then(() => {
      throw Error("Preview server unavailable");
    }),
  ]);
  browser = await chromium.launch({ executablePath });
  await verifyWalk(browser, address);
  const errors = [];
  let p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  function init() {
    p.setDefaultTimeout(4500);
    p.on("pageerror", (err) => errors.push(err.message));
    p.on("dialog", (d) => d.accept());
  }
  init();
  const btn = (name) => p.getByRole("button", { name, exact: true });
  const click = async (name) => btn(name).first().click();
  const field = (label) => p.getByLabel(label, { exact: true });
  const nav = (t) => p.locator("nav").getByText(t, { exact: true }).click();
  const text = (t) => p.getByText(t, { exact: true }).first().waitFor();
  const modal = () => p.getByRole("dialog");
  const record = () =>
    p.evaluate(() =>
      JSON.parse(localStorage.getItem("nutriprep:studio:sample:v23")),
    );
  const videos = [];
  p.on("request", (req) => {
    if (req.url().endsWith(".mp4")) videos.push(req.url());
  });
  await p.goto(address);
  await text("1,240");
  await p.setViewportSize({ width: 1280, height: 860 });
  const today = await field("Diary date").inputValue();
  await click("Previous day");
  await text("Your daily overview");
  const previous = await field("Diary date").inputValue();
  assert.notEqual(previous, today);
  await click("Next day");
  assert.equal(await field("Diary date").inputValue(), today);
  await p.setViewportSize({ width: 390, height: 844 });
  await field("Diary date").fill(previous);
  await text("Your daily overview");
  await p.locator(".stat").filter({ hasText: "Steps" }).click();
  await field("Daily step total").fill("0");
  await click("Save steps");
  const healthRecord = await record();
  assert.equal(healthRecord.steps[previous], 0);
  assert.equal(healthRecord.health[previous].steps, 0);
  assert.equal(healthRecord.steps[today], 6450);
  assert.equal(healthRecord.studioWater[previous], undefined);
  await nav("Home");
  await nav("Progress");
  await p.getByRole("combobox", { name: "Metric" }).selectOption("Steps");
  const average =
    Math.round(
      (Object.values(healthRecord.steps).reduce((a, b) => a + b, 0) * 10) / 7,
    ) / 10;
  await text(average + " steps · Average on logged days");
  await nav("Home");
  await text("1,240");
  console.log(
    "PASS dashboard dates, isolated daily steps and logged zero in trends",
  );
  await click("AI Scan");
  await click("Try sample portions");
  await field("Chickpeas (g)").fill("75");
  await click("Review & log");
  assert.equal(await field("Calories (kcal)").inputValue(), "281");
  await click("Close");
  await p.route("https://world.openfoodfacts.org/**", (r) =>
    r.fulfill({
      json: {
        product: {
          product_name: "Test oats",
          nutriments: { "energy-kcal_100g": 380, proteins_100g: 12 },
        },
      },
    }),
  );
  await click("Log Food");
  await click("Barcode");
  await field("Product barcode").fill("1234567890123");
  await click("Find product");
  assert.equal(await field("Calories (kcal)").inputValue(), "380");
  await click("Close");
  console.log("PASS sample portions and mocked Open Food Facts lookup");
  await click("Log Food");
  await field("Food name").fill("Test porridge");
  await field("Calories (kcal)").fill("210");
  await field("Protein (g)").fill("20");
  await field("Save as favourite").check();
  await click("Add to diary");
  await text("1,450");
  await p.reload();
  await text("1,450");
  await p.getByText("Test porridge").click();
  await field("Servings").fill("2");
  await click("Save changes");
  await text("1,660");
  await p.getByText("Test porridge").click();
  await click("Delete entry");
  await text("1,240");
  await nav("Food");
  await click("Favourites");
  await modal().getByText("Test porridge").click();
  await click("Add to diary");
  await click("Copy yesterday");
  await click("Copy meals");
  assert.equal(Object.values((await record()).meals).at(0).length, 8);
  await click("Meal Plan");
  await click("Generate day plan");
  await click("Save & view grocery list");
  await p.getByRole("checkbox").first().check();
  assert.ok(
    Object.values((await record()).groceries).some((x) =>
      Object.values(x).includes(true),
    ),
  );
  console.log(
    "PASS diary add/edit/remove, persistence, favourites, copy and groceries",
  );
  await nav("Workout");
  const beforeDemos = await record();
  await click("Exercises");
  assert.equal(await p.locator(".exercise-tile").count(), 45);
  await p.getByRole("combobox", { name: "Equipment" }).selectOption("Bands");
  await p.getByRole("combobox", { name: "Muscle group" }).selectOption("Back");
  assert.equal(await p.locator(".exercise-tile").count(), 1);
  assert.deepEqual(videos, []);
  await p.getByText("Band row", { exact: true }).click();
  const player = () => modal().locator("video");
  const playing = () =>
    p.waitForFunction(
      () => document.querySelector("dialog video")?.currentTime > 0.1,
    );
  await playing();
  assert.ok(
    await player().evaluate(
      (v) => v.playsInline && v.loop && v.muted && v.controls,
    ),
  );
  assert.equal(await modal().locator(".exercise-steps li").count(), 3);
  await click("0.5×");
  assert.equal(await player().evaluate((v) => v.playbackRate), 0.5);
  await click("Loop");
  assert.equal(await player().evaluate((v) => v.loop), false);
  await click("Close");
  await p.getByRole("combobox", { name: "Equipment" }).selectOption("All");
  await field("Find an exercise").fill("seated row");
  await p.getByText("Seated row", { exact: true }).click();
  await click("My sets");
  await text("25 kg × 10 reps · 25 kg × 10 reps");
  await click("Close");
  await click("My Plan");
  await p.getByText("Bench press", { exact: true }).click();
  await playing();
  await click("Photos");
  await modal()
    .locator(".sequence img")
    .last()
    .evaluate((img) => img.decode());
  await click("Close");
  assert.deepEqual(await record(), beforeDemos);
  await click("Start Workout");
  await click("Begin session");
  await field("Weight (kg)").fill("37.5");
  await click("Watch demo");
  await playing();
  await click("Close");
  assert.equal(await field("Weight (kg)").inputValue(), "37.5");
  await click("Log set");
  await click("Skip rest");
  await click("Next");
  await click("Previous");
  await p.reload();
  await nav("Workout");
  await text("Set 1 · 37.5 kg × 10 reps");
  await click("Swap exercise");
  await modal().getByText("Push-up", { exact: true }).click();
  await click("Log set");
  await click("Finish workout");
  await click("Save workout");
  const latest = (await record()).studioSessions.at(-1);
  assert.equal(latest.items[0].sets[0].weight, 37.5);
  assert.equal(latest.items[1].name, "Push-up");
  await click("My Plan");
  await click("Change Plan");
  await p
    .getByRole("combobox", { name: "Training split" })
    .selectOption("Upper / Lower");
  await click("Save plan");
  await click("Edit");
  await field("Custom exercise").fill("Test movement");
  await click("Add");
  await click("Save exercises");
  await text("Test movement");
  await p.getByText("Test movement", { exact: true }).click();
  assert.equal(await player().count(), 0);
  assert.equal(await modal().locator("a").count(), 0);
  await click("Close");
  console.log(
    "PASS training, set timer, resume, swap, history and custom exercises",
  );
  await nav("Progress");
  await click("Import");
  await modal()
    .locator("input[type=file]")
    .setInputFiles("health-import-example.csv");
  await modal().waitFor({ state: "hidden" });
  assert.equal((await record()).health["2026-12-01"].weight, 63);
  await click("Daily check-in");
  await field("Steps").fill("7654");
  await p
    .getByRole("combobox", { name: "Stress (1 low – 5 high)" })
    .selectOption("5");
  await click("+ 250 ml");
  await click("Save check-in");
  await nav("Home");
  await p.locator(".stat").getByText(/7,654/).waitFor();
  await p.locator(".steps-card").getByText(/7,654/).waitFor();
  await p.getByText(/1\.75/).waitFor();
  await p.locator(".coach-banner").click();
  await field("Question").fill("Workout?");
  await click("Send");
  await p.locator(".assistant").waitFor();
  await click("Close");
  await nav("Profile");
  await click("Settings");
  await field("Name").fill("Test member");
  await click("Save goals");
  await text("Test member");
  await p.getByText("Supplements", { exact: true }).click();
  await p.getByText("Add supplement", { exact: true }).first().click();
  await field("Name").fill("Vitamin");
  await field("Label or prescribed dose").fill("one");
  await field("Include in diary when taken").check();
  await click("Add supplement");
  await p.getByText("Vitamin · one").click();
  assert.ok(
    Object.values((await record()).meals)[0].some((m) => m.name === "Vitamin"),
  );
  await click("Close");
  await p.getByText("Account & Backup").click();
  const [file] = await Promise.all([
    p.waitForEvent("download"),
    click("Export backup"),
  ]);
  assert.match(file.suggestedFilename(), /nutriprep-.*json/);
  await click("Close");
  console.log(
    "PASS check-in, local coach, profile, supplement diary and backup",
  );
  for (const width of [320, 375, 390, 740, 768, 1024, 1440]) {
    await p.setViewportSize({ width, height: 840 });
    for (const t of ["Home", "Food", "Workout", "Progress", "Profile"]) {
      await nav(t);
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        t + " overflow at " + width,
      );
    }
  }
  console.log("PASS all five tabs at seven viewport sizes");
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await p.context().setOffline(true);
  await p.reload();
  await p.locator(".welcome").waitFor();
  console.log("PASS offline shell and sample data");
  await nav("Workout");
  await click("Exercises");
  await p.getByText("Push-up", { exact: true }).click();
  await modal()
    .getByText(/Video unavailable/)
    .waitFor();
  assert.equal(await modal().locator(".exercise-steps li").count(), 3);
  await p.context().setOffline(false);
  await click("Retry");
  await playing();
  await click("Close");
  await p.goto(address + "?view=exercises");
  await text("Exercise library");
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.getByText("Push-up", { exact: true }).click();
  assert.ok(await player().evaluate((v) => !v.autoplay && v.paused));
  await player().evaluate((v) => v.play());
  await playing();
  await click("Close");
  console.log(
    "PASS exercise filters, in-session demo, offline guidance, retry and reduced motion",
  );
  await verifyPlayback(p, address);
  await p.context().close();
  p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    serviceWorkers: "block",
  });
  init();
  const splitMenu = () => p.getByRole("combobox", { name: "Training split" });
  const dayMenu = (day) =>
    modal().getByRole("combobox", { name: day, exact: true });
  const pairs = ["Back & Biceps", "Chest & Triceps", "Legs & Core"];
  await p.goto(address + "?view=pairs");
  await splitMenu().waitFor();
  assert.equal(await splitMenu().inputValue(), "Muscle pairs");
  assert.deepEqual(
    await modal()
      .locator(".day-assignments select")
      .evaluateAll((els) => els.map((el) => el.value)),
    [...pairs, ...pairs.slice(0, 2)],
  );
  await click("Close");
  await text("Bench press");
  await click("Edit split");
  await modal()
    .getByRole("button", { name: /^Muscle pairs/ })
    .click();
  const weekdayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  for (const day of weekdayNames) {
    const toggle = modal().getByRole("button", { name: day, exact: true });
    const checked = (await toggle.getAttribute("aria-pressed")) === "true";
    if (checked !== ["Mon", "Wed", "Fri"].includes(day)) await toggle.click();
  }
  for (const [i, d] of ["Mon", "Wed", "Fri"].entries()) {
    assert.equal(await dayMenu(d).inputValue(), pairs[i]);
  }
  await click("Save plan");
  const pick = (day) =>
    p.locator(".training .week").getByText(day, { exact: true }).click();
  await pick("Mon");
  await text("Lat pulldown");
  await text("Hammer curl");
  await pick("Wed");
  await text("Bench press");
  await text("Triceps pushdown");
  await pick("Fri");
  await text("Leg press");
  await text("Dead bug");
  await click("Edit");
  await field("Custom exercise").fill("Friday movement");
  await click("Add");
  await click("Save exercises");
  await click("Change Plan");
  await dayMenu("Fri").selectOption("Chest & Triceps");
  await click("Save plan");
  await text("Triceps pushdown");
  assert.equal(await p.getByText("Friday movement").count(), 0);
  await click("Edit split");
  await splitMenu().selectOption("Custom");
  for (const [i, d] of ["Mon", "Wed", "Fri"].entries()) {
    await dayMenu(d).selectOption(pairs[i]);
  }
  await p.setViewportSize({ width: 320, height: 640 });
  assert.ok(await modal().evaluate((el) => el.scrollWidth <= el.clientWidth));
  await click("Save plan");
  assert.deepEqual((await record()).studioTraining.assign, {
    0: pairs[0],
    2: pairs[1],
    4: pairs[2],
  });
  await nav("Profile");
  await p.getByText("Change Plan", { exact: true }).click();
  await splitMenu().selectOption("Muscle pairs");
  assert.equal(await dayMenu("Fri").inputValue(), "Chest & Triceps");
  await dayMenu("Fri").selectOption("Legs & Core");
  await click("Save plan");
  await p.goto(address + "?view=plan");
  await splitMenu().waitFor();
  assert.equal(await splitMenu().inputValue(), "Muscle pairs");
  await click("Close");
  await pick("Fri");
  await text("Friday movement");
  console.log(
    "PASS paired split, custom assignments, direct links, profile shortcut and separate exercises per focus",
  );
  await p.context().close();
  p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    serviceWorkers: "block",
  });
  init();
  await p.goto(address + "?view=adapt");
  await click("Shoulder injury");
  await click("Review workout");
  await modal().getByText("Leg curl", { exact: true }).waitFor();
  await click("Save preferences");
  await text("Adjusted for you");
  const baseTraining = (await record()).studioTraining;
  assert.ok(Object.values(baseTraining.custom).flat().includes("Bench press"));
  await click("Exercises");
  assert.equal(await p.locator(".exercise-tile").count(), 3);
  await click("All demos");
  assert.equal(await p.locator(".exercise-tile").count(), 45);
  await click("My Plan");
  await p.locator(".adjust-link").click();
  await click("Shoulder injury");
  await click("Review workout");
  await click("Use original routine");
  await text("Bench press");
  assert.deepEqual((await record()).studioTraining, baseTraining);
  await p.locator(".adjust-link").click();
  await click("Recent surgery");
  await click("Review workout");
  await text("Individual guidance needed");
  await click("Save preferences");
  await text("Review needed");
  assert.equal(await btn("Start Workout").count(), 0);
  await click("Review limits");
  await click("Recent surgery");
  await click("High blood pressure");
  await click("Review workout");
  await click("Save preferences");
  await click("Start Workout");
  await click("Begin session");
  await field("Minutes").fill("4");
  await click("Log set");
  const activeSession = (await record()).studioActive;
  assert.equal(activeSession.items[0].name, "Cycling");
  assert.deepEqual(activeSession.items[0].sets[0], {
    weight: 0,
    reps: 4,
    unit: "min",
  });
  await click("Change Plan");
  await splitMenu().selectOption("Muscle pairs");
  await click("Save plan");
  await click("Pause & save");
  await click("Edit split");
  assert.equal(await splitMenu().inputValue(), "Muscle pairs");
  await click("Close");
  await click("Resume Workout");
  assert.deepEqual((await record()).studioActive, activeSession);
  assert.deepEqual((await record()).trainingPrefs.conditions, [
    "High blood pressure",
  ]);
  assert.deepEqual(
    (await record()).studioTraining.variants[baseTraining.split].custom,
    baseTraining.custom,
  );
  console.log(
    "PASS workout adjustments, original routine restore, blocked suggestions and split edits during active and paused sessions",
  );
  await p.context().close();
  p = await browser.newPage({
    viewport: { width: 320, height: 700 },
    serviceWorkers: "block",
  });
  init();
  let textRequests = 0;
  p.on("request", (r) => {
    if (r.url().endsWith("/food-text")) textRequests++;
  });
  await p.goto(address + "?view=food-text");
  await field("Describe your meal").fill("unrecognised food");
  await click("Detect foods");
  await modal()
    .getByText(/Sample mode recognises/)
    .waitFor();
  await click("2 eggs, 1 roti and a cup of dal");
  await click("Detect foods");
  await text("477 kcal");
  await field("Boiled egg (g)").fill("");
  assert.ok(await btn("Review & log").isDisabled());
  await field("Boiled egg (g)").fill("50");
  await text("399.5 kcal");
  await click("Remove Roti");
  assert.ok(await modal().evaluate((d) => d.scrollWidth <= d.clientWidth));
  await click("Review & log");
  assert.equal(await field("Calories (kcal)").inputValue(), "287.5");
  await click("Adjust detected portions");
  assert.equal(await field("Boiled egg (g)").inputValue(), "50");
  await click("Review & log");
  await field("Servings").fill("2");
  await click("Add to diary");
  const savedMeal = (await record()).meals[today].at(-1);
  assert.equal(savedMeal.cal, 575);
  assert.deepEqual(savedMeal.detectedFoods, [
    { name: "Boiled egg", grams: 50 },
    { name: "Dal", grams: 200 },
  ]);
  assert.equal(savedMeal.description, undefined);
  assert.equal(textRequests, 0);
  await click("Add Lunch");
  await click("AI Text");
  await field("Describe your meal").fill("2 eggs");
  await click("Detect foods");
  await click("Review & log");
  assert.equal(
    await p.getByRole("combobox", { name: "Meal", exact: true }).inputValue(),
    "Lunch",
  );
  await click("Close");
  console.log(
    "PASS sample text meals, quantity changes, removal, serving scale, selected meal and no remote calls",
  );
  await p.goto(address + "?view=connections");
  const xml =
    '<?xml version="1.0"?><HealthData><Record type="HKQuantityTypeIdentifierStepCount" sourceName="Watch" startDate="2020-03-01 10:30:00 +1100" value="1620"/><Record type="HKQuantityTypeIdentifierStepCount" sourceName="Phone" startDate="2020-03-01 10:30:00 +1100" value="720"/><Workout workoutActivityType="HKWorkoutActivityTypeRunning" startDate="2020-03-01 09:00:00 +1100" duration="20" durationUnit="min" totalDistance="3" totalDistanceUnit="km"/></HealthData>';
  const { zipSync, strToU8 } = await import("fflate");
  const appleFile = {
    name: "export.zip",
    mimeType: "application/zip",
    buffer: Buffer.from(
      zipSync({ "apple_health_export/export.xml": strToU8(xml) }),
    ),
  };
  await field("Apple Health export").setInputFiles(appleFile);
  await text("Review Apple Health import");
  const stepSource = () =>
    modal().getByRole("combobox", { name: "Step source" });
  assert.equal(await stepSource().inputValue(), "");
  await stepSource().selectOption("Watch");
  await text("1,620 steps");
  assert.equal((await record()).steps["2020-03-01"], undefined);
  assert.ok(await modal().evaluate((d) => d.scrollWidth <= d.clientWidth));
  await click("Import selected");
  const imported = await record();
  assert.equal(imported.steps["2020-03-01"], 1620);
  assert.equal(imported.importedWorkouts[0].minutes, 20);
  await p.getByText("Connect apps", { exact: true }).first().click();
  await field("Apple Health export").setInputFiles(appleFile);
  await stepSource().selectOption("Phone");
  await modal()
    .getByText(/matching workout/)
    .waitFor();
  assert.ok(await btn("Import selected").isDisabled());
  await click("Cancel import");
  await click("Close");
  await nav("Workout");
  await click("History");
  await text("Running · 2020-03-01 · 20 min");
  console.log(
    "PASS Apple Health ZIP import, device selection, explicit save, duplicate protection and workout history",
  );
  await p.context().route("https://www.strava.com/login", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<title>Test Strava login</title>",
    }),
  );
  const popup = p.context().waitForEvent("page");
  await p.getByRole("link", { name: "Log in to Strava" }).click();
  const login = await popup;
  await login.waitForLoadState();
  assert.equal(login.url(), "https://www.strava.com/login");
  assert.equal(await login.evaluate(() => window.opener), null);
  await login.close();
  await click("Strava import options");
  assert.equal(
    await modal()
      .getByRole("link", { name: "Log in to Strava" })
      .getAttribute("href"),
    "https://www.strava.com/login",
  );
  await click("Close");
  console.log("PASS direct Strava login opens separately from workout imports");
  await p.goto(address + "?view=strava");
  const stravaCSV =
    "Activity ID,Activity Date,Activity Type,Elapsed Time,Distance (m),Activity Name\n" +
    '42,"Mar 1, 2020, 12:00:00 PM",Ride,2400,12400,"private ride"\n' +
    '43,"Mar 3, 2020, 12:00:00 PM",Hike,1800,3100,"private hike"';
  const stravaFile = {
    name: "strava.zip",
    mimeType: "application/zip",
    buffer: Buffer.from(zipSync({ "activities.csv": strToU8(stravaCSV) })),
  };
  assert.equal(await modal().locator("h3").first().innerText(), "Strava");
  await field("Strava export").setInputFiles(stravaFile);
  await text("Review Strava import");
  await text("0 of 2 workouts selected");
  await text("12.4 km");
  assert.ok(await btn("Import selected").isDisabled());
  assert.ok(await modal().evaluate((d) => d.scrollWidth <= d.clientWidth));
  await field("Select all in date range").check();
  await text("2 of 2 workouts selected");
  await modal().getByRole("checkbox", { name: /Hike/ }).uncheck();
  await text("1 of 2 workouts selected");
  assert.equal((await record()).importedWorkouts.length, 1);
  await click("Import selected");
  const afterStrava = (await record()).importedWorkouts;
  assert.equal(p.url(), address);
  assert.equal(afterStrava.length, 2);
  assert.equal(afterStrava[1].externalId, "strava-42");
  assert.doesNotMatch(JSON.stringify(afterStrava), /private/);
  await nav("Workout");
  await click("History");
  await click("Strava");
  await text("Ride · " + afterStrava[1].localDate + " · 40 min");
  assert.deepEqual(await p.locator(".history-stats b").allTextContents(), [
    "1",
    "40",
    "12.4",
  ]);
  await click("Apple Health");
  assert.deepEqual(await p.locator(".history-stats b").allTextContents(), [
    "1",
    "20",
    "3",
  ]);
  await click("Import");
  await field("Strava export").setInputFiles({
    name: "activities.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(stravaCSV),
  });
  await text("1 matching workout skipped");
  await text("0 of 1 workout selected");
  await click("Cancel import");
  await click("Close");
  assert.deepEqual((await record()).importedWorkouts, afterStrava);
  console.log(
    "PASS local Strava ZIP and CSV, review, manual selection, privacy and duplicates",
  );
  await p.context().close();
  p = await browser.newPage({ serviceWorkers: "block" });
  init();
  const user = {
    id: "d06ea3de-05ba-46ab-b6ff-cbc28858e521",
    email: "test@example.invalid",
    role: "authenticated",
    app_metadata: {},
    user_metadata: {},
  };
  const jwt =
    "eyJhbGciOiJIUzI1NiJ9." +
    Buffer.from(
      JSON.stringify({
        sub: user.id,
        exp: Math.floor(Date.now() / 1000) + 3600,
      }),
    ).toString("base64url") +
    ".c2ln";
  let row = {
      data: { settings: { name: "Original" }, meals: {}, extra: "preserved" },
      revision: 5,
    },
    conflict = false,
    context;
  await p.route("https://*.supabase.co/**", async (r) => {
    const req = r.request(),
      url = new URL(req.url());
    const json = (data, status = 200) => r.fulfill({ json: data, status });
    if (url.pathname.endsWith("/token"))
      return json({
        access_token: jwt,
        refresh_token: "test",
        token_type: "bearer",
        expires_in: 3600,
        user,
      });
    if (url.pathname.endsWith("/user")) return json(user);
    if (url.pathname.endsWith("/logout")) return json({});
    if (url.pathname.endsWith("/nutriprep_records")) {
      assert.equal(url.searchParams.get("user_id"), "eq." + user.id);
      if (req.method() === "PATCH") {
        assert.equal(url.searchParams.get("revision"), "eq." + row.revision);
        if (conflict) return json([]);
        row = req.postDataJSON();
      }
      return json([row]);
    }
    return json([]);
  });
  await p.route("**/fitness-coach", (r) => {
    context = r.request().postDataJSON().context;
    return r.fulfill({ json: { answer: "Coach test answer" } });
  });
  let detections = 0;
  await p.route("**/food-text", (r) => {
    const request = r.request();
    assert.equal(request.headers().authorization, "Bearer " + jwt);
    assert.deepEqual(request.postDataJSON(), {
      description: "Dinner: a cup of dal",
    });
    if (!detections++)
      return r.fulfill({ status: 429, json: { error: "Try later." } });
    return r.fulfill({
      json: {
        isFood: true,
        mealName: "Dal",
        items: [
          {
            name: "Dal",
            grams: 200,
            calories: 210,
            protein: 12,
            carbs: 32,
            fat: 4,
            fibre: 10,
          },
        ],
      },
    });
  });
  await p.route("**/food-scan", (r) =>
    r.fulfill({
      json: {
        isFood: true,
        mealName: "Photo meal",
        items: [
          {
            name: "Rice",
            grams: 100,
            calories: 120,
            protein: 2,
            carbs: 25,
            fat: 1,
            fibre: 1,
          },
        ],
      },
    }),
  );
  await p.route(
    "**/strava-sync",
    (route) => {
      assert.deepEqual(route.request().postDataJSON(), { action: "configure" });
      return route.fulfill({
        status: 503,
        json: {
          code: "STRAVA_SETUP_REQUIRED",
          error: "Strava is awaiting setup.",
        },
      });
    },
    { times: 1 },
  );
  await p.goto(address + "?view=strava");
  await click("Sign in to NutriPrep");
  await text("Sign in to NutriPrep to continue to Strava.");
  await field("Email address").fill(user.email);
  await field("Password").fill("fake-password");
  await click("Sign in");
  await text("Strava setup required");
  await modal().getByText("App owner setup").click();
  await text("127.0.0.1");
  await text("STRAVA_CLIENT_SECRET");
  assert.equal(row.revision, 5);
  await click("Close");
  await nav("Home");
  console.log(
    "PASS Strava continuation after NutriPrep sign-in and actionable setup state",
  );
  await p.getByText(/, Original/).waitFor();
  await click("AI Scan");
  await modal()
    .locator("input[type=file]")
    .last()
    .setInputFiles("assets/rice.jpg");
  await click("Analyse photo");
  await field("Rice (g)").fill("150");
  await click("Review & log");
  assert.equal(await field("Calories (kcal)").inputValue(), "180");
  await click("Add to diary");
  await text("Saved to cloud");
  assert.equal(row.revision, 6);
  assert.equal(row.data.extra, "preserved");
  assert.equal(Object.values(row.data.meals)[0][0].cal, 180);
  await p.locator(".coach-banner").click();
  await field("Question").fill("Check progress");
  await click("Send");
  await text("Coach test answer");
  assert.equal(context, undefined);
  await click("Close");
  await nav("Profile");
  await p.getByText("Injuries & health", { exact: true }).click();
  await click("Knee pain");
  await click("Review workout");
  await click("Save preferences");
  await text("Saved to cloud");
  assert.deepEqual(row.data.trainingPrefs.conditions, ["Knee pain"]);
  await click("Change Plan");
  await splitMenu().selectOption("Muscle pairs");
  await click("Save plan");
  await text("Saved to cloud");
  assert.equal(row.revision, 8);
  assert.equal(row.data.studioTraining.split, "Muscle pairs");
  assert.equal(row.data.extra, "preserved");
  assert.equal(Object.values(row.data.meals)[0][0].cal, 180);
  await nav("Home");
  await p.locator(".coach-banner").click();
  await modal().getByRole("checkbox").check();
  await field("Question").fill("Check progress");
  await click("Send");
  await text("Coach test answer");
  assert.ok(context.workout);
  assert.doesNotMatch(
    JSON.stringify(context),
    /Knee pain|conditions|trainingPrefs|healthnotes/,
  );
  await click("Close");
  await click("Reminders");
  await text("No reminders yet. Tap Add Reminder to create one.");
  await click("+ Add Reminder");
  await modal().getByLabel("Reminder name").fill("Test reminder");
  await click("Save Reminder");
  await p.locator("#npReminderForm").waitFor({ state: "hidden" });
  await click("Close");
  await click("AI Scan");
  await click("Text");
  await field("Describe your meal").fill("Dinner: a cup of dal");
  await click("Detect foods");
  await text("Try later.");
  await click("Detect foods");
  await field("Dal (g)").fill("150");
  await click("Review & log");
  assert.equal(row.revision, 8);
  await click("Add to diary");
  await text("Saved to cloud");
  assert.equal(row.revision, 9);
  const detected = Object.values(row.data.meals)[0].at(-1);
  assert.equal(detected.type, "Dinner");
  assert.equal(detected.cal, 157.5);
  assert.equal(detected.protein, 9);
  assert.ok(!JSON.stringify(row.data).includes("a cup of dal"));
  console.log(
    "PASS authenticated text estimates, minimal request, retry, scaling and explicit save",
  );
  let reads = 0;
  await p.route("**/strava-sync", (route) => {
    const req = route.request();
    assert.equal(req.headers().authorization, "Bearer " + jwt);
    if (req.postDataJSON().action === "configure")
      return route.fulfill({ json: { clientId: "12345" } });
    assert.deepEqual(req.postDataJSON(), {
      action: "activities",
      code: "example-code",
    });
    reads++;
    return route.fulfill({
      json: {
        workouts: [
          {
            source: "Strava",
            externalId: "strava-42",
            day: "Ride",
            localDate: "2026-03-01",
            date: "2026-03-01T08:00:00.000Z",
            minutes: 40,
            distanceKm: 12.4,
          },
        ],
      },
    });
  });
  await p.route("https://www.strava.com/oauth/authorize**", async (route) => {
    const params = new URL(route.request().url()).searchParams;
    assert.equal(params.get("client_id"), "12345");
    assert.equal(params.get("scope"), "activity:read");
    assert.equal(params.get("redirect_uri"), address);
    assert.match(params.get("state"), /^np-strava-/);
    const redirect = new URL(address);
    redirect.search = new URLSearchParams({
      code: "example-code",
      scope: "read,activity:read",
      state: params.get("state"),
    });
    await route.fulfill({ status: 302, headers: { location: redirect.href } });
  });
  await nav("Progress");
  await click("Connect with Strava");
  await text("Review Strava import");
  assert.equal(reads, 1);
  assert.equal(p.url(), address);
  assert.equal(row.revision, 9);
  await click("Import selected");
  await text("Saved to cloud");
  assert.equal(row.data.importedWorkouts[0].source, "Strava");
  assert.equal(row.revision, 10);
  assert.ok(!JSON.stringify(row).includes("example-code"));
  await nav("Home");
  console.log(
    "PASS mocked Strava consent redirect, state, URL cleanup and reviewed cloud import",
  );
  conflict = true;
  await click("Log water");
  await click("+ 250 ml");
  await click("Save water");
  await p.getByRole("alert").waitFor();
  assert.equal(row.revision, 10);
  console.log(
    "PASS mocked sign-in, authenticated scan review, coach privacy and revision conflict",
  );
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  proc.kill();
}
