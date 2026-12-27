"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef, useState, useMemo } from "react";
import { ArrowUpRight, Move, Focus, Plus, Minus } from "lucide-react";
import * as T from "three";
import { Rig, Pad, Ring, Beam } from "./Apparatus";
import { Lighting, colors } from "./Kit";
import { catalog, defaults, type Room } from "./labs";
import { stations, layout, colorsByLab } from "./layouts";

type Point = ReturnType<typeof stations>[number];
type Travel = { x: number; z: number; zoom: number };
const home = () => ({ x: 0, z: 0, zoom: 1 });
type Props = { seed: number; visit: (r: Room) => void };
function Station({ node, seed, visit }: { node: Point } & Props) {
  const plan = useMemo(
    () => layout(defaults[node.room], seed),
    [seed, node.room],
  );
  const objects = useRef<T.Group[]>([]),
    clock = useRef(0),
    balls = useRef<T.Group[]>([]);
  const active = useRef<T.Group>(null);
  const [hover, set] = useState(false);
  const reduce = useMemo(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );
  useFrame((_, delta) => {
    if (!reduce) clock.current += Math.min(0.05, delta) * 0.54;
    if (active.current)
      active.current.position.y = reduce
        ? 0
        : Math.sin(clock.current * 2 + node.x) * 0.11 + (hover ? 0.36 : 0);
    balls.current.forEach((o, i) => {
      o.position.y = (i ? 6.2 : 4.8) + Math.sin(clock.current * 3 + i) * 0.46;
    });
  });
  const s = defaults[node.room];
  // Custom collision projects open directly from the notebook.
  const color = colorsByLab[node.room];
  return (
    <group
      position={[node.x, 0, node.z]}
      scale={node.r / (plan.width * 0.45)}
      ref={active}
      onClick={(e) => {
        if (e.delta < 6) visit(node.room);
      }}
      onPointerOver={() => set(true)}
      onPointerOut={() => set(false)}
    >
      {s.room === "orbit" ? (
        <>
          <Pad plan={plan} />
          <group position-y={4} rotation-z={-0.26}>
            <mesh>
              <sphereGeometry args={[3.15, 56, 40]} />
              <meshStandardMaterial
                color="#2679af"
                metalness={0.22}
                roughness={0.51}
              />
            </mesh>
            <Ring r={5.3} y={0} c="#74ffe0" w={0.09} />
            <Ring r={6.4} y={0} c="#9acfff" w={0.04} />
            <mesh position={[5.3, 0, 0]}>
              <sphereGeometry args={[0.55, 20, 16]} />
              <meshBasicMaterial color="#ffb177" />
            </mesh>
          </group>
        </>
      ) : s.room === "gravity" ? (
        <>
          <Pad plan={plan} />
          {colors.map((c, i) => (
            <group key={c} position-x={i ? 2.6 : -2.6}>
              <Ring y={0.1} r={1.75} c={c} w={0.085} />
              <Ring y={0.1} r={1.35} c={c} />
              {Array.from({ length: 9 }, (_, j) => (
                <Beam
                  key={j}
                  at={[0, 0.28 + j * 0.39, 0]}
                  size={[0.065, 0.22, 0.065]}
                  c={c}
                  glow
                />
              ))}
              <group
                ref={(e) => {
                  balls.current[i] = e!;
                }}
              >
                <mesh>
                  <sphereGeometry args={[1.48, 48, 32]} />
                  <meshStandardMaterial
                    color={c}
                    metalness={0.44}
                    roughness={0.2}
                  />
                </mesh>
                <Ring r={1.48} y={0} c="#f1ffff" />
              </group>
            </group>
          ))}
        </>
      ) : s.room === "impact" ? null : (
        <Rig
          plan={plan}
          clock={clock}
          s={s.room === "pendulum" ? { ...s, length: [2.8, 2.8] } : s}
          objects={objects}
          preview
        />
      )}
      <Ring r={plan.width * 0.416} y={-1.23} c={color} w={0.075} />
      <mesh position-y={-1.9}>
        <cylinderGeometry
          args={[plan.width * 0.37, plan.width * 0.22, 1.4, 48]}
        />
        <meshStandardMaterial color="#394b65" metalness={0.55} />
      </mesh>
      <Ring r={plan.width * 0.225} y={-2.6} c={color} w={0.08} />
      <pointLight
        color={color}
        intensity={hover ? 85 : 42}
        position={[0, 3, 3]}
      />
    </group>
  );
}
function MapScene({
  seed,
  visit,
  travel,
  tags,
}: { travel: Travel; tags: { current: HTMLButtonElement[] } } & Props) {
  const vertical = useThree((s) => s.size.width < 760);
  const nodes = useMemo(() => stations(seed, vertical), [vertical, seed]);
  const v = useMemo(() => new T.Vector3(), []);
  useFrame(({ camera, size }) => {
    camera.zoom =
      (vertical
        ? Math.min(size.width / 17, size.height / 32)
        : Math.min(size.width / 57, size.height / 26)) * travel.zoom;
    camera.position.set(travel.x, 20, travel.z + 39);
    camera.lookAt(travel.x, 0, travel.z);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    nodes.forEach((p, i) => {
      const tag = tags.current[i];
      if (!tag) return;
      v.set(
        p.x + (vertical ? 5.1 : 0),
        vertical ? 0 : -2.5,
        p.z + (vertical ? 0 : 5),
      ).project(camera);
      tag.style.left = (v.x + 1) * 50 + "%";
      tag.style.top = (1 - v.y) * 50 + "%";
      tag.style.visibility = "visible";
    });
  });
  return (
    <>
      <Lighting />
      {nodes.map((p) => (
        <Station key={p.room} node={p} seed={seed} visit={visit} />
      ))}
      {nodes.slice(1).map((n, i) => {
        const start = nodes[i],
          dx = n.x - start.x,
          dz = n.z - start.z;
        const len = Math.hypot(dx, dz);
        return (
          <group
            key={i}
            position={[(n.x + start.x) / 2, -0.7, (n.z + start.z) / 2]}
            rotation-y={-Math.atan2(dz, dx)}
          >
            <Beam at={[0, 0, 0]} size={[len, 0.34, 1.25]} c="#4b6682" />
            {[-0.52, 0.52].map((k) => (
              <Beam
                key={k}
                at={[0, 0.2, k]}
                size={[len, 0.05, 0.05]}
                glow
                c="#93ecff"
              />
            ))}
            {Array.from({ length: 22 }, (_, j) => (
              <Beam
                key={j}
                at={[((j - 11) * len) / 24, 0.2, 0]}
                size={[0.065, 0.1, 0.92]}
              />
            ))}
          </group>
        );
      })}
    </>
  );
}
export default function Observatory(p: Props) {
  const travel = useRef(home()).current,
    tags = useRef<HTMLButtonElement[]>([]);
  const pan = (x: number, z: number) => {
    travel.x = T.MathUtils.clamp(travel.x + x, -14, 14);
    travel.z = T.MathUtils.clamp(travel.z + z, -19, 19);
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (document.querySelector("dialog")) return;
      if (["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"].includes(e.key)) {
        e.preventDefault();
        pan(
          e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0,
          e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0,
        );
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  return (
    <section className="observatory">
      <div className="hub-title">
        <div className="eyebrow">
          <span /> STATION {String(p.seed).padStart(3, "0")}
        </div>
        <h1>Orbital observatory</h1>
        <p>Choose a lab to test your theory.</p>
      </div>
      <div
        className="star-map"
        onPointerDown={(e) => {
          if (e.target instanceof HTMLCanvasElement)
            (e.target as HTMLCanvasElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (e.buttons === 1 && e.target instanceof HTMLCanvasElement)
            pan(
              (-e.movementX * 0.038) / travel.zoom,
              (-e.movementY * 0.08) / travel.zoom,
            );
        }}
      >
        <Canvas
          orthographic
          dpr={[1, 1.45]}
          gl={{ alpha: true, antialias: true }}
          fallback={<p>Choose a lab from the navigation bar.</p>}
        >
          <MapScene {...p} tags={tags} travel={travel} />
        </Canvas>
        {stations(p.seed).map(({ room }, i) => (
          <button
            className="station"
            key={room}
            ref={(el) => {
              tags.current[i] = el!;
            }}
            onClick={() => p.visit(room)}
            style={{ "--accent": colorsByLab[room] } as React.CSSProperties}
          >
            <i /> {catalog[room].title} lab
            <ArrowUpRight size={16} />
          </button>
        ))}
      </div>
      <div className="navigator">
        <Move size={15} /> Drag to explore{" "}
        <button
          title="Zoom out"
          onClick={() => (travel.zoom = Math.max(0.7, travel.zoom - 0.2))}
        >
          <Minus />
        </button>
        <button
          title="Center stations"
          onClick={() => Object.assign(travel, home())}
        >
          <Focus />
        </button>
        <button
          title="Zoom in"
          onClick={() => (travel.zoom = Math.min(2.4, travel.zoom + 0.2))}
        >
          <Plus />
        </button>
      </div>
    </section>
  );
}
