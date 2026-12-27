import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1366, height: 850 } });
const errors = [];
page.setDefaultTimeout(14000);
page.on("pageerror", (e) => {
  errors.push(e.message);
  console.error(e.message.slice(0, 200));
});
page.on("response", (r) => {
  if (r.status() >= 400) {
    console.log(r.url(), r.status());
    errors.push(r.url());
  }
});
const button = (name) => page.getByRole("button", { name, exact: true });
const click = (name) => button(name).click();
const shot = async (name) => {
  await page.waitForTimeout(900);
  await page.screenshot({ path: "tests/" + name + ".png" });
};
try {
  await page.goto("http://127.0.0.1:3000", { timeout: 90000 });
  await button("Motion lab").waitFor();
  await shot("hub");
  await page.setViewportSize({ width: 390, height: 844 });
  await shot("smallhub");
  await page.setViewportSize({ width: 1366, height: 850 });
  await click("Motion lab");
  await page.locator(".tag").first().waitFor();
  await shot("motion");
  await click("Test my belief");
  await click("Same speed as at release");
  await click("Run comparison");
  await page.getByText("Experiment report").waitFor();
  await shot("cart-report");
  await page.locator("dialog .test").click();
  await page.keyboard.press("Escape");
  await click("Pendulum");
  await page.locator(".tag").first().waitFor();
  await shot("swing");
  await click("Swing");
  await page.waitForTimeout(370);
  await click("Pause");
  await click("Compare");
  await shot("duo");
  await click("Test my belief");
  await click("Together");
  await click("Run comparison");
  await page.getByText("Experiment report").waitFor();
  await click("Check my understanding");
  await click("No change");
  await page
    .getByLabel("Explanation", { exact: true })
    .fill("Mass cancels out.");
  await click("Reflect");
  await page.getByText("That prediction fits").waitFor();
  await page.keyboard.press("Escape");
  await click("Account");
  await click("Create a local account");
  await page.getByLabel("Username").fill("test_" + Date.now());
  await page.getByLabel("Password").fill("only-a-local-smoke-test");
  await click("Create account");
  await page.locator("dialog").waitFor({ state: "hidden" });
  await click("Motion");
  await click("Save");
  await button("Saved").waitFor();
  await page.reload();
  await page.locator(".tag").first().waitFor();
  await click("Experiment history");
  await page.locator(".entry").first().click();
  assert.equal(await page.locator("h1").innerText(), "Motion lab");
  await click("Account");
  await click("Delete account");
  await click("Confirm deletion");
  await page.locator("dialog").waitFor({ state: "hidden" });
  assert.deepEqual(errors, []);
  console.log("V2 passed");
} catch (e) {
  await shot("failure");
  console.error((await page.locator("body").innerText()).slice(-620));
  throw e;
} finally {
  await browser.close();
}
