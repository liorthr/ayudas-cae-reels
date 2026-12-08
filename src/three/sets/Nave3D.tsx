import React, { useMemo } from "react";
import * as THREE from "three";
import { C, Box, Cyl, Ball, Tree, clamp01, easeIO, type V3 } from "../prims";
import { soilCut, lawn, corrugated, concreteFloor, cardboardBox } from "../textures";

/**
 * Décor 3D « nave industrial » posé sur un bloc de terrain découpé (comme permizy) :
 * façade avant ouverte (maison de poupée) pour voir l'intérieur, toit en dents de scie avec verrières,
 * 6 LED suspendues qui s'allument une à une (`lamps` 0..1), chariot élévateur, rayonnages, cartons.
 * Aucun logo ni inscription officielle.
 */
const X0 = -11, X1 = 11, Z0 = -9, Z1 = 8;
const NW = 13, ND = 8, NH = 4.6, NX = 0, NZ = -2.2; // nave : largeur, profondeur, hauteur des murs, centre

const Ground: React.FC = () => {
  const mats = useMemo(() => {
    const soil = new THREE.MeshStandardMaterial({ map: soilCut(), roughness: 0.95 });
    const top = new THREE.MeshStandardMaterial({ map: lawn(), roughness: 0.9 });
    const under = new THREE.MeshStandardMaterial({ color: "#6f675c" });
    return [soil, soil, top, under, soil, soil];
  }, []);
  return (
    <group>
      <mesh position={[(X0 + X1) / 2, -1.95, (Z0 + Z1) / 2]} material={mats} receiveShadow castShadow>
        <boxGeometry args={[X1 - X0, 4.1, Z1 - Z0]} />
      </mesh>
      {/* Parking / cour en enrobé devant la nave */}
      <Box p={[0, 0.11, 4.6]} s={[18, 0.04, 5.2]} c={C.asphalt} cast={false} />
      {[-6, -3, 0, 3, 6].map((x) => <Box key={x} p={[x, 0.14, 5.4]} s={[0.12, 0.01, 2.6]} c="#f4f1ea" cast={false} />)}
    </group>
  );
};

/** Dent de scie du toit : pente pleine + verrière verticale. */
const Tooth: React.FC<{ x: number; w: number }> = ({ x, w }) => {
  const shape = useMemo(() => { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(w, 1.7); s.lineTo(w, 0); s.closePath(); return s; }, [w]);
  return (
    <group position={[x, NH, NZ - ND / 2]}>
      <mesh castShadow receiveShadow><extrudeGeometry args={[shape, { depth: ND, bevelEnabled: false }]} /><meshStandardMaterial color={C.roof} roughness={0.8} /></mesh>
      <Box p={[w - 0.05, 0.85, ND / 2]} s={[0.06, 1.5, ND - 0.4]} c={C.glass} e={0.15} />
    </group>
  );
};

/** LED suspendue (cloche industrielle) : câble, cloche, disque lumineux, cône de lumière additif. */
const Lamp: React.FC<{ p: V3; on: number }> = ({ p, on }) => (
  <group position={p}>
    <Cyl p={[0, 0.5, 0]} r={0.02} h={1.0} c={C.ink} />
    <Cyl p={[0, 0, 0]} r={0.55} r2={0.12} h={0.4} c={C.metalDark} seg={20} />
    <Cyl p={[0, -0.21, 0]} r={0.48} h={0.03} c={on > 0.3 ? "#fff6c8" : "#d8d2c6"} e={on * 1.6} seg={20} />
    {on > 0.02 && (
      <mesh position={[0, -2.2, 0]}>
        <coneGeometry args={[1.9, 4.0, 24, 1, true]} />
        <meshBasicMaterial color="#fff1a8" transparent opacity={0.16 * on} side={THREE.DoubleSide} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
    )}
  </group>
);

const Pallet: React.FC<{ p: V3; n?: number }> = ({ p, n = 3 }) => {
  const m = useMemo(() => new THREE.MeshStandardMaterial({ map: cardboardBox(), roughness: 0.95 }), []);
  return (
    <group position={p}>
      <Box p={[0, 0.08, 0]} s={[1.2, 0.16, 1.0]} c={C.kraftDark} />
      {Array.from({ length: n }).map((_, i) => (
        <mesh key={i} position={[i % 2 ? 0.28 : -0.28, 0.42 + Math.floor(i / 2) * 0.52, 0]} material={m} castShadow receiveShadow>
          <boxGeometry args={[0.54, 0.5, 0.9]} />
        </mesh>
      ))}
    </group>
  );
};

