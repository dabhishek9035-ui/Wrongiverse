export const orbitLaws = {
  synchronous: "All satellites take the same time",
  uniform: "Period scales directly with orbit size",
  payload: "Heavier satellites orbit faster",
  kepler: "Kepler’s third law",
};
export type Orbital = {
  room: "orbit";
  law: keyof typeof orbitLaws;
  axis: number[];
  mass: number[];
  planet: number;
  eccentricity: number;
};
export const orbital: Orbital = {
  room: "orbit",
  law: "synchronous",
  axis: [10000, 20000],
  mass: [1, 4],
  planet: 1,
  eccentricity: 0.12,
};
export const orbitCatalog = {
  title: "Orbits",
  action: "Launch",
  object: "Satellite",
  measure: "Period",
  unit: "min",
  axis: "Along major axis (km)",
  laws: orbitLaws,
  question: "How many turns does A complete in the time B takes for one orbit?",
  answers: ["Below 1.25", "1.25 to under 2.25", "2.25 or more", "Unsure"],
  models: [
    "Same period",
    "Linear scaling",
    "Payload effect",
    "Kepler",
    "Uncertain",
  ],
  help: "Two independent test satellites orbit a planet of fixed radius. Both start at periapsis on coplanar ellipses. Semi-major axis sets orbit size. The reference model ignores atmosphere and mutual gravity.",
};
export const mu = 398600.4418;
export function minutes(s: Orbital, i: number, real = false) {
  const a = s.axis[i],
    law = real ? "kepler" : s.law;
  const p = (2 * Math.PI * Math.sqrt(1e12 / (mu * s.planet))) / 60;
  const exponent = law === "uniform" ? 1 : law === "synchronous" ? 0 : 1.5;
  return (
    (p * Math.pow(a / 10000, exponent)) /
    (law === "payload" ? Math.sqrt(s.mass[i]) : 1)
  );
}
// Solve Kepler's equation analytically in time rather than integrating per frame.
export function orbitAt(s: Orbital, i: number, tMinutes: number, real = false) {
  const a = s.axis[i],
    e = s.eccentricity,
    n = (2 * Math.PI) / (minutes(s, i, real) * 60);
  const mean = (tMinutes * 60 * n) % (2 * Math.PI);
  let E = mean;
  for (let k = 0; k < 7; k++)
    E -= (E - e * Math.sin(E) - mean) / (1 - e * Math.cos(E));
  const c = Math.cos(E),
    d = Math.sin(E),
    b = a * Math.sqrt(1 - e * e),
    rate = n / (1 - e * c);
  return {
    x: a * (c - e),
    y: b * d,
    vx: -a * d * rate,
    vy: b * c * rate,
    r: a * (1 - e * c),
  };
}
export const minutesPerSecond = (s: Orbital) =>
  Math.max(minutes(s, 0, true), minutes(s, 1, true)) / 8;
