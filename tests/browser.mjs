import { chromium } from "playwright";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1366, height: 850 } });
  const failures = [];
  p.on("response", (r) => {
    if (r.status() >= 400) failures.push(r.url());
  });
  p.on("pageerror", (e) => failures.push(e.message));
  p.on("pageerror", (e) => console.log("ERROR", e.message));
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 280));
  });
  await p.route("**/api/v3/agents/interpret", (r) =>
    r.fulfill({
      json: { room: "gravity", law: "size", air: false, source: "Local rules" },
    }),
  );
  await p.route("**/api/tutor/respond", (r) =>
    r.fulfill({ json: { question: "What would change with air?" } }),
  );
  await p.goto("http://127.0.0.1:3000", { timeout: 90000 });
  await p.getByRole("button", { name: "Gravity", exact: true }).click();
  await p.waitForTimeout(4500);
  const shot = (name) => p.screenshot({ path: "tests/" + name + ".png" });
  await shot("lab");
  const click = (text) =>
    p.getByText(text, { exact: true }).last().click({ timeout: 6000 });
  await click("Test my belief");
  await click("Together");
  await click("Run comparison");
  await p.waitForTimeout(4000);
  await shot("report");
  await click("Experiment report");
  await p.keyboard.press("Escape");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(900);
  await shot("mobile");
  await click("View report");
  await click("Check my understanding");
  await click("Together");
  await p
    .getByLabel("Moon explanation")
    .fill("Together because the acceleration is the same.");
  await click("Reflect");
  await p.getByText("Same time, different forces").waitFor();
  await p.keyboard.press("Escape");
  await click("Edit");
  await p.locator("textarea").fill("Larger objects fall faster.");
  await click("Apply belief");
  await p.locator("dialog").waitFor({ state: "hidden" });
  if ((await p.locator(".belief select").inputValue()) !== "size")
    throw Error("Wrong belief");
  await p.setViewportSize({ width: 900, height: 700 });
  await p.getByRole("button", { name: "Your universe" }).click();
  await click("Drop");
  await click("Pause");
  await shot("tablet");
  if (failures.length) throw Error(failures.join(", "));
  console.log("complete");
} finally {
  await browser.close();
}
