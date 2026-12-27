"use client";
import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as T from "three";
import { cart, measure, swing, type Motion, type Swing } from "./labs";
import { layout, type Layout, colorsByLab } from "./layouts";
import { Lighting, colors } from "./Kit";

type V = [number, number, number];
type Metal = { at: V; size: V; c?: string; glow?: boolean };
const steel = "#7090ac",
  ink = "#15253b",
  light = "#d8ecff";
export function Beam({ at, size, c = steel, glow = false }: Metal) {
  return (
    <mesh position={at}>
      <boxGeometry args={size} />
      {glow ? (
        <meshBasicMaterial color={c} />
      ) : (
        <meshStandardMaterial metalness={0.65} roughness={0.36} color={c} />
      )}
    </mesh>
  );
}
export function Ring({
  r,
  y,
  c,
  w = 0.035,
}: {
  r: number;
  y: number;
  c: string;
  w?: number;
}) {
  return (
    <mesh rotation={[Math.PI / 2, 0, 0]} position-y={y}>
      <torusGeometry args={[r, w, 8, 96]} />
      <meshBasicMaterial color={c} />
    </mesh>
  );
}
export function Pad({ plan }: { plan: Layout }) {
  const tint = colorsByLab[plan.room];
  const r = plan.width * 0.45;
  return (
    <group rotation-y={plan.lampOffset}>
      {[
        [r * 0.9, -0.98, 0.45, ink],
        [r * 0.97, -0.67, 0.24, steel],
        [r, -0.39, 0.39, ink],
        [r * 0.985, -0.13, 0.2, steel],
        [r * 0.944, -0.03, 0.07, "#192c41"],
      ].map(([radius, y, h, c]) => (
        <mesh key={y} position-y={+y}>
          <cylinderGeometry args={[+radius, +radius, +h, 96]} />
          <meshStandardMaterial
            color={String(c)}
            metalness={0.62}
            roughness={0.5}
          />
        </mesh>
      ))}
      <Ring r={r} y={-0.35} c={tint} w={0.048} />
      <Ring r={r * 0.91} y={0.02} c={tint} />
      {plan.detail &&
        Array.from({ length: 48 }, (_, i) => (
          <group key={i} rotation-y={(i * Math.PI) / 24}>
            <Beam
              at={[0, 0.016, r * 0.84]}
              size={[0.048, 0.025, i % 4 ? 0.25 : 0.62]}
              c={i % 4 ? steel : light}
            />
          </group>
        ))}
    </group>
  );
}
function CartBody({ color }: { color: string }) {
  return (
    <>
      <Beam at={[0, 0.36, 0]} size={[2.1, 0.37, 1.04]} c={ink} />
      <Beam at={[0, 0.71, 0]} size={[1.82, 0.52, 1.08]} c={color} />
      <Beam at={[-0.15, 1, 0]} size={[1.1, 0.1, 0.86]} c={light} />
      <Beam at={[0.91, 0.65, 0]} size={[0.06, 0.17, 0.78]} glow c={light} />
      {[-0.64, 0.64].flatMap((x) =>
        [-0.53, 0.53].map((z) => (
          <group
            position={[x, 0.3, z]}
            rotation-x={Math.PI / 2}
            key={x + ":" + z}
          >
            <mesh>
              <cylinderGeometry args={[0.32, 0.32, 0.22, 32]} />
              <meshStandardMaterial color={ink} />
            </mesh>
            <mesh>
              <cylinderGeometry args={[0.18, 0.18, 0.24, 32]} />
              <meshStandardMaterial color={steel} />
            </mesh>
            <mesh>
              <cylinderGeometry args={[0.085, 0.085, 0.25, 32]} />
              <meshBasicMaterial color={color} />
            </mesh>
          </group>
        )),
      )}
    </>
  );
}
function Track({
  s,
  plan,
  real,
  clock,
  objects,
  preview,
}: Shared & { s: Motion }) {
  const arrows = useRef<T.Group[]>([]);
  const longest = Math.max(0.1, ...measure(s), ...measure(s, true));
  useFrame(() => {
    if (preview) return;
    objects.current.forEach((obj, i) => {
      const { x } = cart(s, i, clock.current, real);
      obj.position.x = -6.1 + (12.2 * x) / longest;
      arrows.current[i].visible = clock.current < s.pushTime;
    });
  });
  return (
    <>
      {plan.mounts.map((z, i) => (
        <group position-z={z} key={z}>
          <Beam at={[0, 0.26, 0]} size={[15.5, 0.48, 1.92]} c={ink} />
          {[-0.7, 0.7].map((k) => (
            <group key={k}>
              <Beam at={[0, 0.51, k]} size={[15.6, 0.17, 0.16]} c={light} />
              <Beam
                at={[0, 0.31, k * 1.38]}
                size={[15, 0.06, 0.04]}
                c={colors[i]}
                glow
              />
            </group>
          ))}
          {Array.from({ length: 21 }, (_, n) => (
            <Beam
              key={n}
              at={[-6.1 + n * 0.61, 0.518, 0.42]}
              size={[0.032, 0.02, n % 5 ? 0.26 : 0.5]}
              c={light}
              glow
            />
          ))}
          <group
            position={[preview ? (i === 0 ? 2 : -2) : -6.1, 0.6, 0]}
            ref={(el) => {
              objects.current[i] = el!;
            }}
          >
            <group scale={preview ? 1.75 : 1}>
              <CartBody color={colors[i]} />
            </group>
            <group
              ref={(e) => {
                arrows.current[i] = e!;
              }}
              position={[0, preview ? 2.5 : 1.52, 0]}
            >
              <Beam
                at={[-0.2, 0, 0]}
                size={[1 + s.force / 10, 0.08, 0.08]}
                c={colors[i]}
                glow
              />
              <mesh position-x={0.44 + s.force / 20} rotation-z={-Math.PI / 2}>
                <coneGeometry args={[0.21, 0.5, 16]} />
                <meshBasicMaterial color={colors[i]} />
              </mesh>
            </group>
          </group>
        </group>
      ))}
    </>
  );
}
type Shared = {
  plan: Layout;
  real?: boolean;
  clock: { current: number };
  objects: { current: T.Group[] };
  preview?: boolean;
};
function Pendulums({ s, real, clock, objects, plan }: Shared & { s: Swing }) {
  useFrame(() =>
    objects.current.forEach((o, i) => {
      o.rotation.z = (swing(s, i, clock.current, real) * Math.PI) / 180;
    }),
  );
  return (
    <>
      {[-7.35, 7.35].map((p) => (
        <group key={p} position-x={p}>
          <Beam at={[0, 0.24, 0]} size={[0.86, 0.48, 2.2]} c={steel} />
          <Beam at={[0, 3.64, -0.32]} size={[0.42, 7.2, 0.51]} c={steel} />
          <Beam
            at={[0, 3.75, -0.05]}
            size={[0.078, 6.15, 0.04]}
            c="#a692ff"
            glow
          />
        </group>
      ))}
      <Beam at={[0, 7.2, -0.18]} size={[15.3, 0.42, 0.76]} c={steel} />
      <Beam at={[0, 7.22, 0.22]} size={[15, 0.048, 0.035]} c="#d3baff" glow />
      {plan.mounts.map((x, i) => {
        const len = plan.scale * s.length[i];
        return (
          <group key={i} position={[x, 7, 0]}>
            <Beam at={[0, 0.1, 0]} size={[1, 0.68, 1.05]} c={ink} />
            <mesh rotation-x={Math.PI / 2}>
              <cylinderGeometry args={[0.2, 0.2, 1.1, 24]} />
              <meshBasicMaterial color={colors[i]} />
            </mesh>
            <group
              ref={(el) => {
                objects.current[i] = el!;
              }}
            >
              <Beam
                at={[0, -len / 2, 0]}
                size={[0.052, len, 0.052]}
                c={light}
                glow
              />
              <mesh position-y={-len}>
                <sphereGeometry args={[0.56, 40, 28]} />
                <meshStandardMaterial
                  color={colors[i]}
                  metalness={0.5}
                  roughness={0.21}
                />
              </mesh>
              <mesh position-y={-len} rotation-x={Math.PI / 2}>
                <torusGeometry args={[0.56, 0.017, 8, 48]} />
                <meshBasicMaterial color={light} />
              </mesh>
            </group>
          </group>
        );
      })}
    </>
  );
}
export function Rig(p: Shared & { s: Motion | Swing }) {
  return (
    <>
      <Pad plan={p.plan} />
      {p.s.room === "motion" ? (
        <Track {...p} s={p.s} />
      ) : (
        <Pendulums {...p} s={p.s} />
      )}
    </>
  );
}
type Props = {
  s: Motion | Swing;
  refMode: boolean;
  clock: { current: number };
  angle: number;
  zoom: number;
  seed: number;
};
function Assembly({
  s,
  clock,
  angle,
  zoom,
  seed,
  refMode,
  labels,
}: Props & { labels: { current: HTMLDivElement[] } }) {
  const objects = useRef<T.Group[]>([]);
  const plan = useMemo(
    () => layout(s, seed, window.innerWidth < 500 ? 18 : 20),
    [s, seed],
  );
  const v = useMemo(() => new T.Vector3(), []);
  useFrame(({ size, camera }) => {
    const [width, height, target, elevation] = plan.camera;
    camera.zoom = Math.min(size.width / width, size.height / height) * zoom;
    camera.position.set(
      32 * Math.sin(angle),
      elevation + target,
      32 * Math.cos(angle),
    );
    camera.lookAt(0, target, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    objects.current.forEach((o, i) => {
      const tag = labels.current[i];
      if (!o || !tag) return;
      if (s.room === "pendulum") v.set(plan.mounts[i], 7.78, 0);
      else v.set(o.position.x, i === 1 ? -0.45 : 2.72, plan.mounts[i]);
      v.project(camera);
      tag.style.left = (v.x + 1) * 50 + "%";
      tag.style.top = (1 - v.y) * 50 + "%";
      tag.style.visibility = "visible";
    });
  });
  return (
    <>
      <Lighting />
      <Rig s={s} plan={plan} clock={clock} objects={objects} real={refMode} />
    </>
  );
}
export default function Apparatus(p: Props) {
  const labels = useRef<HTMLDivElement[]>([]);
  return (
    <div className="space">
      <Canvas
        orthographic
        dpr={[1, 1.5]}
        gl={{ alpha: true, antialias: true }}
        fallback={<p>Enable WebGL 2 for the 3D view.</p>}
      >
        <Assembly {...p} labels={labels} />
      </Canvas>
      {colors.map((c, i) => (
        <div
          key={c}
          className="tag"
          ref={(e) => {
            labels.current[i] = e!;
          }}
        >
          <strong style={{ color: c }}>{i ? "B" : "A"}</strong> {p.s.mass[i]} kg
        </div>
      ))}
    </div>
  );
}
