import assert from "node:assert/strict";
import { movements } from "../src/model.js";
import { exerciseDemo } from "../src/exerciseDemos.js";

export async function verifyPlayback(page, address) {
  const clips = [
    ...new Set(movements.map(({ name }) => exerciseDemo(name).clip)),
  ];
  const url = address + "assets/videos/" + clips[0] + ".mp4";
  const request = async (range) => fetch(url, { headers: { Range: range } });
  const probe = await request("bytes=0-1");
  assert.equal(probe.status, 206);
  assert.equal(probe.headers.get("content-type"), "video/mp4");
  assert.match(probe.headers.get("content-range"), /^bytes 0-1\/\d+$/);
  assert.equal((await probe.arrayBuffer()).byteLength, 2);
  const tail = await request("bytes=-8");
  assert.equal(tail.status, 206);
  assert.equal((await tail.arrayBuffer()).byteLength, 8);
  assert.equal((await request("bytes=100-50")).status, 416);
  await page.evaluate(async (clips) => {
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    for (const clip of clips) {
      await new Promise((resolve, reject) => {
        const fail = (msg) => reject(new Error(clip + " " + msg));
        const timer = setTimeout(() => fail("timed out"), 6000);
        video.onerror = () => fail(video.error?.message);
        video.onloadeddata = () => {
          if (video.videoWidth < 640 || video.duration < 5)
            return fail("invalid metadata");
          video.currentTime = video.duration / 2;
        };
        video.onseeked = () => {
          clearTimeout(timer);
          if (video.readyState < 2 || video.currentTime < 2)
            return fail("seek failed");
          resolve();
        };
        video.src = "./assets/videos/" + clip + ".mp4";
      });
    }
    video.removeAttribute("src");
    video.load();
  }, clips);
  console.log(
    "PASS byte ranges, decoding and seeking for " +
      clips.length +
      " exercise videos",
  );
}
