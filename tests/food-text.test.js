import test from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { estimate } from "../src/model.js";
const { outputFiles } = await build({
  entryPoints: ["supabase/functions/food-text/index.ts"],
  write: false,
  format: "esm",
});
let handler;
globalThis.Deno = {
  env: { get: (k) => "test-" + k },
  serve: (fn) => (handler = fn),
};
await import(
  "data:text/javascript;base64," +
    Buffer.from(outputFiles[0].contents).toString("base64")
);
const calls = [];
const egg = {
  name: "Eggs",
  grams: 100,
  calories: 144,
  protein: 12.6,
  carbs: 0.7,
  fat: 9.6,
  fibre: 0,
};
const meal = {
  isFood: true,
  mealName: "Eggs",
  items: [egg],
  notes: "2 large eggs",
};
let response = meal;
globalThis.fetch = async (url, options) => {
  if (url.endsWith("/auth/v1/user")) {
    const id = options.headers.authorization;
    if (id === "Bearer expired") return Response.json({}, { status: 401 });
    return Response.json({ id, is_anonymous: id === "Bearer anonymous" });
  }
  calls.push({ url, options });
  if (response instanceof Response) return response;
  return Response.json({
    candidates: [
      {
        content: {
          parts: [
            { thought: true, text: "hidden" },
            {
              text:
                typeof response === "string"
                  ? response
                  : JSON.stringify(response),
            },
          ],
        },
      },
    ],
  });
};
function send(body, token) {
  return handler(
    new Request("https://example.invalid/food-text", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { authorization: "Bearer " + token } : {}),
      },
      body: JSON.stringify(body),
    }),
  );
}
test("food text rejects unauthenticated, anonymous and invalid requests before Gemini", async () => {
  const desc = { description: "eggs" };
  assert.equal((await send(desc)).status, 401);
  assert.equal((await send(desc, "expired")).status, 401);
  assert.equal((await send(desc, "anonymous")).status, 403);
  for (const description of ["  ", 5, null])
    assert.equal((await send({ description }, "valid")).status, 400);
  assert.equal(
    (await send({ description: "x".repeat(1001) }, "valid")).status,
    413,
  );
  assert.equal(calls.length, 0);
});
test("food text sends only the description to Gemini and returns verified portions", async () => {
  response = { ...meal, extra: "ignored", items: [{ ...egg, id: 4 }] };
  const r = await send(
    { description: " 2 eggs ", profile: "private" },
    "valid",
  );
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("cache-control"), "no-store");
  const out = await r.json();
  assert.deepEqual(out, meal);
  assert.equal(estimate(out, [50]).cal, 72);
  const { options } = calls.at(-1);
  assert.equal(options.headers.authorization, undefined);
  assert.equal(options.headers["x-goog-api-key"], "test-GEMINI_API_KEY");
  const body = JSON.parse(options.body);
  assert.deepEqual(JSON.parse(body.contents[0].parts[0].text), {
    description: "2 eggs",
  });
  assert.equal(body.generationConfig.responseMimeType, "application/json");
  assert.ok(body.generationConfig.responseSchema.properties.items);
});
test("food text rejects malformed results, non-food, impossible quantities and upstream errors", async () => {
  const check = async (value, code) => {
    response = value;
    assert.equal((await send({ description: "example" }, "edge")).status, code);
  };
  await check({ isFood: false }, 422);
  for (const item of [
    { grams: 0 },
    { calories: -2 },
    { protein: 500 },
    { carbs: "0" },
    { name: "" },
  ])
    await check({ ...meal, items: [{ ...egg, ...item }] }, 502);
  await check("invalid", 502);
  await check({ ...meal, items: Array(17).fill(egg) }, 502);
  await check(new Response("", { status: 429 }), 429);
  await check(new Response("", { status: 503 }), 502);
});
test("food text caps per-user requests in a worker", async () => {
  response = meal;
  for (let i = 0; i < 10; i++)
    assert.equal((await send({ description: "egg" }, "busy")).status, 200);
  assert.equal((await send({ description: "egg" }, "busy")).status, 429);
  assert.equal((await send({ description: "egg" }, "new")).status, 200);
});

import {
  sampleDescription,
  mealExamples,
  checkDetection,
  mealType,
} from "../src/mealText.js";
test("sample meal text handles portions without guessing unknown foods", () => {
  for (const example of mealExamples)
    assert.ok(checkDetection(sampleDescription(example)));
  const sample = sampleDescription(
    "Breakfast: two eggs, 1 roti and a cup of dal",
  );
  assert.equal(estimate(sample).cal, 477);
  assert.deepEqual(
    sample.items.map((x) => x.grams),
    [100, 40, 200],
  );
  assert.equal(estimate(sample, [50, 40, 200]).cal, 399.5);
  assert.equal(mealType("For dinner I had rice"), "Dinner");
  assert.equal(sampleDescription("1/2 cup rice").items[0].grams, 79);
  assert.throws(() => sampleDescription("2 eggs and some unknown dish"));
  assert.throws(() =>
    checkDetection({ ...meal, items: [{ ...egg, grams: -1 }] }),
  );
});
