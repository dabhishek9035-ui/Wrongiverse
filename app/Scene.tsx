"use client";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { Suspense, useMemo, useRef, useEffect, useState } from "react";
import * as T from "three";
import { Deck, Lighting, colors } from "./Kit";
import { Setup, trajectory } from "./physics";
import { layout } from "./layouts";
type Props = {
  s: Setup;
  refMode: boolean;
  clock: { current: number };
  angle: number;
  zoom: number;
  seed: number;
};
function World({
  s,
  clock,
  angle,
  zoom,
  seed,
  refMode,
  labels,
}: Props & { labels: { current: (HTMLDivElement | null)[] } }) {
  const plan = useMemo(
    () => layout({ ...s, room: "gravity" }, seed),
    [s, seed],
  );
  const { camera, size } = useThree();
  const spheres = useRef<(T.Group | null)[]>([]);
  const metrics = useMemo(
    () => [0, 1].map((i) => trajectory(s, i, refMode)),
    [s, refMode],
  );
  const v = useMemo(() => new T.Vector3(), []);
  useFrame(() => {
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
    metrics.forEach((metric, i) => {
      const o = spheres.current[i],
        el = labels.current[i];
      if (!o || !el) return;
      const r = 0.94 * Math.sqrt(s.radius[i] / 0.1);
      const fraction = metric.remaining(clock.current) / s.height;
      o.position.y =
        0.06 + r + fraction * Math.min(s.height * 0.29, 7.35 - r * 1.2);
      const line = o.parent?.getObjectByName("guide");
      if (line)
        line.scale.y =
          fraction * Math.min(1, (7.35 - r * 1.2) / (s.height * 0.29));
      v.copy(o.position);
      v.y += r + 0.34;
      v.project(camera);
      el.style.left = (v.x + 1) * 50 + "%";
      el.style.top = (1 - v.y) * 50 + "%";
      el.style.visibility = "visible";
    });
  });
  return (
    <>
      <Lighting />
      <Suspense
        fallback={
          <mesh>
            <cylinderGeometry args={[7.7, 7, 0.7, 96]} />
            <meshStandardMaterial color="#253950" />
          </mesh>
        }
      >
        <Deck />
      </Suspense>
      {colors.map((c, i) => {
        const x = plan.mounts[i];
        return (
          <group key={c}>
            <group position={[x, 0.054, 0]}>
              {[1.56, 1.24, 0.9].map((r, j) => (
                <mesh key={r} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[r, j === 0 ? 0.045 : 0.014, 8, 96]} />
                  <meshBasicMaterial color={c} />
                </mesh>
              ))}
              <pointLight
                position={[0, 1, 0]}
                color={c}
                intensity={6}
                distance={4}
              />
              <group name="guide">
                {Array.from({ length: Math.floor(s.height * 1.2) }, (_, j) => (
                  <mesh key={j} position={[0, j * 0.24 + 0.16, 0]}>
                    <cylinderGeometry args={[0.018, 0.018, 0.115, 6]} />
                    <meshBasicMaterial color={c} transparent opacity={0.85} />
                  </mesh>
                ))}
              </group>
            </group>
            <group
              position={[x, 7, 0]}
              scale={0.94 * Math.sqrt(s.radius[i] / 0.1)}
              ref={(obj) => {
                spheres.current[i] = obj;
              }}
            >
              <mesh>
                <sphereGeometry args={[1, 64, 48]} />
                <meshStandardMaterial
                  color={i ? "#ff720c" : "#11baff"}
                  roughness={0.22}
                  metalness={0.55}
                />
              </mesh>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[1, 0.013, 10, 96]} />
                <meshBasicMaterial color={i ? "#ffdd98" : "#b2faff"} />
              </mesh>
              <pointLight
                color={c}
                intensity={4}
                distance={4}
                position={[0, -1.3, 0]}
              />
            </group>
          </group>
        );
      })}
    </>
  );
}
export default function Scene(p: Props) {
  const labels = useRef<(HTMLDivElement | null)[]>([]);
  const [webgl] = useState(
    () =>
      typeof document !== "undefined" &&
      !!document.createElement("canvas").getContext("webgl2"),
  );
  return (
    <div className="space">
      {webgl ? (
        <Canvas
          orthographic
          dpr={[1, 1.6]}
          gl={{ alpha: true, antialias: true }}
        >
          <World {...p} labels={labels} />
        </Canvas>
      ) : (
        <div className="fallback">
          WebGL 2 is unavailable. Run the experiment for measured times.
        </div>
      )}
      {colors.map((c, i) => (
        <div
          key={c}
          className="tag"
          ref={(el) => {
            labels.current[i] = el;
          }}
        >
          <strong style={{ color: c }}>{i ? "B" : "A"}</strong> {p.s.mass[i]} kg
        </div>
      ))}
    </div>
  );
}
