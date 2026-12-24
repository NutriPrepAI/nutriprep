import assert from "node:assert/strict";

export async function verifyWalk(browser, address) {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    serviceWorkers: "block",
  });
  try {
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(5000);
    await p.addInitScript(() => {
      let watch = 0;
      Object.defineProperty(navigator, "permissions", {
        value: { query: async () => ({ state: "prompt" }) },
      });
      window.probes = { motion: 0, started: 0, stopped: 0 };
      window.DeviceMotionEvent = {
        requestPermission: async () => {
          probes.motion++;
          return window.deny ? "denied" : "granted";
        },
      };
      Object.defineProperty(navigator, "geolocation", {
        value: {
          getCurrentPosition(resolve, reject) {
            window.gpsRequests = (window.gpsRequests || 0) + 1;
            if (window.denyGPS) reject({ code: 1 });
            else resolve({ coords: { latitude: 5, longitude: 3 } });
          },
          watchPosition(fn) {
            probes.started++;
            window.fix = fn;
            return ++watch;
          },
          clearWatch() {
            probes.stopped++;
            window.fix = null;
          },
        },
      });
    });
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).first().click();
    const read = () =>
      p.evaluate(() =>
        JSON.parse(localStorage.getItem("nutriprep:studio:sample:v23")),
      );
    await p.goto(address);
    const day = await p.getByLabel("Diary date").inputValue();
    await p.locator("nav").getByText("Run/Walk").click();
    await click("Step total and home-screen widgets");
    await p.getByText("Add a Home Screen widget").click();
    await p.getByText(/In the signed companion/).waitFor();
    await click("Close");
    await click("Walk / Run");
    assert.deepEqual(await p.evaluate(() => probes), {
      motion: 0,
      started: 0,
      stopped: 0,
    });
    assert.equal(await p.evaluate(() => window.gpsRequests), undefined);
    await p.evaluate(() => (window.denyGPS = true));
    await click("Allow GPS");
    await p.getByText("Blocked", { exact: true }).waitFor();
    assert.equal(await p.evaluate(() => probes.started), 0);
    await p.evaluate(() => (window.denyGPS = false));
    await click("Retry GPS");
    await p.getByText("Allowed", { exact: true }).waitFor();
    assert.equal(await p.evaluate(() => window.gpsRequests), 2);
    await click("Start counting");
    await p.getByText("Live", { exact: true }).waitFor();
    await p.evaluate(async () => {
      const now = Date.now();
      fix({
        coords: { latitude: 5, longitude: 3, accuracy: 3 },
        timestamp: now - 10000,
      });
      fix({
        coords: { latitude: 5.0001, longitude: 3, accuracy: 3 },
        timestamp: now,
      });
      const emit = (z) =>
        window.dispatchEvent(
          Object.assign(new Event("devicemotion"), {
            accelerationIncludingGravity: { x: 0, y: 0, z },
          }),
        );
      emit(9.8);
      for (let i = 0; i < 4; i++) {
        emit(9.8);
        await new Promise((resolve) => setTimeout(resolve, 20));
        emit(12.5);
        emit(9.2);
        await new Promise((resolve) => setTimeout(resolve, 400));
      }
    });
    await p.getByText("+4 this walk", { exact: true }).waitFor();
    await click("Pause");
    assert.deepEqual(await p.evaluate(() => probes), {
      motion: 1,
      started: 1,
      stopped: 1,
    });
    await p.reload();
    await p.locator("nav").getByText("Run/Walk").click();
    await click("Resume walk");
    await p.evaluate(() => window.dispatchEvent(new Event("pagehide")));
    await p.getByText("Paused", { exact: true }).waitFor();
    assert.equal(await p.evaluate(() => probes.stopped), 1);
    await click("Finish walk");
    assert.equal(await p.getByLabel("Walk steps").inputValue(), "4");
    assert.equal(await p.getByLabel("Distance (km)").inputValue(), "0.011");
    await click("Save walk");
    const s = await read();
    await click("View history");
    await p.getByRole("heading", { name: "Run/Walk history" }).waitFor();
    assert.equal(await p.locator("nav [aria-current]").innerText(), "Run/Walk");
    await p.locator(".recent-activity button").first().click();
    await p.getByText("Walk summary", { exact: true }).waitFor();
    await click("Close");
    await click("Back");
    assert.equal(s.steps[day], 6454);
    assert.equal(s.studioWalks[0].steps, 4);
    assert.ok(!JSON.stringify(s.studioWalks).includes("longitude"));
    await p.evaluate(() => (window.deny = true));
    await click("Walk / Run");
    await click("Indoor");
    await click("Start counting");
    await p.getByText(/Motion · Denied/).waitFor();
    assert.equal(await p.evaluate(() => probes.started), 1);
    await click("Finish walk");
    p.once("dialog", (d) => d.accept());
    await click("Discard walk");
    await p.goto(address + "?from=phone#np-steps=7800&day=" + day);
    const total = p.getByLabel("Daily step total");
    await total.waitFor();
    assert.equal(await total.inputValue(), "7800");
    assert.ok(!p.url().includes("7800"));
    assert.equal((await read()).steps[day], 6454);
    await click("Save steps");
    assert.equal((await read()).steps[day], 7800);
    assert.equal((await read()).studioWalks.length, 1);
    assert.deepEqual(errors, []);
    console.log(
      "PASS simulated walk, sensor permissions, pause, recovery, review and phone widget totals",
    );
  } finally {
    await p.context().close();
  }
}
