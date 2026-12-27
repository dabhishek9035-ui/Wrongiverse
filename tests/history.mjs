import assert from "node:assert/strict";
import { chromium } from "playwright";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(12000);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.addInitScript(() => {
    if (localStorage.getItem("wv-v2-guest")) return;
    localStorage.setItem(
      "wv-history",
      JSON.stringify([
        {
          setup: {
            law: "mass",
            mass: [1, 5],
            radius: [0.1, 0.1],
            height: 20,
            air: false,
            exponent: 0.5,
          },
          choice: 2,
          reason: "original explanation",
          belief: "Heavier objects fall faster.",
          date: new Date(Date.now() - 172800000).toISOString(),
          result: {
            posterior: [0.1, 0.2, 0.2, 0.4, 0.1],
            reference: [2.019, 2.019],
            alternative: [2.019, 1.35],
          },
          transfer: "original Moon answer",
        },
      ]),
    );
  });
  await page.goto("http://127.0.0.1:3000", { timeout: 60000 });
  await click("Experiment history");
  await page.getByText("Reflection · original Moon answer").waitFor();
  await click("Review now");
  await click("Heavier capsule");
  await page
    .getByLabel("Explanation", { exact: true })
    .fill("Same drag, greater inertia");
  await click("Reflect");
  await page.getByText("That prediction fits").waitFor();
  await page.keyboard.press("Escape");
  await click("Fit a law to my predictions");
  const fields = page.locator("dialog input");
  await fields.nth(0).fill("2.02");
  await fields.nth(1).fill("1.01");
  await click("Estimate relationship");
  await click("Apply fit");
  await click("Pendulum");
  await click("Advanced settings");
  await click("Use gravity lab’s mass law");
  assert.equal(await page.getByLabel("Law exponent").inputValue(), "1");
  await click("Save");
  await click("Experiment history");
  await click("Review");
  await page.getByText("New transfer questions", { exact: false }).waitFor();
  await page
    .locator("dialog")
    .getByRole("button", { name: "Saved", exact: true })
    .click();
  await page.locator("article .entry").first().click();
  assert.equal(await page.locator("h1").innerText(), "Pendulum lab");
  const records = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("wv-v2-guest")),
  );
  assert.equal(records.length, 4);
  assert.equal(records[0].setup.exponent, 1);
  assert.equal(
    records.filter((x) => x.kind === "trial")[0].setup.exponent,
    0.5,
  );
  console.log(
    "V1 migration, delayed review, fitting and cross-lab restore passed",
  );
} finally {
  await browser.close();
}
