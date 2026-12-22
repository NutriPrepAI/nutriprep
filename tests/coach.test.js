import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
const { outputFiles } = await build({
  entryPoints: ["supabase/functions/fitness-coach/index.ts"],
  write: false,
  format: "esm",
});
let handler;
const calls = [];
globalThis.Deno = {
  env: { get: (name) => "test-" + name },
  serve: (fn) => (handler = fn),
};
await import(
  "data:text/javascript;base64," +
    Buffer.from(outputFiles[0].contents).toString("base64")
);
globalThis.fetch = async (url, opts) => {
  calls.push({ url, opts });
  if (url.endsWith("/auth/v1/user")) {
    if (opts.headers.authorization === "Bearer expired")
      return Response.json({}, { status: 401 });
    return Response.json({ id: "fixture-" + opts.headers.authorization });
  }
  return Response.json({
    candidates: [
      {
        content: {
          parts: [
            { text: "internal", thought: true },
            { text: "A controlled row." },
          ],
        },
      },
    ],
  });
};
async function ask(question, token) {
  return handler(
    new Request("https://example.invalid", {
      method: "POST",
      headers: token ? { authorization: "Bearer " + token } : {},
      body: JSON.stringify({ question }),
    }),
  );
}
test("coach authenticates the request before model access", async () => {
  assert.equal((await ask("Why?")).status, 401);
  assert.equal((await ask("Why?", "expired")).status, 401);
  assert.equal(calls.length, 1);
  assert.equal((await ask("", "valid")).status, 400);
  assert.equal((await ask("a".repeat(2001), "valid")).status, 400);
  assert.ok(calls.every((c) => c.url.endsWith("/auth/v1/user")));
});
test("coach requests Gemini on the server and returns only the visible answer", async () => {
  const r = await ask("Explain rows", "valid");
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { answer: "A controlled row." });
  const call = calls.at(-1);
  assert.ok(call.url.startsWith("https://generativelanguage.googleapis.com/"));
  assert.equal(call.opts.headers["x-goog-api-key"], "test-GEMINI_API_KEY");
  assert.equal(call.opts.headers.authorization, undefined);
  assert.ok(!call.opts.body.includes("Bearer"));
});
test("coach caps bursts by account within a worker", async () => {
  for (let i = 0; i < 10; i++)
    assert.equal((await ask("Explain rows", "burst")).status, 200);
  assert.equal((await ask("Explain rows", "burst")).status, 429);
  assert.equal((await ask("Explain rows", "other")).status, 200);
});