const Forklift: React.FC<{ p: V3; k: number }> = ({ p, k }) => (
  <group position={[p[0] + Math.sin(k * Math.PI * 2) * 0.8, p[1], p[2]]} rotation={[0, -0.4, 0]}>
    <Box p={[0, 0.55, 0]} s={[1.1, 0.7, 1.6]} c={C.bulb} />
    <Box p={[0, 1.35, -0.2]} s={[1.0, 0.08, 1.0]} c={C.ink} />
    {[-0.45, 0.45].map((x) => <Cyl key={x} p={[x, 0.95, 0.1]} r={0.04} h={0.9} c={C.ink} />)}
    {[-0.45, 0.45].map((x) => <Cyl key={"b" + x} p={[x, 0.95, -0.6]} r={0.04} h={0.9} c={C.ink} />)}
    <Box p={[0, 1.0, 0.95]} s={[0.9, 1.8, 0.1]} c={C.metalDark} />
    {[-0.25, 0.25].map((x) => <Box key={x} p={[x, 0.25 + 0.6 * k, 1.35]} s={[0.12, 0.06, 0.8]} c={C.metalDark} />)}
    {[[-0.5, 0.5], [0.5, 0.5], [-0.5, -0.5], [0.5, -0.5]].map(([x, z], i) => <Cyl key={i} p={[x * 1.1, 0.22, z * 1.2]} r={0.22} h={0.18} c={C.ink} rot={[0, 0, Math.PI / 2]} />)}
  </group>
);

