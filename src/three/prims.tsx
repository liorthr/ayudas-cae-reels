import React from "react";
import brand from "../../config/brand.json";

/** Couleurs et primitives 3D partagées par tous les décors (reprises de permizy-reels, palette ayudas-cae). */
const B = brand.colors;
export const C = {
  ...B,
  grass: "#63a64c", leaf: "#3f8f4e", leaf2: "#55a85c", trunk: "#6b4a2f", far: "#c9dcc6",
  wall: "#ece4d2", trim: "#ffffff", metal: "#a9b3b6", metalDark: "#6f7b80", glass: "#bfe3f2",
  concrete: "#bdb7ab", asphalt: "#7c7a76", roof: "#7d8f86",
};

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const easeIO = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export const easeOutBack = (x: number) => 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2);

export type V3 = [number, number, number];
export const Box: React.FC<{ p: V3; s: V3; c: string; r?: V3; e?: number; o?: number; cast?: boolean }> = ({ p, s, c, r = [0, 0, 0], e = 0, o = 1, cast = true }) => (
  <mesh position={p} rotation={r} castShadow={cast && o > 0.9} receiveShadow>
    <boxGeometry args={s} />
    <meshStandardMaterial color={c} roughness={0.85} emissive={c} emissiveIntensity={e} transparent={o < 1} opacity={o} />
  </mesh>
);
export const Cyl: React.FC<{ p: V3; r: number; r2?: number; h: number; c: string; rot?: V3; e?: number; seg?: number }> = ({ p, r, r2, h, c, rot = [0, 0, 0], e = 0, seg = 16 }) => (
  <mesh position={p} rotation={rot} castShadow receiveShadow>
    <cylinderGeometry args={[r2 ?? r, r, h, seg]} />
    <meshStandardMaterial color={c} roughness={0.7} emissive={c} emissiveIntensity={e} />
  </mesh>
);
export const Ball: React.FC<{ p: V3; r: number; c: string }> = ({ p, r, c }) => (
  <mesh position={p} castShadow receiveShadow>
    <icosahedronGeometry args={[r, 1]} />
    <meshStandardMaterial color={c} roughness={0.9} flatShading />
  </mesh>
);
export const Tree: React.FC<{ p: V3; s?: number }> = ({ p, s = 1 }) => (
  <group position={p} scale={s}>
    <Cyl p={[0, 0.9, 0]} r={0.16} h={1.8} c={C.trunk} />
    <Ball p={[0, 2.3, 0]} r={1.05} c={C.leaf} />
    <Ball p={[0.55, 2.0, 0.3]} r={0.7} c={C.leaf2} />
    <Ball p={[-0.5, 2.1, -0.2]} r={0.75} c={C.leaf2} />
  </group>
);
