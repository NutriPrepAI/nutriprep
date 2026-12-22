import assert from "node:assert/strict";
import { delta } from "../src/model.js";

export async function verifyPreviousMeals(browser, address) {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    serviceWorkers: "block",
  });
  try {
    p.setDefaultTimeout(4500);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    const field = (name) => p.getByLabel(name, { exact: true });
    const modal = p.getByRole("dialog");
    const entries = modal.getByRole("checkbox");
    const read = () =>
      p.evaluate(() =>
        JSON.parse(localStorage.getItem("nutriprep:studio:sample:v23")),
      );
    await p.goto(address);
    const today = await field("Diary date").inputValue();
    const recent = delta(today, -2),
      older = delta(today, -410),
      yesterday = delta(today, -1);
    const original = {
      name: "Rice bowl",
      type: "Dinner",
      servings: 1.5,
      cal: 360,
      protein: 15,
      carbs: 55,
      fat: 9,
      fibre: 6,
      detectedFoods: [{ name: "Rice", grams: 120 }],
    };
    const shake = {
      name: "Shake",
      type: "Snack",
      cal: 100,
      protein: 20,
      supplementId: "test",
    };
    const meals = {
      [today]: [{ name: "Apple", type: "Snack", cal: 90 }],
      [yesterday]: [],
      [recent]: [{ name: "Porridge", cal: 200, type: "Breakfast" }],
      [older]: [original, { name: "Tea", type: "Breakfast", cal: 15 }, shake],
      [delta(today, 1)]: [{ name: "Future", cal: 10, type: "Lunch" }],
    };
    await p.evaluate(
      (meals) =>
        localStorage.setItem(
          "nutriprep:studio:sample:v23",
          JSON.stringify({ meals }),
        ),
      meals,
    );
    await p.goto(address + "?view=previous-meals");
    const from = field("Previous date");
    assert.equal(await from.inputValue(), recent);
    assert.equal(await from.locator("option").count(), 2);
    await entries.first().check();
    await from.selectOption(older);
    assert.ok(
      await modal.getByRole("button", { name: "Add to today" }).isDisabled(),
    );
    await click("Select all");
    await entries.nth(1).uncheck();
    await modal.getByText("460 kcal · 35 g protein").waitFor();
    assert.deepEqual((await read()).meals, meals);
    await click("Add to today");
    assert.equal(p.url(), address);
    const after = await read();
    const { supplementId, ...nutrients } = shake;
    assert.deepEqual(after.meals, {
      ...meals,
      [today]: [...meals[today], original, nutrients],
    });
    assert.deepEqual(after.supplements.logs, {});
    await p.reload();
    await p.getByText("550", { exact: true }).first().waitFor();
    await p.locator("nav").getByText("Food").click();
    await p.getByRole("button", { name: /Rice bowl/ }).click();
    await field("Servings").fill("2");
    await click("Save changes");
    assert.equal((await read()).meals[today][1].cal, 480);
    assert.deepEqual((await read()).meals[older], meals[older]);
    await click("Add Lunch");
    await modal.getByRole("button", { name: "Previous meals" }).click();
    assert.equal(await field("Log as").inputValue(), "Lunch");
    await entries.first().check();
    await click("Add to today");
    assert.deepEqual((await read()).meals[today].at(-1), {
      ...meals[recent][0],
      type: "Lunch",
    });
    await field("Diary date").fill(older);
    await click("Previous meals");
    await modal.getByText(/No meals logged before/).waitFor();
    await click("Back to diary");
    await click("Copy to today");
    assert.equal(await from.inputValue(), older);
    await entries.nth(1).check();
    await field("Log as").selectOption("Snack");
    await click("Add to today");
    assert.equal(await field("Diary date").inputValue(), today);
    assert.deepEqual((await read()).meals[today].at(-1), {
      ...meals[older][1],
      type: "Snack",
    });
    await p.setViewportSize({ width: 320, height: 640 });
    await click("Previous meals");
    await from.selectOption(older);
    await entries.last().check();
    await modal.getByText(/A matching meal/).waitFor();
    assert.ok(await modal.evaluate((d) => d.scrollWidth <= d.clientWidth));
    await click("Close");
    assert.equal((await read()).meals[today].length, 5);
    assert.deepEqual((await read()).meals[older], meals[older]);
    assert.deepEqual(errors, []);
    console.log(
      "PASS previous meals across dates, selection reset, categories, reuse from a past day, independent copies, duplicate warning and cancellation",
    );
  } finally {
    await p.close();
  }
}
