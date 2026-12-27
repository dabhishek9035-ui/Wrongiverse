"use client";
import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as T from "three";
import { minutesPerSecond, orbitAt, type Orbital } from "./orbits";
import { colors } from "./Kit";

const vertex = `
varying vec3 local;
varying vec3 normalV;
void main(){
 local=position;
 normalV=normalize(normalMatrix*normal);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const surface = `
varying vec3 local;
varying vec3 normalV;
uniform float seed;
float hash(vec3 v){
 v=fract(v*vec3(.1031,.11369,.13787));
 v+=dot(v,v.yzx+19.19);
 return fract((v.x+v.y)*v.z);
}
float noise(vec3 p){
 vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(
 mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float fbm(vec3 p){
 float v=0.,a=.51;
 for(int i=0;i<7;i++){v+=noise(p)*a;p=p*2.09+vec3(2.5,.7,4.);a*=.495;}
 return v;
}
void main(){
 vec3 p=normalize(local),n=normalize(normalV);
 float land=fbm(p*3.7+seed);
 float clouds=fbm(p*7.5+vec3(fbm(p*4.),p.y*4.,0.));
 vec3 ocean=mix(vec3(.012,.045,.16),vec3(.015,.35,.51),pow(land,2.));
 vec3 ground=mix(vec3(.2,.49,.38),vec3(.66,.62,.45),smoothstep(.5,.76,land));
 vec3 col=mix(ocean,ground,smoothstep(.518,.539,land));
 col=mix(col,vec3(.89,.96,1.),max(smoothstep(.54,.67,clouds),smoothstep(.8,.96,abs(p.y)+land*.12)));
 float d=dot(n,normalize(vec3(-.75,.65,.26)));
 float rim=pow(1.-max(n.z,0.),3.);
 vec3 lit=col*(.066+max(0.,d)*1.35)+vec3(.07,.5,1.)*rim*(.43+max(0.,d));
 gl_FragColor=vec4(lit,1.);
}`;

type Props = {
  s: Orbital;
  angle: number;
  zoom: number;
  seed: number;
  clock: { current: number };
  refMode: boolean;
};
function Satellite({ i }: { i: number }) {
  return (
    <group rotation-z={0.25}>
      <mesh>
        <boxGeometry args={[0.34, 0.38, 0.42]} />
        <meshStandardMaterial color="#e5dcbe" metalness={0.5} />
      </mesh>
      {[-1, 1].map((sign) => (
        <group key={sign} position-x={sign * 0.48}>
          <mesh>
            <boxGeometry args={[0.62, 0.06, 0.47]} />
            <meshStandardMaterial color="#315388" />
          </mesh>
          {[-0.27, -0.09, 0.09, 0.27].map((k) => (
            <mesh key={k} position={[k, 0.031, 0]}>
              <boxGeometry args={[0.016, 0.014, 0.46]} />
              <meshBasicMaterial color="#b3d3ff" />
            </mesh>
          ))}
        </group>
      ))}
      <mesh position-y={0.25}>
        <sphereGeometry args={[0.13, 20, 12]} />
        <meshBasicMaterial color={colors[i]} />
      </mesh>
    </group>
  );
}
function System({
  s,
  angle,
  zoom,
  seed,
  clock,
  refMode,
  labels,
}: Props & { labels: { current: HTMLDivElement[] } }) {
  const objects = useRef<T.Group[]>([]),
    planet = useRef<T.Mesh>(null);
  const uniforms = useMemo(
    () => ({ seed: { value: (seed % 101) * 0.23 } }),
    [seed],
  );
  const scale = 7.4 / (Math.max(...s.axis) * (1 + s.eccentricity));
  const paths = useMemo(
    () =>
      s.axis.map((a, i) => {
        const points = Array.from({ length: 192 }, (_, k) => {
          const E = (k * Math.PI) / 96;
          return new T.Vector3(
            (i ? -1 : 1) * a * scale * (Math.cos(E) - s.eccentricity),
            0,
            (i ? -1 : 1) *
              a *
              scale *
              Math.sqrt(1 - s.eccentricity ** 2) *
              Math.sin(E),
          );
        });
        return new T.CatmullRomCurve3(points, true);
      }),
    [s, scale],
  );
  const v = useMemo(() => new T.Vector3(), []);
  useFrame(({ camera, size }) => {
    camera.zoom = Math.min(size.width / 18, size.height / 18) * zoom;
    camera.position.set(
      22 * Math.sin(angle + 0.23),
      25,
      22 * Math.cos(angle + 0.23),
    );
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const time = clock.current * minutesPerSecond(s);
    planet.current!.rotation.y = (time * 2 * Math.PI) / 1440;
    objects.current.forEach((o, i) => {
      const pos = orbitAt(s, i, time, refMode),
        k = i ? -scale : scale;
      o.position.set(k * pos.x, 0, k * pos.y);
      o.rotation.y = Math.atan2(-pos.y, pos.x);
      v.copy(o.position).project(camera);
      const el = labels.current[i];
      if (!el) return;
      el.style.left = (v.x + 1) * 50 + "%";
      el.style.top = "calc(" + (1 - v.y) * 50 + "% - 17px)";
      el.style.visibility = "visible";
    });
  });
  return (
    <>
      <ambientLight intensity={1.5} />
      <directionalLight position={[-5, 8, 6]} intensity={3} />
      <mesh ref={planet} rotation-z={0.32}>
        <sphereGeometry args={[6371 * scale, 96, 64]} />
        <shaderMaterial
          vertexShader={vertex}
          fragmentShader={surface}
          uniforms={uniforms}
        />
      </mesh>
      <mesh>
        <sphereGeometry args={[6371 * scale * 1.035, 72, 48]} />
        <shaderMaterial
          transparent
          side={T.BackSide}
          depthWrite={false}
          blending={T.AdditiveBlending}
          vertexShader={vertex}
          fragmentShader="varying vec3 normalV;void main(){gl_FragColor=vec4(.06,.54,1.,pow(max(0.,1.+normalize(normalV).z),5.)*.85);}"
        />
      </mesh>
      {paths.map((path, i) => (
        <group key={i}>
          <mesh>
            <tubeGeometry args={[path, 192, 0.019, 6, true]} />
            <meshBasicMaterial color={colors[i]} transparent opacity={0.8} />
          </mesh>
          <group
            ref={(el) => {
              objects.current[i] = el!;
            }}
          >
            <Satellite i={i} />
          </group>
        </group>
      ))}
    </>
  );
}
export default function OrbitView(props: Props) {
  const labels = useRef<HTMLDivElement[]>([]);
  return (
    <div className="space">
      <Canvas
        orthographic
        dpr={[1, 1.6]}
        gl={{ alpha: true, antialias: true }}
        fallback={<p>Enable WebGL 2 for orbits.</p>}
      >
        <System {...props} labels={labels} />
      </Canvas>
      {colors.map((c, i) => (
        <div
          key={c}
          className="tag"
          ref={(el) => {
            labels.current[i] = el!;
          }}
        >
          <strong style={{ color: c }}>{i ? "B" : "A"}</strong>
          {props.s.axis[i].toLocaleString("en-US")} km
        </div>
      ))}
    </div>
  );
}
