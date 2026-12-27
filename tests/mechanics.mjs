import test from "node:test";
import assert from "node:assert/strict";
import {
  defaults,
  fit,
  period,
  swing,
  cart,
  measure,
  chooseLaw,
  transferLaw,
} from "../app/labs.ts";
import { layout, stations } from "../app/layouts.ts";
test("the frictionless cart coasts until the end, braking cannot reverse it", () => {
  const s = defaults.motion;
  assert.equal(cart(s, 0, 4, true).v, 4);
  assert.equal(cart(s, 0, 4, true).x, 14);
  assert.ok(cart(s, 0, 4).v < 1);
  assert.equal(cart({ ...s, friction: 0.3 }, 1, 4, true).v, 0);
  assert.equal(cart({ ...s, law: "instant" }, 0, 4).x, 2);
});
test("a full cycle returns to the initial angle and large angles increase period", () => {
  const s = { ...defaults.pendulum, angle: 5 };
  const t = period(s, 0, true);
  assert.ok(Math.abs(t / (2 * Math.PI * Math.sqrt(1.5 / 9.81)) - 1) < 0.001);
  assert.equal(t, period(s, 1, true));
  assert.ok(period(s, 1) < t);
  for (const angle of [5, 25, 60]) {
    const c = { ...s, angle };
    const full = period(c, 1);
    assert.ok(Math.abs(swing(c, 1, full / 4)) < 0.001);
    assert.ok(Math.abs(swing(c, 1, full / 2) + angle) < 0.001);
    assert.ok(Math.abs(swing(c, 1, full) - angle) < 1e-10);
  }
  assert.ok(period({ ...s, angle: 60 }, 0, true) > 1.05 * t);
});
test("seeded stations and boundary clearances", () => {
  for (const seed of [0, 1, 13, 999999]) {
    for (const compact of [true, false])
      assert.deepEqual(stations(seed, compact), stations(seed, compact));
    for (const angle of [5, 60])
      for (const length of [0.5, 3]) {
        const p = layout(
          { ...defaults.pendulum, length: [length, length], angle },
          seed,
        );
        assert.ok(
          p.scale * length * Math.sin((angle * Math.PI) / 180) + 0.56 < 3.8,
        );
      }
  }
  assert.ok(layout(defaults.motion, 5, 12).fallback);
  assert.ok(layout(defaults.gravity, -1).fallback);
  assert.throws(() => chooseLaw(defaults.pendulum, "push"));
  assert.throws(() => transferLaw(defaults.motion, defaults.gravity));
  const g = { ...defaults.gravity, exponent: 0.8 };
  const carried = transferLaw(g, defaults.pendulum);
  assert.equal(carried.exponent, 0.8);
  assert.deepEqual(measure(transferLaw(carried, g)), measure(g));
});
test("known exponent fits and impossible inputs", () => {
  const g = defaults.gravity;
  const fitted = fit(g, 2.02, 1.43);
  assert.equal(fitted.exponent, 0.5);
  assert.throws(() => fit(g, 2, 3));
  assert.equal(fit(defaults.motion, 3, 2).loss, 1);
  assert.deepEqual(measure(defaults.pendulum, true), [
    period(defaults.pendulum, 0, true),
    period(defaults.pendulum, 0, true),
  ]);
});
