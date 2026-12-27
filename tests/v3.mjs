import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const p = await browser.newPage({ viewport: { width: 1366, height: 850 } });
const errors = [];
p.on("request", (r) => {
  if (r.url().endsWith("/v3/live/update")) {
    const frame = r.postDataJSON()?.state;
    if (frame && !(frame.time >= 0 && frame.time <= 120)) {
      errors.push("Invalid playback time: " + frame.time);
    }
  }
});
p.on("response", async (r) => {
  if (r.url().endsWith("/v3/live/update") && r.status() === 422) {
    const body = await r.json();
    console.log("Rejected fields", body.detail.map((v) => v.loc));
  }
});
p.on("pageerror", (e) => errors.push(e.message.slice(0, 160)));
p.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text().slice(0, 220));
});
p.setDefaultTimeout(32000);
const live = process.env.WV_LIVE_TEST === "yes";
const button = (name) => p.getByRole("button", { name, exact: true });
const click = (name) => button(name).click();
async function shot(name) {
  await p.waitForTimeout(900);
  await p.screenshot({ path: "tests/" + name + ".png" });
}
try {
  if (!live) {
    await p.route("**/api/v4/projects/generate", (r) =>
      r.fulfill({
        json: {
          seed: 12,
          project: {
            title: "Satellite orbits",
            source: "Local rules",
            interpretation: "Heavier satellites orbit faster",
            revision: 1,
          },
          setup: {
            room: "orbit",
            law: "payload",
            mass: [4, 1],
            axis: [14000, 14000],
            planet: 1,
            eccentricity: 0.12,
          },
        },
      }),
    );
    await p.route("**/api/v3/agents/coach", (r) =>
      r.fulfill({
        json: {
          answer: "Measured periods match.",
          source: "Local guide",
          hypothesis: "Same period",
          probe: "What if the axes were different?",
          probeTrial: [
            0.2,
            "Double the orbit size",
            {
              room: "orbit",
              law: "synchronous",
              axis: [10000, 20000],
              mass: [1, 1],
              planet: 1,
              eccentricity: 0.12,
            },
          ],
        },
      }),
    );
  }
  // Compile the viewer before opening a live host in the Next development server.
  const watch = await p.request.get("http://127.0.0.1:3000/watch", {
    timeout: 90000,
  });
  assert.ok(watch.ok());
  await p.goto("http://127.0.0.1:3000", { timeout: 90000 });
  await button("Orbits lab").waitFor();
  await shot("hub3");
  await p.setViewportSize({ width: 390, height: 844 });
  await shot("mobile3");
  await p.setViewportSize({ width: 1366, height: 850 });
  await click("Build from a belief");
  await p
    .getByLabel("Describe your belief")
    .fill(
      "I think a heavier satellite goes around the planet faster in an orbit of the same size.",
    );
  await click("Generate project");
  await p.getByRole("heading", { name: "Orbits lab" }).waitFor();
  if (live) assert.match(await p.locator("aside").innerText(), /OpenAI/);
  assert.equal(await p.locator(".belief select").inputValue(), "payload");
  await p.locator(".tag").first().waitFor();
  await shot("orbits");
  await click("Test my belief");
  await click("Below 1.25");
  await p
    .getByLabel("Reason", { exact: true })
    .fill(
      "I thought every object would take the same time, regardless of distance.",
    );
  await click("Run comparison");
  await p.getByText("Experiment report").waitFor();
  assert.match(
    await p.locator("dialog").innerText(),
    /Real physics gives Below 1.25/,
  );
  await click("Explain");
  await button("Ask").waitFor();
  const result = await p.locator(".coach").innerText();
  console.log("Coach", result.slice(0, 160));
  if (live) {
    assert.match(result, /OpenAI · same period for all orbit sizes/);
    assert.match(result, /cannot distinguish/);
  }
  await shot("coach");
  await p.getByRole("button", { name: /Test this reasoning/ }).click();
  assert.equal(await p.locator(".belief select").inputValue(), "synchronous");
  assert.match(
    await p.locator("dialog").innerText(),
    /axes 10000 \/ (20000|12000)/,
  );
  await p.keyboard.press("Escape");
  await click("Experiment history");
  await p
    .locator("dialog .entry")
    .filter({ hasText: "Orbits · Trial" })
    .click();
  await p.getByText("Experiment report").waitFor();
  assert.equal(await p.locator(".belief select").inputValue(), "payload");
  await p.keyboard.press("Escape");
  await click("Share playback");
  const link = await p
    .getByRole("link", { name: "Viewer" })
    .getAttribute("href");
  const viewer = await browser.newPage();
  await viewer.goto(link);
  await viewer.getByText("Viewer · Orbits").waitFor();
  await click("Launch");
  await p.waitForTimeout(1400);
  await click("Pause");
  await p.waitForTimeout(950);
  const elapsed = (page) =>
    page.locator(".readout").innerText().then(parseFloat);
  assert.ok(Math.abs((await elapsed(p)) - (await elapsed(viewer))) < 0.2);
  await click("End sharing");
  await viewer.getByText(/host has ended/).waitFor();
  await viewer.close();
  await click("Gravity");
  await click("Fit a law to my predictions");
  await p.getByText(/Discover equations/).click();
  await click("Try sample predictions");
  await click("Compare equations");
  await click("Confirm and use this law");
  await click("Advanced settings");
  assert.equal(await p.getByLabel("Law exponent").inputValue(), "0.5");
  assert.deepEqual(errors, []);
  console.log("V3 passed");
} catch (e) {
  await shot("v3-error");
  console.log(errors, (await p.locator("body").innerText()).slice(-450));
  throw e;
} finally {
  await browser.close();
}
