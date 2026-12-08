import React, { useMemo } from "react";
import * as THREE from "three";
import { C, Box, Cyl, Ball, type V3 } from "../prims";
import { groundTop, soilSide, type GroundKind } from "./tex";
import type { SkySpec } from "./sky";

/** Générateur pseudo-aléatoire déterministe (même scène à chaque image et à chaque run). */
export const prng = (seed: number) => () => {
  seed = (seed * 9301 + 49297) % 233280;
  return seed / 233280;
};

/* ---------------- Bloc de terrain découpé ---------------- */
export const Ground: React.FC<{ kind: GroundKind; hx: number; z0: number; z1: number }> = ({ kind, hx, z0, z1 }) => {
  const mats = useMemo(() => {
    const side = new THREE.MeshStandardMaterial({ map: soilSide(kind), roughness: 0.95 });
    const top = new THREE.MeshStandardMaterial({ map: groundTop(kind), roughness: 0.92 });
    return [side, side, top, new THREE.MeshStandardMaterial({ color: "#6f675c" }), side, side];
  }, [kind]);
  return (
    <mesh position={[0, -1.95, (z0 + z1) / 2]} material={mats} receiveShadow castShadow>
      <boxGeometry args={[2 * hx, 4.1, z1 - z0]} />
    </mesh>
  );
};

/* ---------------- Végétation selon le sol (variété régionale espagnole) ---------------- */
const RoundTree: React.FC<{ p: V3; s?: number }> = ({ p, s = 1 }) => (
  <group position={p} scale={s}>
    <Cyl p={[0, 0.9, 0]} r={0.16} h={1.8} c={C.trunk} />
    <Ball p={[0, 2.3, 0]} r={1.05} c={C.leaf} />
    <Ball p={[0.55, 2.0, 0.3]} r={0.7} c={C.leaf2} />
    <Ball p={[-0.5, 2.1, -0.2]} r={0.75} c={C.leaf2} />
  </group>
);
const Palm: React.FC<{ p: V3; s?: number }> = ({ p, s = 1 }) => (
  <group position={p} scale={s}>
    {Array.from({ length: 6 }).map((_, i) => <Cyl key={i} p={[i * 0.04, 0.35 + i * 0.6, 0]} r={0.2 - i * 0.015} h={0.6} c={i % 2 ? "#8a6a45" : "#9c7a52"} />)}
    {Array.from({ length: 7 }).map((_, i) => (
      <mesh key={"l" + i} position={[0.24, 3.7, 0]} rotation={[0, (i * Math.PI * 2) / 7, 0.9]} castShadow>
        <boxGeometry args={[0.18, 1.9, 0.05]} />
        <meshStandardMaterial color={i % 2 ? "#4f9a45" : "#3f8a3a"} />
      </mesh>
    ))}
  </group>
);
const Olive: React.FC<{ p: V3; s?: number }> = ({ p, s = 1 }) => (
  <group position={p} scale={s}>
    <Cyl p={[0, 0.6, 0]} r={0.2} h={1.2} c="#7a6a55" />
    <Ball p={[0, 1.6, 0]} r={0.85} c="#8aa06a" />
    <Ball p={[0.6, 1.4, 0.2]} r={0.6} c="#9bb07a" />
  </group>
);
const Pine: React.FC<{ p: V3; s?: number }> = ({ p, s = 1 }) => (
  <group position={p} scale={s}>
    <Cyl p={[0, 1.1, 0]} r={0.14} h={2.2} c={C.trunk} />
    <mesh position={[0, 2.8, 0]} castShadow><coneGeometry args={[1.1, 2.6, 8]} /><meshStandardMaterial color="#2f6b3c" flatShading /></mesh>
    <mesh position={[0, 3.8, 0]} castShadow><coneGeometry args={[0.8, 1.8, 8]} /><meshStandardMaterial color="#3a7d47" flatShading /></mesh>
  </group>
);
const Lamp: React.FC<{ p: V3; on: boolean }> = ({ p, on }) => (
  <group position={p}>
    <Cyl p={[0, 1.6, 0]} r={0.06} h={3.2} c="#3d4a46" />
    <Ball p={[0, 3.25, 0]} r={0.22} c={on ? "#fff2b0" : "#e8e2d0"} />
    {on && <mesh position={[0, 3.25, 0]}><sphereGeometry args={[0.6, 12, 8]} /><meshBasicMaterial color="#fff0a0" transparent opacity={0.25} depthWrite={false} /></mesh>}
  </group>
);

