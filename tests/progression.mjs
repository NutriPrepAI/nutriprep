import assert from "node:assert/strict";
import { demo, localDay, delta } from "../src/model.js";

export async function verifyProgression(browser, address) {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    serviceWorkers: "block",
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(5000);
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const field = (name) => p.getByLabel(name, { exact: true });
  const nav = () =>
    p.locator("nav").getByText("Workout", { exact: true }).click();
  const sample = demo();
  sample.studioSessions = [-6, -3].map((offset) => ({
    date: delta(localDay(), offset),
    items: [
      {
        name: "Bench press",
        sets: Array.from({ length: 3 }, () => ({
          weight: 40,
          reps: 12,
          unit: "reps",
        })),
      },
    ],
  }));
  const record = () =>
    p.evaluate(() =>
      JSON.parse(localStorage.getItem("nutriprep:studio:sample:v23")),
    );
  try {
    await p.goto(address);
    await p.evaluate(
      (s) =>
        localStorage.setItem("nutriprep:studio:sample:v23", JSON.stringify(s)),
      sample,
    );
    await p.reload();
    await nav();
    await p.getByText("Try 42 kg × 8 reps", { exact: true }).first().waitFor();
    await click("Insights");
    await p
      .locator(".overload-row")
      .getByText("Try 42 kg", { exact: true })
      .first()
      .waitFor();
    await click("My Plan");
    await click("Start Workout");
    await click("Begin session");
    await p.getByText("Ready for more weight?").waitFor();
    for (const width of [320, 390, 1280]) {
      await p.setViewportSize({ width, height: 844 });
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        "Weight prompt overflow at " + width,
      );
    }
    await p.setViewportSize({ width: 390, height: 844 });
    if (process.env.NP_LOAD_PREVIEW) {
      await p
        .locator(".load-prompt")
        .evaluate((el) => el.scrollIntoView({ block: "center" }));
      await p.screenshot({ path: process.env.NP_LOAD_PREVIEW });
    }
    await click("Try 42 kg");
    assert.equal(await field("Weight (kg)").inputValue(), "42");
    assert.equal(await field("Reps").inputValue(), "8");
    await click("Keep 40 kg");
    assert.equal(await field("Weight (kg)").inputValue(), "40");
    assert.equal(await field("Reps").inputValue(), "12");
    await p.getByText("Adjust the increase").click();
    await p.locator(".load-prompt select").selectOption("1.25");
    await click("Try 41.25 kg");
    assert.equal(await field("Weight (kg)").inputValue(), "41.25");
    assert.equal((await record()).studioActive.items[0].sets.length, 0);
    await field("Reps").fill("9");
    await click("Log set");
    const logged = await record();
    assert.deepEqual(logged.studioActive.items[0].sets, [
      { weight: 41.25, reps: 9, unit: "reps" },
    ]);
    assert.equal(await field("Weight (kg)").inputValue(), "");
    assert.equal(await field("Reps").inputValue(), "");
    assert.equal(await p.locator(".load-prompt").count(), 0);
    await p.reload();
    await nav();
    await p.getByText("Set 1 · 41.25 kg × 9 reps", { exact: true }).waitFor();
    assert.equal(await field("Weight (kg)").inputValue(), "");
    sample.studioSessions.at(-1).items[0].sets[1].reps = 10;
    await p.evaluate(
      (s) =>
        localStorage.setItem("nutriprep:studio:sample:v23", JSON.stringify(s)),
      sample,
    );
    await p.reload();
    await nav();
    await click("Start Workout");
    await click("Begin session");
    await p.getByText("Add one rep", { exact: true }).waitFor();
    await click("Use 11 reps");
    assert.equal(await field("Weight (kg)").inputValue(), "40");
    assert.equal(await field("Reps").inputValue(), "11");
    assert.equal((await record()).studioActive.items[0].sets.length, 0);
    assert.deepEqual(errors, []);
    console.log(
      "PASS progressive overload preview, accept, keep, adjust, log and resume",
    );
  } finally {
    await p.context().close();
  }
}
