import type { Settings, Room } from "./labs.ts";

// Scene units are normalized for display. Simulation values remain SI.
export const kits = {
  impact: {
    mounts: [-2, 2],
    camera: [12, 9, 2, 12],
    instrument: "force",
    depth: 5,
  },
  orbit: {
    mounts: [0, 0],
    camera: [20, 16, 0, 15],
    instrument: "period",
    depth: 7,
  },
  gravity: {
    mounts: [-2.85, 2.85],
    camera: [17.5, 16, 3.64, 7.56],
    instrument: "timer",
    depth: 4,
  },
  motion: {
    mounts: [-2.1, 2.1],
    camera: [19, 14, 1.3, 15],
    instrument: "odometer",
    depth: 7,
  },
  pendulum: {
    mounts: [-3.8, 3.8],
    camera: [19, 15, 3.65, 5],
    instrument: "period",
    depth: 3,
  },
};
export const colorsByLab = {
  impact: "#5de8ff",
  orbit: "#69f2cf",
  gravity: "#5de8ff",
  motion: "#ffaa5b",
  pendulum: "#ba9aff",
};
export const roomsizes = [16, 18, 20];
export function layout(s: Settings, seed: number, limit = 20) {
  const kit = kits[s.room];
  const reach =
    s.room === "pendulum"
      ? Math.max(...s.length) * 1.75 * Math.sin((s.angle * Math.PI) / 180)
      : 0;
  const span =
    s.room === "motion"
      ? 16
      : s.room === "pendulum"
        ? 2 * (4.6 + Math.min(2.85, reach))
        : 13;
  const size = roomsizes.find((w) => w >= span + 1 && w <= limit);
  const fallback =
    !size || !Number.isInteger(seed) || seed < 0 || seed > 999999;
  const spanLimit =
    s.room === "pendulum"
      ? Math.min(1.75, (2.85 / Math.max(0.01, reach)) * 1.75)
      : 1;
  return {
    ...kit,
    room: s.room,
    width: fallback ? 20 : size!,
    fallback,
    detail: limit >= 18 && !fallback,
    lampOffset: fallback ? 0 : ((seed % 12) * Math.PI) / 24,
    scale: spanLimit,
  };
}
export type Layout = ReturnType<typeof layout>;
export function stations(seed: number, vertical = false) {
  const row = (["gravity", "motion", "pendulum", "orbit"] as Room[]).map(
    (room, i) => ({
      room,
      x: vertical ? -3.3 : (i - 1.5) * 13.3,
      z: vertical
        ? (i - 1.5) * 16
        : (i === 1 || i === 2 ? -2.9 : 2.1) + Math.sin(seed + i) * 0.48,
      r: vertical ? 3.9 : 5.2,
    }),
  );
  if (
    !row.every((s, i) =>
      row.every(
        (t, j) => i === j || Math.hypot(t.x - s.x, t.z - s.z) > s.r + t.r + 1,
      ),
    )
  )
    throw Error("Station clearance failed");
  return row;
}
