import assert from "node:assert/strict";
export async function verifyInstall(browser, address) {
  const p = await browser.newPage({
    viewport: { width: 320, height: 656 },
    isMobile: true,
    hasTouch: true,
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1",
  });
  const button = (name) => p.getByRole("button", { name, exact: true });
  try {
    p.setDefaultTimeout(4500);
    await p.goto(address + "?view=install");
    const sheet = p.getByRole("dialog");
    await sheet.getByText("Add to Home Screen", { exact: true }).waitFor();
    assert.equal(await button("iPhone").getAttribute("aria-pressed"), "true");
    assert.equal(await sheet.getByText(/Download Android APK/).count(), 0);
    assert.ok(await sheet.evaluate((d) => d.scrollWidth <= d.clientWidth));
    await button("Close").click();
    assert.equal(p.url(), address);
    await button("Install NutriPrep").first().click();
    await button("Android").click();
    await sheet.getByText("Chrome", { exact: true }).waitFor();
    const hasBuild = await p.evaluate(() => window.NP_APK_SIZE > 0);
    assert.equal(
      await sheet.getByText(/Download Android APK/).count(),
      Number(hasBuild),
    );
    await button("Close").click();
    await p.locator("nav").getByText("Profile").click();
    await p.getByText("Install NutriPrep", { exact: true }).click();
    await button("Close").click();
    await p.addInitScript(() =>
      Object.defineProperty(navigator, "standalone", { value: true }),
    );
    await p.goto(address + "?view=install");
    await button("Explore sample profile").waitFor();
    assert.equal(await button("Install NutriPrep").count(), 0);
    assert.equal(await sheet.count(), 0);
  } finally {
    await p.close();
  }
  const a = await browser.newPage({
    userAgent:
      "Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/132.0 Mobile Safari/537.36",
  });
  try {
    a.setDefaultTimeout(4500);
    await a.goto(address + "?view=install");
    await a.getByRole("dialog").waitFor();
    await a.evaluate(() => {
      const e = new Event("beforeinstallprompt", { cancelable: true });
      e.prompt = async () => (window.didPrompt = true);
      e.userChoice = Promise.resolve({ outcome: "dismissed" });
      window.dispatchEvent(e);
    });
    await a.getByRole("button", { name: "Install on this device" }).click();
    await a
      .getByText("You can install later from your browser menu.")
      .waitFor();
    assert.ok(await a.evaluate(() => window.didPrompt));
    await a.evaluate(() => window.dispatchEvent(new Event("appinstalled")));
    await a.getByText("NutriPrep is installed on this device.").waitFor();
    await a.getByRole("button", { name: "Done" }).click();
    assert.equal(
      await a.getByRole("button", { name: "Install NutriPrep" }).count(),
      0,
    );
  } finally {
    await a.close();
  }
  console.log(
    "PASS iPhone install directions, standalone mode and simulated Android prompt, dismissal and installation",
  );
}
