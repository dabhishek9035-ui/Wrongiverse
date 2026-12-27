export const bodies = {
  glove: "Hand",
  hammer: "Hammer",
  ball: "Ball",
  cart: "Cart",
  block: "Block",
  car: "Car",
  truck: "Truck",
  wall: "Wall",
};
export const stiffness = {
  foam: 3200,
  rubber: 15000,
  brick: 65000,
  steel: 140000,
};
export const impactLaws = {
  striker: "A feels more force",
  target: "B feels more force",
  massive: "The heavier body exerts more",
  reciprocal: "Equal and opposite forces",
};
export type Impact = {
  room: "impact";
  law: keyof typeof impactLaws;
  a: Exclude<keyof typeof bodies, "wall">;
  b: Exclude<keyof typeof bodies, "hammer" | "glove">;
  mass: number[];
  speed: number;
  ratio: number;
  material: keyof typeof stiffness;
};
export const impactDefault: Impact = {
  room: "impact",
  law: "striker",
  a: "glove",
  b: "wall",
  material: "brick",
  speed: 3,
  ratio: 1.6,
  mass: [1, 5],
};
export const impactCatalog = {
  title: "Impact",
  action: "Run impact",
  object: "Body",
  measure: "Peak force",
  unit: "N",
  axis: "Force along the track (N)",
  laws: impactLaws,
  question: "During contact, which object experiences the larger force?",
  answers: ["Moving object A", "Target B", "Equal magnitudes", "Unsure"],
  models: [
    "A feels more",
    "B feels more",
    "Heavier exerts more",
    "Newton’s third law",
    "Uncertain",
  ],
  help: "The striker approaches from the left. The target starts at rest. A linear spring models contact. Surfaces and masses are illustrative. A fixed wall is supported. Other targets can recoil.",
};
export const impactName = (s: Impact) => bodies[s.a] + " vs " + bodies[s.b];
export function ruleText(s: Impact) {
  const a = bodies[s.a] + (s.a === s.b ? " A" : ""),
    b = bodies[s.b] + (s.a === s.b ? " B" : "");
  return s.law === "reciprocal"
    ? "Both forces have equal magnitude and point in opposite directions."
    : s.law === "massive"
      ? "The heavier body exerts " +
        s.ratio +
        "× as much force when masses differ."
      : (s.law === "striker" ? a : b) +
        " feels " +
        s.ratio +
        "× the force on the " +
        (s.law === "striker" ? b : a).replace(/^./, (c) => c.toLowerCase()) +
        ".";
}
// For compression q, F_A = -u kq and F_B = +w kq. The reference
// has u=w=1. The support absorbs the impulse for a fixed wall.
export function contact(s: Impact, real = false) {
  const law = real ? "reciprocal" : s.law,
    fixed = s.b === "wall";
  const ma = s.mass[0],
    mb = fixed ? Infinity : s.mass[1];
  const u = law === "striker" || (law === "massive" && mb > ma) ? s.ratio : 1;
  const w = law === "target" || (law === "massive" && ma > mb) ? s.ratio : 1;
  const k = stiffness[s.material];
  const omega = Math.sqrt(k * (u / ma + w / mb));
  const peak = (k * s.speed) / omega;
  return {
    omega,
    duration: Math.PI / omega,
    peak: [u * peak, w * peak],
    fraction: u / ma / (u / ma + w / mb),
  };
}
// Both worlds are sampled at identical physical times. The viewer slows
// the brief contact interval, then returns to the approach time scale.
export const endTime = 5;
export function impactSeconds(s: Impact, clock: number) {
  const period = contact(s, true).duration;
  if (clock < 1.25) return ((clock - 1.25) * 0.2) / s.speed;
  if (clock <= 3.75) return ((clock - 1.25) * period) / 2.5;
  return period + ((clock - 3.75) * 0.2) / s.speed;
}
export function sampleContact(s: Impact, t: number, real = false) {
  const { omega, duration, peak, fraction } = contact(s, real);
  const phase = Math.max(0, Math.min(Math.PI, omega * t));
  const pulse = t <= 0 || t >= duration ? 0 : Math.sin(phase);
  const compression = (s.speed * pulse) / omega;
  const relative =
    t < 0
      ? s.speed * t
      : t >= duration
        ? -s.speed * (t - duration)
        : compression;
  const diff = s.speed * t - relative;
  const dv = s.speed * (1 - Math.cos(phase));
  return {
    force: [-peak[0] * pulse, peak[1] * pulse],
    x: [s.speed * t - fraction * diff, (1 - fraction) * diff],
    v: [s.speed - fraction * dv, (1 - fraction) * dv],
    compression,
    pulse,
    stage:
      t < 0
        ? "Approach"
        : t >= duration
          ? "Rebound"
          : t < duration / 2
            ? "Compression"
            : "Release",
  };
}
