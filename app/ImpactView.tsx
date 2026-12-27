"use client";
import {
  Canvas,
  extend,
  useFrame,
  type ThreeElement,
} from "@react-three/fiber";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { useRef } from "react";
import * as THREE from "three";
import { Lighting, colors } from "./Kit";
import {
  bodies,
  contact,
  impactSeconds,
  sampleContact,
  type Impact,
} from "./impact";

extend({ RoundedBoxGeometry });
declare module "@react-three/fiber" {
  interface ThreeElements {
    roundedBoxGeometry: ThreeElement<typeof RoundedBoxGeometry>;
  }
}
type Vec = [number, number, number];
const ink = "#102039",
  steel = "#7993ae",
  silver = "#d3e5f6";
function Part({
  pos,
  size,
  c = steel,
  r = 0.045,
  glow = false,
  rot = 0,
  metal = 0.48,
}: {
  pos: Vec;
  size: Vec;
  c?: string;
  r?: number;
  glow?: boolean;
  rot?: number;
  metal?: number;
}) {
  return (
    <mesh position={pos} rotation-z={rot}>
      {r ? (
        <roundedBoxGeometry args={[...size, 2, r]} />
      ) : (
        <boxGeometry args={size} />
      )}
      {glow ? (
        <meshBasicMaterial color={c} />
      ) : (
        <meshStandardMaterial color={c} metalness={metal} roughness={0.37} />
      )}
    </mesh>
  );
}
function Bolt({
  pos,
  r = 0.13,
  h = 0.08,
  color = steel,
  axis = "x",
}: {
  pos: Vec;
  r?: number;
  h?: number;
  color?: string;
  axis?: "x" | "z";
}) {
  return (
    <mesh
      position={pos}
      rotation={axis === "x" ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0]}
    >
      <cylinderGeometry args={[r, r, h, 32]} />
      <meshStandardMaterial color={color} metalness={0.68} roughness={0.29} />
    </mesh>
  );
}
function Cushion({
  pos,
  scale,
  c,
  rot = 0,
}: {
  pos: Vec;
  scale: Vec;
  c: string;
  rot?: number;
}) {
  return (
    <mesh position={pos} scale={scale} rotation-z={rot}>
      <sphereGeometry args={[1, 40, 24]} />
      <meshStandardMaterial color={c} roughness={0.42} metalness={0.09} />
    </mesh>
  );
}
// All moving kits have a local contact plane at x=0.
function Hand() {
  return (
    <>
      <Bolt pos={[-3.26, 0, 0]} r={0.29} h={2.12} color={silver} />
      <Bolt pos={[-3.9, 0, 0]} r={0.45} h={0.95} color={ink} />
      {[-4.2, -4, -3.8, -3.6, -3.4].map((x) => (
        <Bolt key={x} pos={[x, 0, 0]} r={0.468} h={0.045} color={steel} />
      ))}
      <Part
        pos={[-2.19, 0, 0]}
        size={[1.02, 1.15, 1.37]}
        c="#103460"
        r={0.24}
      />
      {[-2.57, -1.81].map((x) => (
        <Part
          key={x}
          pos={[x, 0, 0]}
          size={[0.09, 1.18, 1.4]}
          c={silver}
          r={0.04}
        />
      ))}
      <Part pos={[-2.19, 0.04, 0.69]} size={[0.53, 0.44, 0.06]} c={ink} />
      {[-0.12, 0, 0.12].map((x) => (
        <Part
          key={x}
          pos={[-2.19 + x, 0.04, 0.731]}
          size={[0.065, 0.24, 0.02]}
          r={0}
          rot={-0.36}
          c={colors[0]}
          glow
        />
      ))}
      <Cushion
        pos={[-1.09, 0.16, 0]}
        scale={[1.03, 0.69, 0.8]}
        c="#03799e"
        rot={0.16}
      />
      <Cushion pos={[-0.79, 0.12, 0]} scale={[0.79, 0.86, 0.88]} c="#07a6d0" />
      <Part
        pos={[-0.47, -0.29, 0]}
        size={[0.83, 0.83, 1.52]}
        r={0.36}
        c="#048ab7"
        metal={0.06}
      />
      <Cushion
        pos={[-1.03, -0.32, 0.62]}
        scale={[0.67, 0.36, 0.375]}
        c="#08608a"
        rot={-0.4}
      />
      <Cushion
        pos={[-1.035, -0.265, 0.69]}
        scale={[0.63, 0.35, 0.34]}
        c="#09b8d9"
        rot={-0.4}
      />
      <Cushion
        pos={[-1.34, 0.55, 0.52]}
        scale={[0.37, 0.055, 0.09]}
        c="#91ebf6"
        rot={0.41}
      />
    </>
  );
}
function Wall({
  material,
  seed,
}: {
  material: Impact["material"];
  seed: number;
}) {
  const brick = material === "brick",
    c = {
      foam: "#f1ab5d",
      rubber: "#8e5238",
      brick: "#be5433",
      steel: "#91a5bf",
    }[material];
  return (
    <>
      <Part pos={[0.76, 0, 0]} size={[0.45, 4.12, 4.24]} c={ink} r={0.09} />
      {brick
        ? Array.from({ length: 7 }, (_, i) => {
            const n = i % 2 ? 3 : 4;
            return Array.from({ length: n }, (_, j) => {
              const w = 4 / n;
              const color = ["#c86a42", "#aa482c", "#db7750", "#b25233"][
                (seed + 13 * i + 7 * j) % 4
              ];
              return (
                <Part
                  key={i + "-" + j}
                  pos={[0.32, (i - 3) * 0.55, (j - (n - 1) / 2) * w]}
                  size={[0.64, 0.525, w - 0.035]}
                  c={color}
                  metal={0.03}
                  r={0.038}
                />
              );
            });
          })
        : Array.from({ length: 5 }, (_, i) => (
            <Part
              key={i}
              pos={[0.31, 0, (i - 2) * 0.79]}
              size={[0.62, 3.83, 0.77]}
              c={c}
              r={material === "foam" ? 0.15 : 0.03}
              metal={material === "steel" ? 0.78 : 0.06}
            />
          ))}
      {[-1, 1].map((side) => (
        <group key={side}>
          <Part pos={[0.5, side * 1.998, 0]} size={[1, 0.14, 4.22]} c={steel} />
          <Part
            pos={[0.54, 0, side * 2.055]}
            size={[0.95, 4.04, 0.12]}
            c="#334760"
          />
          <Part
            pos={[0.5, 0, side * 2.128]}
            size={[0.63, 3.47, 0.04]}
            c={ink}
          />
          <Part
            pos={[0.5, 0, side * 2.16]}
            size={[0.09, 2.87, 0.03]}
            c={colors[1]}
            glow
          />
          {[-1.86, 1.86].map((y) => (
            <Bolt
              key={y}
              pos={[0.51, y, side * 2.12]}
              axis="z"
              r={0.08}
              color={silver}
            />
          ))}
        </group>
      ))}
      {[0.26, 0.5, 0.96].map((r) => (
        <mesh key={r} position-x={-0.014} rotation-y={Math.PI / 2}>
          <torusGeometry args={[r, 0.019, 6, 64]} />
          <meshBasicMaterial color="#ffd99c" />
        </mesh>
      ))}
    </>
  );
}
function Mobile({
  kind,
  i,
  s,
  seed,
}: {
  kind: keyof typeof bodies;
  i: number;
  s: Impact;
  seed: number;
}) {
  const c = colors[i];
  if (kind === "glove") return <Hand />;
  if (kind === "wall") return <Wall material={s.material} seed={seed} />;
  if (kind === "hammer")
    return (
      <>
        <Part
          pos={[-0.62, -0.78, 0]}
          size={[0.3, 2.25, 0.3]}
          c="#956949"
          r={0.12}
        />
        <Part pos={[-0.62, -1.52, 0]} size={[0.34, 0.83, 0.34]} c={c} />
        <Part pos={[-0.63, 0, 0]} size={[1, 0.86, 0.73]} c={steel} r={0.11} />
        <Bolt pos={[-0.11, 0, 0]} r={0.45} h={0.22} color={silver} />
        <Bolt pos={[-1.12, 0, 0]} r={0.43} h={0.18} color={ink} />
        <Part pos={[-0.6, 0, 0.372]} size={[0.24, 0.6, 0.04]} c={c} />
      </>
    );
  if (kind === "ball")
    return (
      <group position-x={-0.86}>
        <Cushion pos={[0, 0, 0]} scale={[0.86, 0.86, 0.86]} c={c} />
        {[0, 1, 2].map((i) => (
          <mesh key={i} rotation={[(i * Math.PI) / 3, 0.42, 0]}>
            <torusGeometry args={[0.857, 0.016, 6, 64]} />
            <meshStandardMaterial color={ink} />
          </mesh>
        ))}
      </group>
    );
  if (kind === "block")
    return (
      <>
        <Part pos={[-0.83, 0, 0]} size={[1.66, 1.97, 1.78]} c={c} r={0.09} />
        <Part pos={[-0.83, 0, 0.9]} size={[1.32, 1.62, 0.045]} c={ink} />
        <Part
          pos={[-0.83, 0, 0.94]}
          size={[0.12, 1.28, 0.05]}
          c={c}
          rot={0.47}
          glow
        />
      </>
    );
  return (
    <>
      <Part pos={[-1.42, 0.02, 0]} size={[2.64, 0.74, 1.48]} c={c} r={0.14} />
      <Part pos={[-1.42, -0.26, 0]} size={[2.84, 0.22, 1.55]} c={ink} />
      {kind === "truck" ? (
        <>
          <Part pos={[-1.96, 0.82, 0]} size={[1.62, 1.42, 1.48]} c={silver} />
          <Part
            pos={[-0.61, 0.62, 0]}
            size={[0.93, 1.24, 1.43]}
            c={c}
            r={0.13}
          />
          <Part pos={[-0.56, 0.84, 0]} size={[0.87, 0.47, 1.45]} c={ink} />
        </>
      ) : kind === "car" ? (
        <>
          <Part
            pos={[-1.45, 0.5, 0]}
            size={[1.67, 0.91, 1.33]}
            c={ink}
            r={0.35}
          />
          <Part pos={[-1.45, 0.918, 0]} size={[1.15, 0.12, 1.14]} c={c} />
        </>
      ) : (
        <Part pos={[-1.4, 0.42, 0]} size={[2.3, 0.15, 1.23]} c={steel} />
      )}
      {[-0.57, 0.57].map((z) => (
        <Part
          key={z}
          pos={[-0.105, 0.15, z]}
          size={[0.15, 0.16, 0.23]}
          c="#fff4c4"
          glow
        />
      ))}
      {[-2.24, -0.63].map((x) =>
        [-0.73, 0.73].map((z) => (
          <group key={x + "-" + z} position={[x, -0.3, z]}>
            <Bolt axis="z" color="#111729" r={0.38} h={0.266} pos={[0, 0, 0]} />
            <Bolt axis="z" color={silver} r={0.215} h={0.285} pos={[0, 0, 0]} />
            <Bolt axis="z" color={ink} r={0.12} h={0.3} pos={[0, 0, 0]} />
          </group>
        )),
      )}
    </>
  );
}
function Mount({ kind, i }: { kind: keyof typeof bodies; i: number }) {
  if (kind === "wall") return null;
  const x =
    kind === "glove"
      ? -3.52
      : kind === "ball" || kind === "block"
        ? -0.84
        : kind === "hammer"
          ? -0.6
          : -1.4;
  const top =
    kind === "hammer"
      ? -1.79
      : kind === "ball"
        ? -0.78
        : kind === "block"
          ? -0.92
          : kind === "glove"
            ? -0.28
            : -0.68;
  const width = ["car", "cart", "truck"].includes(kind) ? 2.74 : 1.08;
  return (
    <group position-x={x}>
      <Part pos={[0, -1.915, 0]} size={[1.08, 0.22, 1.5]} c={ink} />
      <Part
        pos={[0, -1.91, 0.753]}
        size={[0.74, 0.047, 0.02]}
        c={colors[i]}
        glow
      />
      {top > -1.78 && (
        <>
          <Part
            pos={[0, (top - 1.82) / 2, 0]}
            size={[0.34, top + 1.82, 0.48]}
            c={steel}
          />
          <Part pos={[0, top - 0.065, 0]} size={[width, 0.13, 1.76]} c={ink} />
          <Part
            pos={[0, top - 0.06, 0.886]}
            size={[width * 0.8, 0.025, 0.015]}
            c={colors[i]}
            glow
          />
        </>
      )}
    </group>
  );
}
function Platform() {
  return (
    <group position-y={-2.18}>
      <Part
        pos={[0, -0.16, 0]}
        size={[11.65, 0.52, 5.45]}
        c="#243852"
        r={0.16}
      />
      <Part
        pos={[0, 0.09, 0]}
        size={[11.48, 0.12, 5.34]}
        c="#223349"
        metal={0.13}
      />
      {[-1, 1].map((i) => (
        <group key={i}>
          <Part
            pos={[0, 0.17, i * 2.45]}
            size={[11.2, 0.035, 0.054]}
            c={steel}
            r={0}
          />
          <Part
            pos={[i * 2.83, -0.1, 2.73]}
            size={[5.37, 0.04, 0.04]}
            c={colors[(i + 1) / 2]}
            glow
            r={0}
          />
          <Part pos={[i * 5.43, -0.25, 0]} size={[0.73, 0.67, 5.55]} c={ink} />
        </group>
      ))}
      {Array.from({ length: 41 }, (_, i) => (
        <Part
          key={i}
          pos={[(i - 20) * 0.25, 0.169, 2.15]}
          size={[0.022, 0.021, i % 4 ? 0.17 : 0.39]}
          c={silver}
          r={0}
        />
      ))}
      {[-1, 0, 1].map((z) => (
        <Part
          key={z}
          pos={[0, 0.153, z]}
          size={[10, 0.01, 0.021]}
          c="#142540"
          r={0}
        />
      ))}
    </group>
  );
}
function Arrow({ i }: { i: number }) {
  const dir = i ? 1 : -1;
  return (
    <group rotation-z={((dir * Math.PI) / 2) * -1}>
      <mesh position-y={0.83}>
        <cylinderGeometry args={[0.043, 0.043, 1.66, 10]} />
        <meshBasicMaterial color={colors[i]} />
      </mesh>
      <mesh position-y={1.77}>
        <coneGeometry args={[0.16, 0.4, 14]} />
        <meshBasicMaterial color={colors[i]} />
      </mesh>
    </group>
  );
}
type Props = {
  s: Impact;
  seed: number;
  angle: number;
  zoom: number;
  clock: { current: number };
  refMode: boolean;
};
function Rig({ s, seed, angle, zoom, clock, refMode }: Props) {
  const a = useRef<THREE.Group>(null),
    b = useRef<THREE.Group>(null),
    arrows = useRef<THREE.Group[]>([]),
    halo = useRef<THREE.Mesh>(null);
  const fixed = s.b === "wall";
  const peak = Math.max(...contact(s).peak, ...contact(s, true).peak);
  const scale = Math.min(
    8,
    (fixed ? 3 : 2.45) /
      (s.speed * contact(s, true).duration + (fixed ? 0.3 : 0.5)),
  );
  useFrame(({ camera, size }) => {
    camera.zoom = Math.min(size.width / 14.3, size.height / 10.7) * zoom;
    camera.position.set(
      Math.sin(angle - 0.48) * 17,
      4.1,
      Math.cos(angle - 0.48) * 17,
    );
    camera.lookAt(0, -0.18, 0);
    camera.updateProjectionMatrix();
    const t = impactSeconds(s, clock.current),
      m = sampleContact(s, t, refMode);
    const plane = fixed ? 1.62 : -0.05;
    const bx = plane + m.x[1] * scale;
    // Keep both visible surfaces touching as the contact spring compresses.
    b.current!.position.x = bx;
    a.current!.position.x = plane + (m.x[0] - m.compression) * scale;
    a.current!.scale.x = 1 - 0.16 * m.pulse;
    halo.current!.visible = m.pulse > 0.001;
    halo.current!.position.x = bx - 0.025;
    halo.current!.scale.setScalar(0.7 + 0.64 * m.pulse);
    arrows.current.forEach((node, i) => {
      node.visible = m.pulse > 0.001;
      node.position.set(bx + (i ? 0.07 : -0.07), 1.95, 2.35);
      node.scale.x = (Math.abs(m.force[i]) / peak) * 1.14;
    });
  });
  return (
    <>
      <Lighting />
      <pointLight position={[-2, 3, 4]} intensity={14} color="#a1e8ff" />
      <pointLight position={[3, 3, -1]} intensity={17} color="#ffbb78" />
      <Platform />
      <group ref={a}>
        <Mobile kind={s.a} i={0} s={s} seed={seed} />
        <Mount kind={s.a} i={0} />
      </group>
      <group ref={b} rotation-y={fixed ? 0 : Math.PI}>
        <Mobile kind={s.b} i={1} s={s} seed={seed} />
        <Mount kind={s.b} i={1} />
      </group>
      <mesh ref={halo} rotation-y={Math.PI / 2}>
        <torusGeometry args={[0.92, 0.031, 8, 64]} />
        <meshBasicMaterial color="#fff1ac" />
      </mesh>
      {[0, 1].map((i) => (
        <group
          key={i}
          ref={(el) => {
            arrows.current[i] = el!;
          }}
        >
          <Arrow i={i} />
        </group>
      ))}
    </>
  );
}
export default function ImpactView(props: Props & { time: number }) {
  const { s, time, refMode } = props,
    t = impactSeconds(s, time),
    m = sampleContact(s, t, refMode);
  const max = Math.max(...contact(s).peak, ...contact(s, true).peak);
  return (
    <>
      <div className="space">
        <Canvas
          orthographic
          gl={{ alpha: true, antialias: true }}
          dpr={[1, 1.5]}
          fallback={<p>Enable WebGL 2 to view this simulation.</p>}
        >
          <Rig {...props} />
        </Canvas>
      </div>
      <div className="force-meters">
        {m.force.map((force, i) => (
          <div
            className="instrument"
            key={i}
            style={{ "--sensor": colors[i] } as React.CSSProperties}
          >
            <span>{i ? "B · " + bodies[s.b] : "A · " + bodies[s.a]}</span>
            <strong>
              {Math.abs(force).toFixed(1)} <small>N</small>
            </strong>
            <div>
              <i style={{ width: (Math.abs(force) / max) * 100 + "%" }} />
            </div>
          </div>
        ))}
      </div>
      <div className="phase">
        {m.stage} · {t < 0 ? s.speed + " m/s" : (t * 1000).toFixed(1) + " ms"}
      </div>
    </>
  );
}
