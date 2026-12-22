import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { movements } from "../src/model.js";
import { exerciseDemo } from "../src/exerciseDemos.js";

test("every built-in movement has a local demo, a poster and three form cues", () => {
  const credits = readFileSync("assets/videos/CREDITS.md", "utf8");
  const serviceWorker = readFileSync("sw.js", "utf8");
  for (const { name } of movements) {
    const { clip, steps } = exerciseDemo(name);
    assert.match(clip, /^[a-z0-9-]+$/);
    assert.equal(steps.length, 3, name);
    assert.ok(
      steps.every((s) => s.trim()),
      name,
    );
    const path = "assets/videos/" + clip;
    const video = readFileSync(path + ".mp4");
    assert.equal(video.toString("ascii", 4, 8), "ftyp");
    assert.ok(
      video.indexOf("moov") > 0 &&
        video.indexOf("moov") < video.indexOf("mdat"),
      clip,
    );
    assert.equal(readFileSync(path + ".jpg").readUInt16BE(), 0xffd8);
    assert.ok(
      !serviceWorker.includes(path + ".mp4"),
      "Videos must load on demand",
    );
    if (clip.startsWith("wger-"))
      assert.ok(credits.includes("| " + clip + " |"), clip);
  }
});
test("custom names cannot supply a video path or pick an unrelated movement", () => {
  for (const name of [
    "My exercise",
    "../push-up",
    "__proto__",
    "constructor",
    "toString",
  ]) {
    assert.equal(exerciseDemo(name), undefined);
  }
});