export const Nave3D: React.FC<{ lamps: number; t: number; bare?: boolean }> = ({ lamps, t, bare = false }) => {
  const wall = useMemo(() => new THREE.MeshStandardMaterial({ map: corrugated(C.wall), roughness: 0.8 }), []);
  const floor = useMemo(() => new THREE.MeshStandardMaterial({ map: concreteFloor(), roughness: 0.9 }), []);
  const L = (i: number) => clamp01(lamps * 6 - i);
  const teeth = 5, tw = NW / teeth;
  return (
    <group>
      {!bare && <Ground />}
      {/* Dalle intérieure */}
      <mesh position={[NX, 0.13, NZ]} material={floor} receiveShadow><boxGeometry args={[NW, 0.06, ND]} /></mesh>
      {/* Murs : fond + côtés (façade avant ouverte) */}
      <mesh position={[NX, NH / 2 + 0.1, NZ - ND / 2]} material={wall} castShadow receiveShadow><boxGeometry args={[NW, NH, 0.2]} /></mesh>
      {[-1, 1].map((s) => <mesh key={s} position={[NX + (s * NW) / 2, NH / 2 + 0.1, NZ]} material={wall} castShadow receiveShadow><boxGeometry args={[0.2, NH, ND]} /></mesh>)}
      {/* Soubassement vert (couleur de marque) sur les côtés, et coupe rouge-kraft de la façade */}
      {[-1, 1].map((s) => <Box key={s} p={[NX + (s * NW) / 2 + s * 0.02, 0.6, NZ]} s={[0.22, 1.0, ND]} c={C.green} />)}
      <Box p={[NX, 0.45, NZ + ND / 2]} s={[NW, 0.7, 0.2]} c={C.kraftDark} />
      {[-1, 1].map((s) => <Box key={"pil" + s} p={[NX + s * (NW / 2 - 0.15), NH / 2 + 0.1, NZ + ND / 2]} s={[0.4, NH, 0.3]} c={C.kraftDark} />)}
      <Box p={[NX, NH + 0.05, NZ + ND / 2]} s={[NW + 0.2, 0.35, 0.3]} c={C.kraftDark} />
      {/* Fenêtres hautes sur le mur du fond */}
      {[-4.5, -1.5, 1.5, 4.5].map((x) => <Box key={x} p={[x, 3.6, NZ - ND / 2 + 0.12]} s={[2.0, 0.8, 0.05]} c={C.sky} e={0.1} />)}
      {/* Toit en dents de scie */}
      {Array.from({ length: teeth }).map((_, i) => <Tooth key={i} x={NX - NW / 2 + i * tw} w={tw} />)}
      {/* Poutres */}
      {[-4, 0, 4].map((x) => <Box key={x} p={[x, NH - 0.1, NZ]} s={[0.2, 0.25, ND]} c={C.metalDark} />)}
      {/* LED en 2 rangées */}
      {[-4, 0, 4].flatMap((x, i) => [NZ - 1.6, NZ + 1.6].map((z, j) => <Lamp key={`${x}${z}`} p={[x, NH - 1.1, z]} on={L(i * 2 + j)} />))}
      {/* Intérieur : machine, rayonnages, palettes, chariot */}
      <group position={[-3.6, 0.15, NZ - 1.8]}>
        <Box p={[0, 0.8, 0]} s={[3.0, 1.6, 1.8]} c={C.skyDark} />
        <Box p={[-0.7, 1.75, 0.2]} s={[1.0, 0.3, 1.0]} c={C.green} />
        <Box p={[0.6, 1.1, 0.92]} s={[0.9, 0.5, 0.05]} c="#1d2a33" e={0.2} />
        <Cyl p={[1.6, 0.6, 0]} r={0.5} h={1.2} c={C.metal} />
      </group>
      <group position={[4.2, 0.15, NZ - 3]}>
        {[0, 1, 2].map((lvl) => <Box key={lvl} p={[0, 0.2 + lvl * 1.15, 0]} s={[3.6, 0.08, 1.1]} c={C.alert} />)}
        {[-1.75, 1.75].map((x) => <Box key={x} p={[x, 1.4, 0]} s={[0.1, 2.8, 1.1]} c={C.skyDark} />)}
        {[0, 1, 2].flatMap((lvl) => [-1.1, 0, 1.1].map((x) => <Box key={`${lvl}${x}`} p={[x, 0.55 + lvl * 1.15, 0]} s={[0.9, 0.6, 0.8]} c={C.kraft} />))}
      </group>
      <Pallet p={[1.2, 0.15, NZ + 0.6]} n={4} />
      <Pallet p={[2.6, 0.15, NZ + 1.4]} n={3} />
      <Forklift p={[-0.8, 0.15, NZ + 1.6]} k={clamp01(Math.sin(t * 0.6) * 0.5 + 0.5)} />
      {!bare && (<>
      {/* Extérieur : arbres, haies, camionnette, collines lointaines */}
      <Tree p={[-9.2, 0.1, -5.5]} s={1.2} />
      <Tree p={[9.4, 0.1, -4.8]} s={1.35} />
      <Tree p={[9.0, 0.1, 5.8]} s={0.9} />
      {[-9.5, -8.4, 8.2].map((x, i) => <Ball key={i} p={[x, 0.45, 2 + i]} r={0.6} c={C.leaf2} />)}
      <group position={[7.5, 0.15, 5.2]} rotation={[0, -0.5, 0]}>
        <Box p={[0, 0.75, 0]} s={[1.6, 1.3, 3.0]} c={C.white} />
        <Box p={[0, 0.65, 1.8]} s={[1.6, 1.0, 0.8]} c={C.white} />
        <Box p={[0, 0.95, 2.21]} s={[1.4, 0.4, 0.02]} c={C.glass} />
        <Box p={[0.81, 0.85, -0.3]} s={[0.02, 0.5, 2.2]} c={C.green} cast={false} />
        {[[-0.8, 1.6], [0.8, 1.6], [-0.8, -0.9], [0.8, -0.9]].map(([x, z], i) => <Cyl key={i} p={[x, 0.15, z]} r={0.28} h={0.2} c={C.ink} rot={[0, 0, Math.PI / 2]} />)}
      </group>
      {[[-30, -42, 15], [4, -50, 19], [33, -40, 14]].map(([x, z, r], i) => (
        <mesh key={i} position={[x, -r * 0.55, z]} scale={[1.6, 0.6, 1]}><sphereGeometry args={[r, 24, 16]} /><meshStandardMaterial color="#a6c79b" roughness={1} /></mesh>
      ))}
      </>)}
    </group>
  );
};

/** Plans de caméra du décor (position, point visé). */
export const NAVE_SHOTS: Record<string, { pos: V3; look: V3 }> = {
  large: { pos: [17, 13, 38], look: [0, 2.4, -1.5] },
  interieur: { pos: [2, 4.2, 17], look: [0, 2.6, -3.0] },
  led: { pos: [-2.0, 3.0, 11], look: [-1.5, 3.4, -3.5] },
  cote: { pos: [-20, 9, 25], look: [0, 2.2, -2] },
  fin: { pos: [10, 12, 28], look: [0, 3.0, -1.5] },
};
export { easeIO };
