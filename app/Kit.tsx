"use client";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { Suspense, useMemo, useRef, useEffect, useState } from "react";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export const colors = ["#47dcff", "#ff953d"];
export function Deck() {
  const deck = useLoader(GLTFLoader, "/deck.glb");
  const copy = useMemo(() => {
    const copy = deck.scene.clone();
    copy.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.material = o.material.clone();
        o.material.envMapIntensity = 0.12;
        o.material.roughness = 0.58;
        if (o.material.name === "Carbon") o.material.metalness = 0.12;
      }
    });
    return copy;
  }, [deck]);
  useEffect(
    () => () =>
      copy.traverse((o) => {
        if (o instanceof T.Mesh) o.material.dispose();
      }),
    [copy],
  );
  return <primitive object={copy} />;
}
export function Lighting() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const room = new RoomEnvironment(),
      gen = new T.PMREMGenerator(gl);
    const env = gen.fromScene(room, 0.04);
    scene.environment = env.texture;
    scene.environmentIntensity = 0.42;
    gen.dispose();
    room.dispose();
    return () => {
      scene.environment = null;
      env.dispose();
    };
  }, [scene, gl]);
  return (
    <>
      <hemisphereLight args={["#c4e0ff", "#0c1126", 1.1]} />
      <directionalLight position={[-6, 10, 4]} intensity={2.3} />
      <directionalLight position={[5, 6, -9]} color="#99cfff" intensity={1.5} />
    </>
  );
}
