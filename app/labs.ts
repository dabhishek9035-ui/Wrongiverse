import { initial, laws, trajectory, type Setup } from "./physics.ts";
import {
  bodies,
  contact,
  endTime,
  impactCatalog,
  impactDefault,
  ruleText,
  sampleContact,
  type Impact,
} from "./impact.ts";

import {
  orbitCatalog,
  orbital,
  minutes,
  minutesPerSecond,
  orbitAt,
  type Orbital,
} from "./orbits.ts";
export const rooms = ["gravity", "motion", "pendulum", "orbit"] as const;
export type Room = (typeof rooms)[number] | "impact";
export const isRoom = (key: string): key is Room =>
  key === "impact" || rooms.some((r) => r === key);
export const motionLaws = {
  push: "Motion needs a continuous push",
  inertia: "Newtonian inertia",
  frictionless: "Friction has no effect",
  instant: "Stop as soon as the push ends",
};
export const swingLaws = {
  heavy: "Heavier pendulums swing faster",
  long: "Longer pendulums swing faster",
  ideal: "Mass does not affect the period",
  same: "All pendulums keep the same time",
};
export type Gravity = Setup & { room: "gravity" };
export type Motion = {
  room: "motion";
  law: keyof typeof motionLaws;
  mass: number[];
  force: number;
  pushTime: number;
  friction: number;
  loss: number;
};
export type Swing = {
  room: "pendulum";
  law: keyof typeof swingLaws;
  mass: number[];
  length: number[];
  gravity: number;
  angle: number;
  exponent: number;
};
export type Settings = Gravity | Motion | Swing | Orbital | Impact;
export const defaults: Record<Room, Settings> = {
  impact: impactDefault,
  orbit: orbital,
  gravity: { room: "gravity", ...initial },
  motion: {
    room: "motion",
    law: "push",
    mass: [1, 2],
    force: 4,
    pushTime: 1,
    friction: 0,
    loss: 1.2,
  },
  pendulum: {
    room: "pendulum",
    law: "heavy",
    mass: [1, 4],
    length: [1.5, 1.5],
    angle: 25,
    gravity: 9.81,
    exponent: 0.5,
  },
};
export const catalog = {
  impact: impactCatalog,
  orbit: orbitCatalog,
  gravity: {
    title: "Gravity",
    action: "Drop",
    object: "Sphere",
    measure: "Impact",
    unit: "s",
    axis: "Height (m)",
    laws,
    question: "Which sphere lands first?",
    answers: ["Sphere A", "Sphere B", "Together", "Unsure"],
    models: ["Mass", "Radius", "Always equal", "Gravity and drag", "Uncertain"],
    help: "Compare free fall in a vacuum and in air. Release height is measured from the bottom of each sphere.",
  },
  motion: {
    title: "Motion",
    action: "Push",
    object: "Cart",
    measure: "Distance",
    unit: "m",
    axis: "Distance (m)",
    laws: motionLaws,
    question: "How fast will A move three seconds after the push ends?",
    answers: [
      "Same speed as at release",
      "Slower, still moving",
      "At rest",
      "Unsure",
    ],
    models: [
      "Continuous push",
      "Newtonian inertia",
      "No friction",
      "Immediate stop",
      "Uncertain",
    ],
    help: "Push both carts with the same force, then observe three seconds of coasting. Set friction to zero to isolate inertia. Track scale adapts to the longest run.",
  },
  pendulum: {
    title: "Pendulum",
    action: "Swing",
    object: "Bob",
    measure: "Period",
    unit: "s",
    axis: "Angle (°)",
    laws: swingLaws,
    question: "Which bob completes its first cycle sooner?",
    answers: ["Bob A", "Bob B", "Together", "Unsure"],
    models: [
      "Mass",
      "Inverted length",
      "Simple pendulum",
      "Fixed period",
      "Uncertain",
    ],
    help: "Release both bobs at the same angle. One period is a full return to that angle. The solver includes the effect of large angles and assumes no damping.",
  },
};
export function lawTitle(s: Settings): string {
  return catalog[s.room].laws[s.law];
}
export function describe(s: Settings) {
  if (s.room === "impact") return ruleText(s);
  if (s.room === "orbit")
    return {
      synchronous: "Period is fixed at the 10,000 km orbit value.",
      uniform: "Doubling orbit size doubles the period.",
      payload: "Period scales with the inverse square root of payload mass.",
      kepler: "Period scales with orbit size to the power 1.5.",
    }[s.law];
  if (s.room === "motion")
    return {
      push: "After release, an extra " + s.loss + " m/s² slows both carts.",
      instant: "Velocity falls to zero at release.",
      inertia: "Only friction slows the carts after release.",
      frictionless: "The carts ignore surface friction.",
    }[s.law];
  if (s.room === "pendulum")
    return {
      heavy: "Period scales with mass to the power −" + s.exponent / 2 + ".",
      long: "Period decreases with the square root of length.",
      ideal: "Length, angle and gravity determine the period.",
      same: "Both bobs follow a fixed 1 m pendulum.",
    }[s.law];
  return s.law === "equal"
    ? "Air drag is ignored."
    : s.law === "drag"
      ? "Uniform gravity with optional air drag."
      : "Acceleration scales with " +
        (s.law === "mass" ? "mass" : "radius") +
        " to the power " +
        s.exponent +
        ".";
}
export function explanation(s: Settings) {
  if (s.room === "impact")
    return (
      "Each object pushes on the other with the same force in opposite directions at every instant of contact. " +
      (s.b === "wall"
        ? "The wall stays still because its supports balance the contact force."
        : "Different masses can accelerate differently under equal forces.") +
      " Deformation alone cannot tell you which force is greater."
    );
  if (s.room === "orbit")
    return "At a fixed planet mass, period is proportional to the semi-major axis raised to 3/2. Doubling that axis takes about 2.83 times as long. Satellite mass cancels from the test-particle equations.";
  if (s.room === "motion")
    return s.friction
      ? "Once the push ends, friction opposes motion. It reduces speed by μg each second until the cart stops."
      : "When the push ends, the net force is zero. Each cart keeps its release velocity. The same push gave the lighter cart more acceleration if masses differed.";
  if (s.room === "pendulum")
    return "Gravity pulls harder on a heavier bob, but its inertia increases in the same proportion. At the same angle and gravity, period scales with the square root of length, independently of mass.";
  return s.air
    ? "Drag opposes motion. A greater area increases drag at the same speed. A higher mass reduces the acceleration caused by that drag."
    : "In a vacuum both spheres land together. Force and inertia scale together, so a = mg/m = g.";
}
export function chooseLaw(s: Settings, law: string): Settings {
  if (s.room === "impact") {
    if (!Object.hasOwn(impactCatalog.laws, law))
      throw Error("Unknown collision rule.");
    return { ...s, law: law as Impact["law"] };
  }
  if (s.room === "orbit" && Object.hasOwn(orbitCatalog.laws, law))
    return {
      ...s,
      law: law as Orbital["law"],
      mass: law === "payload" ? [4, 1] : [1, 1],
      axis: law === "payload" ? [14000, 14000] : [10000, 20000],
    };
  if (!Object.hasOwn(catalog[s.room].laws, law))
    throw new Error(
      "This law requires another lab. Open its station to use it.",
    );
  if (s.room === "gravity")
    return {
      ...s,
      law: law as Gravity["law"],
      air: law === "drag" || law === "equal",
      mass: law === "size" ? [1, 1] : [1, 5],
      radius: law === "size" ? [0.08, 0.16] : [0.1, 0.1],
    };
  if (s.room === "motion")
    return {
      ...s,
      law: law as Motion["law"],
      friction: law === "frictionless" ? 0.1 : s.friction,
    };
  if (s.room === "orbit") throw Error("Unsupported orbit law");
  return {
    ...s,
    law: law as Swing["law"],
    length: law === "long" || law === "same" ? [1, 2] : [1.5, 1.5],
    mass: law === "heavy" ? [1, 4] : [1, 1],
  };
}
// Carry the same mass-dependent gravitational field between rooms. The
// pendulum's restoring acceleration scales with g, so its period uses -k/2.
export function transferLaw(from: Settings, to: Settings): Settings {
  if (
    from.room === "gravity" &&
    to.room === "pendulum" &&
    from.law === "mass"
  ) {
    return {
      ...to,
      law: "heavy",
      mass: [...from.mass],
      exponent: from.exponent,
      gravity: 9.81,
    };
  }
  if (
    from.room === "pendulum" &&
    to.room === "gravity" &&
    from.law === "heavy"
  ) {
    return {
      ...to,
      law: "mass",
      mass: [...from.mass],
      exponent: from.exponent,
      air: false,
    };
  }
  throw Error(
    "Only mass-dependent gravity transfers between the drop and pendulum rigs. The cart track tests horizontal forces separately.",
  );
}

