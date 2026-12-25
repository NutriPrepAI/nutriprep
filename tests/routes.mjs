import assert from "node:assert/strict";

export async function verifyRoutes(browser, address) {
  const errors = [];
  for (const android of [false, true]) {
    const p = await browser.newPage({
      viewport: { width: 390, height: 844 },
      serviceWorkers: "block",
    });
    try {
      p.setDefaultTimeout(5000);
      const click = (name) =>
        p.getByRole("button", { name, exact: true }).first().click();
      const nav = (name) =>
        p.locator("nav").getByText(name, { exact: true }).click();
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("dialog", (d) => d.accept());
      let tiles = 0;
      await p.route("https://tile.openstreetmap.org/**", (r) => {
        tiles++;
        return r.abort();
      });
      await p.addInitScript((android) => {
        let now = Date.now(),
          time = performance.now();
        Date.now = () => now;
        Object.defineProperty(performance, "now", { value: () => time });
        window.advance = (n) => {
          now += n;
          time += n;
        };
        window.visible = (show) => {
          Object.defineProperty(document, "hidden", {
            value: !show,
            configurable: true,
          });
          document.dispatchEvent(new Event("visibilitychange"));
        };
        Object.defineProperty(navigator, "permissions", {
          value: { query: async () => ({ state: "granted" }) },
        });
        Object.defineProperty(navigator, "geolocation", {
          value: {
            getCurrentPosition(fn) {
              fn({
                coords: { latitude: 0, longitude: 78.123456, accuracy: 4 },
                timestamp: Date.now(),
              });
            },
            watchPosition(fn) {
              window.fix = fn;
              return 1;
            },
            clearWatch() {
              window.fix = null;
            },
          },
        });
        if (android) {
          window.NP_NATIVE = "android";
          window.frame = {
            state: "starting",
            sensor: true,
            points: [],
            seconds: 0,
            steps: 0,
          };
          window.NutriPrepSteps = {
            count: () => 7280,
            begin: () => {
              window.recording = true;
            },
            read() {
              const data = JSON.stringify(window.frame);
              window.frame.points = [];
              return data;
            },
            stop() {
              window.recording = false;
              return this.read();
            },
          };
        }
      }, android);
      await p.goto(address);
      await nav("Run/Walk");
      if (android) await p.getByText(/7,280 steps today/).waitFor();
      if (!android) {
        await click("Plan a route");
        await click("Centre on my location");
        const canvas = p.locator(".course-host");
        await canvas.locator(".leaflet-control-scale-line").waitFor();
        await click("Add centre");
        await canvas.click({ position: { x: 190, y: 160 } });
        await click("Undo point");
        await canvas.click({ position: { x: 240, y: 140 } });
        await p.getByLabel("Route name").fill("Test path");
        await click("Save route");
        await p.getByText("Test path", { exact: true }).waitFor();
        assert.equal(tiles, 0);
      }
      await click("Walk / Run");
      await click("Run");
      await p.getByText("Allowed", { exact: true }).waitFor();
      if (android) await p.getByLabel(/Track with screen locked/).check();
      else {
        await p.getByLabel(/Auto-pause/).check();
        await p.getByLabel(/Route guide/).selectOption({ label: "Test path" });
      }
      await click("Start run");
      if (android) {
        await p.getByText(/Keep NutriPrep open until/).waitFor();
        assert.equal(await p.getByText(/Recording continues when/).count(), 0);
        await p.evaluate(() => {
          window.frame.state = "tracking";
        });
        await p.getByText(/Recording continues when/).waitFor();
        await p.evaluate(() => {
          window.visible(false);
          window.advance(20000);
          Object.assign(window.frame, {
            seconds: 20,
            steps: 41,
            points: [
              [0, 78.123456, 4, Date.now() - 20000, 0],
              [0, 78.124056, 4, Date.now(), 20],
            ],
          });
        });
        assert.equal(await p.evaluate(() => window.recording), true);
        await p.evaluate(() => window.visible(true));
        await p.getByText("+41 this run").waitFor();
        await p.getByLabel("Live route map").waitFor();
        await p.evaluate(() => {
          window.frame.state = "paused";
        });
        await p.getByText("Paused", { exact: true }).waitFor();
        assert.equal(await p.evaluate(() => window.recording), false);
        await click("Finish run");
        assert.equal(await p.getByLabel("Distance (km)").inputValue(), "0.067");
        assert.equal(await p.getByLabel("Run steps").inputValue(), "41");
        await click("Save run");
        await click("Walk / Run");
        await p.getByLabel(/Auto-pause/).check();
        await click("Start counting");
        await p.evaluate(() => {
          window.advance(9000);
          window.visible(false);
          window.visible(true);
          Object.assign(window.frame, {
            state: "tracking",
            seconds: 0,
            steps: 0,
          });
        });
        await p.getByText("Paused", { exact: true }).waitFor();
        await click("Resume with screen locked");
        await p.getByText(/Recording continues when/).waitFor();
        assert.equal(await p.getByText("Disable auto-pause").count(), 0);
        await p.evaluate(() => {
          window.visible(false);
          window.advance(30000);
          Object.assign(window.frame, {
            seconds: 30,
            steps: 38,
            points: [
              [0, 78.143456, 4, Date.now() - 30000, 0],
              [0, 78.143756, 4, Date.now(), 30],
            ],
          });
          window.visible(true);
        });
        await p.getByText("+38 this walk").waitFor();
        await click("Finish walk");
        await click("Save walk");
        const walk = await p.evaluate(() =>
          JSON.parse(
            localStorage.getItem("nutriprep:studio:sample:v23"),
          ).studioWalks.at(-1),
        );
        assert.equal(walk.seconds, 39);
        assert.equal(walk.steps, 38);
        assert.equal(walk.distanceKm, 0.033);
        assert.equal(await p.evaluate(() => window.recording), false);
        continue;
      }
      await p.evaluate(() => {
        for (let i = 0; i < 3; i++) {
          window.advance(6000);
          window.fix({
            coords: { latitude: 0, longitude: 78.123456, accuracy: 4 },
            timestamp: Date.now(),
          });
        }
      });
      await p.getByText("Auto-paused", { exact: true }).waitFor();
      await p.evaluate(() => {
        window.advance(20000);
        window.fix({
          coords: { latitude: 0, longitude: 78.123456, accuracy: 4, speed: 2 },
          timestamp: Date.now(),
        });
        window.advance(1000);
        for (let i = 0; i <= 44; i++) {
          if (i) window.advance(12000);
          window.fix({
            coords: {
              latitude: 0,
              longitude: 78.123456 + i * 0.00045,
              accuracy: 4,
              altitude: 100 + i,
              altitudeAccuracy: 3,
            },
            timestamp: Date.now(),
          });
        }
      });
      await p.locator(".route-end").waitFor();
      await click("Fit whole route");
      await p.locator(".route-layer path[stroke-dasharray]").waitFor();
      assert.equal(
        await p.locator(".route-layer path").last().getAttribute("stroke"),
        "#fc4c02",
      );
      assert.equal(tiles, 0);
      assert.ok((await p.locator(".route-layer path").count()) >= 2);
      const rendered = await p
        .locator(".route-layer path")
        .last()
        .boundingBox();
      assert.ok(rendered.width > 90, "GPS trace must be visible at map scale");

      assert.ok(
        !(await p.evaluate(() => JSON.stringify(sessionStorage))).includes(
          "78.123456",
        ),
      );
      await click("Open full-screen map");
      const screen = p.getByRole("dialog", { name: "Full-screen route" });
      await screen.locator(".route-end").waitFor();
      assert.equal((await screen.boundingBox()).height, 844);
      await click("Fit whole route");
      await p.setViewportSize({ width: 1280, height: 760 });
      await p.waitForFunction(
        () => document.querySelector(".route-screen")?.offsetWidth === 1280,
      );
      await click("Exit full-screen map");
      await p.setViewportSize({ width: 390, height: 844 });
      await click("Zoom in");
      await click("Follow my location");
      await click("Streets");
      await p.getByText(/Streets unavailable/).waitFor();
      assert.ok(tiles > 0);
      await click("Streets");
      await nav("Food");
      await p.locator(".activity-return").click();
      await p.evaluate(() => {
        window.visible(false);
        window.visible(true);
      });
      await p.getByText("Paused", { exact: true }).waitFor();
      assert.equal(await p.evaluate(() => window.fix), null);
      await click("Finish run");
      await p.getByText("Kilometre splits").waitFor();
      assert.equal(await p.locator(".split-line").count(), 3);
      assert.equal(await p.getByLabel("Distance (km)").inputValue(), "2.202");
      const keep = p.getByLabel("Keep route on this device");
      assert.equal(await keep.isChecked(), false);
      await keep.check();
      await click("Pace colours");
      await p.getByText("Faster", { exact: false }).first().waitFor();
      await click("Save run");
      const raw = await p.evaluate(() =>
        localStorage.getItem("nutriprep:studio:sample:v23"),
      );
      const run = JSON.parse(raw).studioWalks[0];
      assert.equal(run.day, "Run");
      assert.ok(run.gain >= 36);
      assert.equal(run.seconds, 547);
      await nav("Run/Walk");
      await p.locator(".recent-activity button").first().click();
      await p.locator(".route-end").waitFor();
      await click("Add to favourites");
      await click("Pace colours");
      assert.ok((await p.locator(".route-layer path").count()) > 2);
      const download = p.waitForEvent("download");
      await click("Download activity card");
      assert.equal((await download).suggestedFilename(), "NutriPrep-Run.png");
      await click("Close");
      await click("View history");
      await p.getByLabel("Show sessions").selectOption("Favourites");
      assert.equal(await p.locator(".recent-activity button").count(), 1);
      assert.doesNotMatch(raw, /78\.123456|Test path|guide|longitude/);
      const routes = () =>
        p.evaluate(
          () =>
            Object.keys(localStorage).filter((key) =>
              key.startsWith("nutriprep:route:"),
            ).length,
        );
      assert.equal(await routes(), 1);
      await p.reload();
      await nav("Run/Walk");
      await click("Delete route Test path");
      assert.equal(await p.getByText("Test path", { exact: true }).count(), 0);
      await nav("Workout");
      await click("History");
      await click("View run summary");
      await p.locator(".route-end").waitFor();
      await click("Open full-screen map");
      await screen.locator(".route-end").waitFor();
      await p.keyboard.press("Escape");
      await screen.waitFor({ state: "hidden" });
      await click("Remove route from device");
      await p.getByText("No saved route on this device.").waitFor();
      assert.equal(await routes(), 0);
      assert.equal(await p.locator(".split-line").count(), 3);
    } finally {
      await p.context().close();
    }
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS live GPS, street opt-in, fallback, pauses, native bridge simulation, splits and local-only route deletion",
  );
}
