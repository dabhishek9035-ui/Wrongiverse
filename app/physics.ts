export const laws = {
  mass: "Heavier objects fall faster",
  size: "Larger objects fall faster",
  equal: "All objects fall equally, even in air",
  drag: "Gravity with air resistance",
};
export type Setup = {
  height: number;
  mass: number[];
  radius: number[];
  air: boolean;
  law: keyof typeof laws;
  exponent: number;
};
export const initial: Setup = {
  law: "mass",
  mass: [1, 5],
  radius: [0.1, 0.1],
  air: false,
  height: 20,
  exponent: 0.5,
};
export function trajectory(s: Setup, i: number, reference = false) {
  const m = s.mass[i],
    r = s.radius[i],
    law = reference ? "drag" : s.law;
  const a =
    9.81 *
    Math.pow(law === "mass" ? m : law === "size" ? r / 0.1 : 1, s.exponent);
  const k =
    s.air && law !== "equal" ? (0.5 * 1.225 * 0.47 * Math.PI * r * r) / m : 0;
  const distance = (t: number) =>
    k ? Math.log(Math.cosh(t * Math.sqrt(a * k))) / k : (a * t * t) / 2;
  let low = 0,
    high = 30;
  for (let n = 0; n < 40; n++) {
    const mid = (low + high) / 2;
    if (distance(mid) < s.height) low = mid;
    else high = mid;
  }
  return {
    impact: high,
    remaining: (t: number) => Math.max(0, s.height - distance(t)),
  };
}
export const arrivals = (s: Setup, ref = false) =>
  [0, 1].map((i) => trajectory(s, i, ref).impact);
export const choices = ["Sphere A", "Sphere B", "Together", "Unsure"];
export const prior = [0.2, 0.2, 0.2, 0.2, 0.2];