export const Vegetation: React.FC<{ kind: GroundKind; hx: number; z0: number; z1: number; bw: number; bd: number; seed: number; lightsOn: boolean }> = ({ kind, hx, z0, z1, bw, bd, seed, lightsOn }) => {
  const r = prng(seed + 11);
  // Emplacements libres : coins arrière et bords latéraux, hors bâtiment et hors avant-plan caméra
  const spots: V3[] = [[-hx + 1.6, 0.1, z0 + 2], [hx - 1.6, 0.1, z0 + 2.4], [-hx + 1.3, 0.1, 1.5], [hx - 1.4, 0.1, 2.5], [-hx + 2.0, 0.1, z1 - 2], [hx - 2.2, 0.1, z1 - 1.8]]
    .filter(([x]) => Math.abs(x) > bw / 2 + 1) as V3[];
  const T = kind === "arena" ? Palm : kind === "tierra" ? Olive : kind === "grava" ? Pine : RoundTree;
  return (
    <group>
      {spots.map((p, i) => <T key={i} p={p} s={0.85 + r() * 0.45} />)}
      {kind === "hormigon" && [-1, 1].map((s) => <Lamp key={s} p={[s * (bw / 2 + 1.2), 0.1, bd / 2 + 2.5]} on={lightsOn} />)}
      {kind === "hormigon" && [-1, 1].map((s) => <Box key={"j" + s} p={[s * (hx - 3.5), 0.4, z1 - 1.5]} s={[1.6, 0.6, 0.8]} c="#b9b2a4" />)}
      {kind === "cesped" && <Box p={[0, 0.115, bd / 2 + 3]} s={[1.4, 0.03, 6]} c="#d8cdb6" cast={false} />}
      {kind === "tierra" && Array.from({ length: 5 }).map((_, i) => <Ball key={i} p={[-hx + 2 + r() * (2 * hx - 4), 0.2, z1 - 1 - r() * 2]} r={0.2 + r() * 0.25} c="#9a8f80" />)}
      {kind === "arena" && Array.from({ length: 4 }).map((_, i) => <Ball key={i} p={[-hx + 2 + r() * (2 * hx - 4), 0.25, z1 - 1 - r() * 2]} r={0.35} c="#6f9a5a" />)}
      {kind === "grava" && Array.from({ length: 5 }).map((_, i) => <Ball key={i} p={[(r() < 0.5 ? -1 : 1) * (bw / 2 + 1 + r() * 2), 0.4, -bd / 2 + r() * bd]} r={0.5} c="#4f8a4a" />)}
      {/* Collines lointaines */}
      {[[-32, -45, 15], [4, -54, 19], [34, -44, 14]].map(([x, z, rr], i) => (
        <mesh key={i} position={[x, -rr * 0.55, z]} scale={[1.6, 0.6, 1]}><sphereGeometry args={[rr, 24, 16]} /><meshStandardMaterial color={kind === "arena" ? "#d9c79a" : kind === "tierra" ? "#b8a57a" : "#a6c79b"} roughness={1} /></mesh>
      ))}
    </group>
  );
};

/* ---------------- Nuages et pluie ---------------- */
export const Clouds: React.FC<{ n: number; color: string; t: number; seed: number }> = ({ n, color, t, seed }) => {
  const list = useMemo(() => { const r = prng(seed); return Array.from({ length: n }, () => ({ x: -40 + r() * 80, y: 16 + r() * 10, z: -30 + r() * 25, s: 1.2 + r() * 1.6 })); }, [n, seed]);
  return (
    <group>
      {list.map((c, i) => (
        <group key={i} position={[((c.x + t * 0.6 + 50) % 100) - 50, c.y, c.z]} scale={c.s}>
          {[[0, 0, 0, 1.6], [1.5, -0.2, 0.2, 1.2], [-1.4, -0.3, 0, 1.1], [0.5, 0.7, -0.2, 1.0]].map(([x, y, z, rr], j) => (
            <mesh key={j} position={[x, y, z]}><icosahedronGeometry args={[rr, 1]} /><meshStandardMaterial color={color} roughness={1} flatShading /></mesh>
          ))}
        </group>
      ))}
    </group>
  );
};

export const Rain: React.FC<{ t: number }> = ({ t }) => {
  const N = 700;
  const ref = useMemo(() => {
    const r = prng(5);
    return Array.from({ length: N }, () => ({ x: -22 + r() * 44, y: r() * 26, z: -14 + r() * 32, v: 16 + r() * 6 }));
  }, []);
  const mesh = useMemo(() => {
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.025, 0.7, 0.025), new THREE.MeshBasicMaterial({ color: "#dfe9f2", transparent: true, opacity: 0.55 }), N);
    return m;
  }, []);
  const o = new THREE.Object3D();
  ref.forEach((d, i) => {
    o.position.set(d.x, 26 - ((d.y + t * d.v) % 26), d.z);
    o.rotation.set(0, 0, 0.12);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  return <primitive object={mesh} />;
};

export type { SkySpec };
