import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  bodies,
  contact,
  impactDefault,
  impactLaws,
  impactSeconds,
  sampleContact,
  stiffness,
} from "../app/impact.ts";
import { measure } from "../app/labs.ts";
const close = (x, y) =>
  assert.ok(Math.abs(x - y) < 1e-8 * Math.max(1, Math.abs(y)), x + " and " + y);
test("Contact pairs stay opposite throughout a reference strike and the wall does not move", () => {
  for (const material of Object.keys(stiffness))
    for (const mass of [
      [0.1, 1],
      [2, 9],
      [50, 0.1],
    ])
      for (const speed of [0.5, 3, 10]) {
        const s = { ...impactDefault, material, mass, speed };
        const ref = contact(s, true);
        close(ref.peak[0], speed * Math.sqrt(mass[0] * stiffness[material]));
        for (let i = 0; i <= 40; i++) {
          const frame = sampleContact(s, (ref.duration * i) / 40, true);
          close(frame.force[0] + frame.force[1], 0);
          close(frame.x[1], 0);
          close(frame.v[1], 0);
          close(
            mass[0] * frame.v[0] ** 2 +
              stiffness[material] * frame.compression ** 2,
            mass[0] * speed ** 2,
          );
        }
        close(sampleContact(s, ref.duration, true).v[0], -speed);
        close(
          sampleContact(s, impactSeconds(s, 2.5), true).force[1],
          ref.peak[1],
        );
      }
});
test("Free targets conserve momentum and kinetic plus spring energy during contact", () => {
  for (const mass of [
    [1, 1],
    [0.1, 50],
    [50, 0.1],
    [9, 3],
  ]) {
    const s = { ...impactDefault, b: "car", a: "truck", mass };
    const ref = contact(s, true);
    for (let j = 0; j <= 80; j++) {
      const t = (ref.duration * j) / 60;
      const { v, x, compression, force } = sampleContact(s, t, true);
      close(v[0] * mass[0] + v[1] * mass[1], mass[0] * s.speed);
      close(
        v[0] ** 2 * mass[0] +
          v[1] ** 2 * mass[1] +
          stiffness[s.material] * compression ** 2,
        mass[0] * s.speed ** 2,
      );
      close(Math.max(0, x[0] - x[1]), compression);
      close(force[0] + force[1], 0);
    }
  }
});
test("The entered hypothesis controls motion and force. Both simulations share a clock.", () => {
  const s = impactDefault;
  close(measure(s)[0] / measure(s)[1], s.ratio);
  close(measure(s, true)[0] / measure(s, true)[1], 1);
  assert.ok(contact(s).duration < contact(s, true).duration);
  const t = contact(s).duration;
  close(sampleContact(s, t).force[1], 0);
  assert.ok(sampleContact(s, t, true).force[1] > 0);
  for (const ratio of [1.1, 1.6, 3]) {
    const other = { ...s, ratio, law: "target" };
    close(measure(other)[1] / measure(other)[0], ratio);
  }
  const heavy = { ...s, a: "truck", b: "car", law: "massive", mass: [9, 3] };
  assert.ok(measure(heavy)[1] > measure(heavy)[0]);
  close(measure(heavy, true)[0], measure(heavy, true)[1]);
});

test("Python and the browser agree on both peak readings for all 672 contact configurations", () => {
  const cases = [];
  for (const a of Object.keys(bodies).filter((k) => k !== "wall"))
    for (const b of Object.keys(bodies).filter(
      (k) => !["hammer", "glove"].includes(k),
    ))
      for (const material of Object.keys(stiffness))
        for (const law of Object.keys(impactLaws)) {
          const mass = [
            [1, 4],
            [9, 3],
            [2, 2],
          ][cases.length % 3];
          cases.push({ ...impactDefault, a, b, material, law, mass });
        }
  const results = JSON.parse(
    execFileSync(
      "python",
      [
        "-c",
        `
import json,sys
from api.impact import Impact,forces
cases = [Impact.model_validate(c) for c in json.load(sys.stdin)]
print(json.dumps([[*forces(c,c.law),*forces(c,"reciprocal")] for c in cases]))
`,
      ],
      { input: JSON.stringify(cases), encoding: "utf8" },
    ),
  );
  assert.equal(results.length, 672);
  cases.forEach((s, i) =>
    [...measure(s), ...measure(s, true)].forEach((f, j) =>
      close(f, results[i][j]),
    ),
  );
});
