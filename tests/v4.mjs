import { chromium } from "playwright";
import assert from "node:assert/strict";
const live = process.env.WV_LIVE_TEST === "yes";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const p = await browser.newPage({ viewport: { width: 1366, height: 850 } });
p.setDefaultTimeout(45000);
const errors = [];
p.on("pageerror", (e) => errors.push(e.message.slice(0, 200)));
p.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text().slice(0, 150));
});
const button = (name) => p.getByRole("button", { name, exact: true });
const click = (name) => button(name).click();
const shot = async (name) => {
  await p.waitForTimeout(800);
  await p.screenshot({ path: "tests/" + name + ".png" });
};
const claim = "punching a wall asserts more force on our hand then the wall";
const truck = "When a truck hits a car, the heavier vehicle exerts more force.";
const saved = () =>
  p.evaluate(() =>
    JSON.parse(localStorage.getItem("wv-v2-guest")).filter(
      (e) => e.kind === "project",
    ),
  );
const generate = async (text) => {
  await p.getByLabel("Describe your belief").fill(text);
  await click("Generate project");
  await p.waitForFunction(
    () =>
      !document.querySelector("dialog") ||
      document.querySelector("dialog [role=alert]"),
  );
  if (!(await p.locator("dialog").count()))
    await p.locator(".instrument").first().waitFor();
  if (await p.locator("dialog").count())
    throw Error((await p.locator("dialog").innerText()).slice(-330));
  const row = (await saved())[0];
  assert.equal(row.belief, text);
  assert.ok(p.url().endsWith("#project/" + row.id));
  if (live) assert.equal(row.project.source, "OpenAI");
  console.log("Project", row.project.title, row.project.source, row.setup.law);
  return row;
};
try {
  if (!live)
    await p.route("**/api/v4/projects/generate", (r) => {
      const first = r.request().postDataJSON().text === claim;
      return r.fulfill({
        json: {
          seed: 721,
          project: {
            title: first ? "Hand vs Wall" : "Truck vs Car",
            source: "Local rules",
            interpretation: "Collision",
            revision: 1,
          },
          setup: {
            room: "impact",
            speed: 3,
            mass: first ? [1, 5] : [9, 3],
            material: first ? "brick" : "steel",
            ratio: 1.6,
            ...(first
              ? { a: "glove", b: "wall", law: "striker" }
              : { a: "truck", b: "car", law: "massive" }),
          },
        },
      });
    });
  await p.goto("http://127.0.0.1:3000", { timeout: 90000 });
  await click("Build from a belief");
  const initial = await generate(claim);
  assert.equal(initial.setup.a, "glove");
  assert.equal(initial.setup.b, "wall");
  assert.equal(initial.setup.law, "striker");
  await p.locator(".impact canvas").first().waitFor();
  await shot("impact");
  await click("Inspect peak");
  const peak = await p.locator(".instrument strong").first().innerText();
  assert.ok(parseFloat(peak) > 0);
  await p.getByTitle("Reset time").click();
  await click("Run impact");
  await button("Pause").waitFor();
  await click("Pause");
  await click("Compare");
  await click("Inspect reference peak");
  await p.locator(".impact canvas").nth(1).waitFor();
  await shot("impact-compare");
  const values = (await p.locator(".instrument strong").allTextContents()).map(
    parseFloat,
  );
  console.log("At reference peak (N)", values);
  assert.ok(values[0] > values[1] && values[2] > 0 && values[2] === values[3]);
  assert.ok(parseFloat(peak) > values[0]);
  await p.setViewportSize({ width: 820, height: 950 });
  await shot("impact-tablet");
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    820,
  );
  await p.setViewportSize({ width: 390, height: 844 });
  await shot("impact-mobile");
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    390,
  );
  await p.setViewportSize({ width: 1366, height: 850 });
  await p.getByLabel("Contact surface").selectOption("foam");
  await click("Save changes");
  await button("Saved").waitFor();
  await p.reload();
  await p.getByRole("heading", { name: "Hand vs Wall" }).waitFor();
  assert.equal(await p.getByLabel("Contact surface").inputValue(), "foam");
  assert.equal((await saved())[0].project.revision, 2);
  await click("Test my belief");
  await click("Moving object A");
  await p
    .getByLabel("Reason", { exact: true })
    .fill("I thought the hand felt more force because the wall stays still.");
  await click("Run comparison");
  await p.getByText("Experiment report").waitFor();
  assert.match(
    await p.locator("dialog").innerText(),
    /Real physics gives Equal magnitudes/,
  );
  await shot("impact-report");
  if (live) {
    await click("Explain");
    await button("Ask").waitFor();
    const feedback = await p.locator(".coach").innerText();
    console.log("Coach", feedback.slice(0, 200));
    assert.match(
      feedback,
      /OpenAI · the moving object A feels more contact force/,
    );
    assert.match(feedback, /Test this reasoning/);
    await shot("impact-coach");
  }
  await p.keyboard.press("Escape");
  await click("My projects");
  await click("New project");
  const other = await generate(truck);
  assert.equal(other.setup.a, "truck");
  assert.equal(other.setup.b, "car");
  assert.equal(other.setup.law, "massive");
  assert.notEqual(other.id, initial.id);
  assert.equal((await saved()).length, 2);
  await shot("impact-truck");
  await click("My projects");
  await shot("impact-projects");
  await p.locator("dialog .entry").filter({ hasText: "Hand vs Wall" }).click();
  await p.getByRole("heading", { name: "Hand vs Wall" }).waitFor();
  assert.equal(await p.getByLabel("Contact surface").inputValue(), "foam");
  assert.deepEqual(errors, []);
  console.log("V4 passed");
} catch (e) {
  await shot("impact-error");
  console.log(errors, (await p.locator("body").innerText()).slice(-390));
  throw e;
} finally {
  await browser.close();
}
