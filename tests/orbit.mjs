import test from "node:test";
import assert from "node:assert/strict";
import { mu, orbitAt, minutes, orbital } from "../app/orbits.ts";
import { measure } from "../app/labs.ts";
test("Kepler reference closes and conserves energy and momentum for every orbit extreme", () => {
  let worst = 0;
  for (const eccentricity of [0, 0.12, 0.25])
    for (const planet of [0.5, 1, 3])
      for (const a of [9000, 10300, 26000]) {
        const s = { ...orbital, planet, eccentricity, axis: [a, a] };
        const T = minutes(s, 0, true);
        assert.ok(
          Math.abs(
            T / ((2 * Math.PI * Math.sqrt(a ** 3 / (mu * planet))) / 60) - 1,
          ) < 1e-12,
        );
        const expectedE = (-mu * planet) / (2 * a),
          expectedH = Math.sqrt(mu * planet * a * (1 - eccentricity ** 2));
        for (let j = 0; j <= 360; j++) {
          const { r, x, y, vx, vy } = orbitAt(s, 0, (T * j) / 360, true);
          assert.ok(r > 6371);
          worst = Math.max(
            worst,
            Math.abs(
              ((vx * vx + vy * vy) / 2 - (mu * planet) / r) / expectedE - 1,
            ),
            Math.abs((x * vy - y * vx) / expectedH - 1),
          );
          if (j === 360)
            assert.ok(Math.hypot(x - a * (1 - eccentricity), y) < 1e-7);
        }
      }
  assert.ok(worst < 1e-11);
  console.log("Worst relative invariant error:", worst);
});
test("payload affects only the alternative and radius affects reference period", () => {
  const s = { ...orbital, law: "payload", axis: [14000, 14000], mass: [1, 4] };
  assert.equal(measure(s, true)[0], measure(s, true)[1]);
  assert.equal(measure(s)[0], 2 * measure(s)[1]);
  assert.ok(
    Math.abs(
      measure(orbital, true)[1] / measure(orbital, true)[0] - Math.sqrt(8),
    ) < 1e-12,
  );
});