// Cart starts at rest. Clamp acceleration and coasting to prevent friction reversing motion.
export function cart(s: Motion, i: number, t: number, real = false) {
  const law = real ? "inertia" : s.law;
  const friction = law === "frictionless" ? 0 : 9.81 * s.friction;
  const a = Math.max(0, s.force / s.mass[i] - friction);
  const powered = Math.min(s.pushTime, t),
    release = a * powered;
  const coast = law === "instant" ? 0 : release;
  const decel = friction + (law === "push" ? s.loss : 0);
  const dt = Math.min(
    Math.max(0, t - s.pushTime),
    decel ? coast / decel : Infinity,
  );
  return {
    x: (a * powered * powered) / 2 + coast * dt - (decel * dt * dt) / 2,
    v: t < s.pushTime ? release : Math.max(0, coast - decel * dt),
    release,
  };
}

// Complete elliptic integral via arithmetic-geometric mean, then integrate
// the dimensionless pendulum once per initial angle for timeline sampling.
export function period(s: Swing, i: number, real = false) {
  const law = real ? "ideal" : s.law;
  let a = 1,
    b = Math.cos((s.angle * Math.PI) / 360);
  for (let j = 0; j < 7; j++) [a, b] = [(a + b) / 2, Math.sqrt(a * b)];
  const L = law === "long" ? 1 / s.length[i] : law === "same" ? 1 : s.length[i];
  return (
    ((2 * Math.PI * Math.sqrt(L / s.gravity)) / a) *
    (law === "heavy" ? s.mass[i] ** (-s.exponent / 2) : 1)
  );
}
const waves = new Map<number, Float64Array>();
export function swing(s: Swing, i: number, t: number, real = false) {
  const steps = 2048;
  if (!waves.has(s.angle)) {
    const samples = new Float64Array(steps + 1);
    const h = (period(s, 0, true) * Math.sqrt(s.gravity / s.length[0])) / steps;
    let theta = (s.angle * Math.PI) / 180,
      velocity = 0;
    for (let j = 0; j < steps; j++) {
      samples[j] = (theta * 180) / Math.PI;
      velocity -= (Math.sin(theta) * h) / 2;
      theta += velocity * h;
      velocity -= (Math.sin(theta) * h) / 2;
    }
    samples[steps] = s.angle;
    waves.set(s.angle, samples);
  }
  const phase = ((t / period(s, i, real)) % 1) * steps,
    j = Math.floor(phase),
    wave = waves.get(s.angle)!;
  return wave[j] + (wave[j + 1] - wave[j]) * (phase - j);
}
export function measure(s: Settings, real = false) {
  if (s.room === "impact") return contact(s, real).peak;
  if (s.room === "orbit") return [0, 1].map((i) => minutes(s, i, real));
  return [0, 1].map((i) =>
    s.room === "gravity"
      ? trajectory(s, i, real).impact
      : s.room === "motion"
        ? cart(s, i, s.pushTime + 3, real).x
        : period(s, i, real),
  );
}
export function sample(s: Settings, i: number, t: number, real = false) {
  if (s.room === "impact") return sampleContact(s, t, real).force[i];
  if (s.room === "orbit")
    return (i ? -1 : 1) * orbitAt(s, i, t * minutesPerSecond(s), real).x;
  return s.room === "gravity"
    ? trajectory(s, i, real).remaining(t)
    : s.room === "motion"
      ? cart(s, i, t, real).x
      : swing(s, i, t, real);
}
export function duration(s: Settings, compare: boolean) {
  if (s.room === "impact") return endTime;
  if (s.room === "orbit") return 8;
  const max = Math.max(...measure(s), ...(compare ? measure(s, true) : []));
  return s.room === "motion"
    ? s.pushTime + 3
    : s.room === "pendulum"
      ? max * 2
      : max;
}
export function conditions(s: Settings) {
  if (s.room === "impact")
    return (
      "A · " +
      bodies[s.a] +
      " (" +
      s.mass[0] +
      " kg) → B · " +
      bodies[s.b] +
      " (" +
      (s.b === "wall" ? "fixed" : s.mass[1] + " kg") +
      ") · " +
      s.speed +
      " m/s · " +
      s.material
    );
  const common = "A / B · " + s.mass.join(" / ") + " kg";
  if (s.room === "orbit")
    return (
      common +
      " · axes " +
      s.axis.join(" / ") +
      " km · e " +
      s.eccentricity +
      " · " +
      s.planet +
      " Earth masses"
    );
  if (s.room === "gravity")
    return (
      common +
      " · " +
      s.height +
      " m · " +
      s.radius.map((r) => Math.round(r * 100)).join(" / ") +
      " cm · " +
      (s.air ? "air" : "vacuum")
    );
  if (s.room === "motion")
    return (
      common + " · " + s.force + " N for " + s.pushTime + " s · μ " + s.friction
    );
  return (
    common +
    " · " +
    s.length.join(" / ") +
    " m · " +
    s.angle +
    "° · " +
    s.gravity +
    " m/s²"
  );
}
export function fit(s: Settings, first: number, second: number) {
  if (s.room === "impact")
    throw Error("Adjust the force ratio in the impact controls.");
  if (s.room === "orbit")
    throw Error("Use the orbital controls to test a period law.");
  if (![first, second].every((n) => n > 0 && Number.isFinite(n)))
    throw Error("Enter two positive measurements.");
  if (s.room === "motion") {
    // Coast speed at 1 and 2 seconds for a 4 m/s release in vacuum.
    const loss = (4 - first + 2 * (4 - second)) / 5;
    if (
      Math.abs(first - (4 - loss)) > 0.12 ||
      Math.abs(second - (4 - 2 * loss)) > 0.12 ||
      loss < -0.02 ||
      loss > 2
    )
      throw Error(
        "These speeds do not fit constant slowing. What speed do you expect one second after release?",
      );
    return {
      ...s,
      force: 4,
      mass: [1, 2],
      pushTime: 1,
      friction: 0,
      law: loss < 0.05 ? "inertia" : "push",
      loss: Math.max(0.1, Math.round(loss * 10) / 10),
    } as Motion;
  }
  const baseline =
    s.room === "gravity"
      ? Math.sqrt(40 / 9.81)
      : period({ ...s, length: [1, 1], gravity: 9.81, angle: 5 }, 0, true);
  const k = (-2 * Math.log(second / first)) / Math.log(4);
  if (
    Math.abs(first - baseline) > 0.08 ||
    k < -0.05 ||
    k > 1.05 ||
    (k > 0.05 && k < 0.23)
  )
    throw Error(
      "This pair is outside the supported family. Check the 1 kg time, then consider whether quadrupling mass reduces it.",
    );
  const exponent =
    k < 0.05 ? 0.5 : Math.max(0.25, Math.min(1, Math.round(k * 100) / 100));
  return s.room === "gravity"
    ? ({
        ...s,
        mass: [1, 4],
        radius: [0.1, 0.1],
        air: false,
        height: 20,
        law: k < 0.05 ? "drag" : "mass",
        exponent,
      } as Gravity)
    : ({
        ...s,
        mass: [1, 4],
        length: [1, 1],
        angle: 5,
        gravity: 9.81,
        law: k < 0.05 ? "ideal" : "heavy",
        exponent,
      } as Swing);
}
