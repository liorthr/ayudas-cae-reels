import React, { useMemo } from "react";
import * as THREE from "three";
import { C, Box, Cyl, Ball, clamp01, easeIO, type V3 } from "../prims";
import { facade, insulation, tiles, type FacadeSpec } from "../world/tex";
import { corrugated } from "../textures";

/**
 * Bâtiments génériques décrits par des DONNÉES (voir catalog.ts) : volumes, toit, accessoires.
 * Les fenêtres sont peintes dans la texture des façades (rapide en GL logiciel).
 * `work` anime le chantier de la fiche :
 *  - aislamiento : le toit se soulève comme un couvercle, l'isolant se déroule sur le plancher des combles, le toit se repose
 *  - bomba : unité extérieure de pompe à chaleur qui apparaît, ventilateur qui tourne
 *  - ventanas : menuiseries neuves (cadres verts) ; fachada : nouvelle peau isolante qui monte sur la façade
 *  - led : toutes les fenêtres s'allument ; bacs : capteurs et écran qui clignotent sur le toit
 */
export type WorkKind = "aislamiento" | "bomba" | "ventanas" | "fachada" | "led" | "bacs" | "ninguna";
export type Work = { kind: WorkKind; k: number; lid: number; t: number };

export type Body = {
  x?: number; z?: number; w: number; d: number; h: number; floors?: number;
  wall: string; win?: string; frame?: string; style?: FacadeSpec["style"]; door?: boolean;
  corrugated?: boolean; band?: string;
  roof: { type: "gable" | "flat" | "saw"; color: string; tiles?: boolean; pitch?: number };
  /** ce volume reçoit l'isolant des combles et le couvercle animé */
  main?: boolean;
};
export type Extra =
  | { k: "chimenea"; x: number; z: number; c?: string }
  | { k: "chimenea-industrial"; x: number; z: number }
  | { k: "silo"; x: number; z: number; h?: number; c?: string }
  | { k: "enfriadoras"; n: number; y?: number }
  | { k: "torre-refrigeracion"; x: number; z: number }
  | { k: "generador"; x: number; z: number }
  | { k: "valla"; z: number; w: number }
  | { k: "pista"; z: number; w: number; c?: string }
  | { k: "canastas"; z: number; w: number }
  | { k: "helipuerto"; x: number; z: number; y: number }
  | { k: "cartel-h"; x: number; y: number; z: number }
  | { k: "porche"; x: number; z: number; w: number; c?: string }
  | { k: "coche"; x: number; z: number; c: string; r?: number }
  | { k: "camion"; x: number; z: number; r?: number }
  | { k: "muelles"; z: number; n: number; w: number }
  | { k: "deposito"; x: number; z: number; c?: string }
  | { k: "marquesina"; x: number; z: number; w: number }
  | { k: "piscina"; x: number; z: number };

export type BuildingSpec = { label: string; bodies: Body[]; extras: Extra[] };

const rowsOf = (b: Body) => b.floors ?? Math.max(1, Math.round(b.h / 3.1));
const faceTex = (b: Body, width: number, lit: boolean, newFrames: boolean) =>
  b.corrugated ? corrugated(b.wall) : facade({
    wall: b.wall, win: b.win ?? "#5d86a8", frame: newFrames ? C.green : b.frame ?? "#ffffff",
    cols: Math.max(1, Math.round(width / 2.3)), rows: rowsOf(b), style: b.style ?? "simple", lit, door: b.door,
  });

/* ---------------- Toits ---------------- */
const GableRoof: React.FC<{ b: Body; lid: number }> = ({ b, lid }) => {
  const pitch = b.roof.pitch ?? 0.55;
  const half = b.d / 2 + 0.35, slab = half / Math.cos(pitch), rise = half * Math.tan(pitch);
  const mat = useMemo(() => (b.roof.tiles !== false ? new THREE.MeshStandardMaterial({ map: tiles(b.roof.color), roughness: 0.8 }) : new THREE.MeshStandardMaterial({ color: b.roof.color, roughness: 0.8 })), [b.roof.color, b.roof.tiles]);
  const gable = useMemo(() => { const s = new THREE.Shape(); s.moveTo(-b.d / 2, 0); s.lineTo(b.d / 2, 0); s.lineTo(0, (b.d / 2) * Math.tan(pitch)); s.closePath(); return s; }, [b.d, pitch]);
  return (
    <group position={[0, b.h + lid * 5.5, 0]} rotation={[-lid * 0.25, 0, 0]}>
      {[-1, 1].map((s) => (
        <group key={s} position={[0, rise / 2 - 0.05, (s * half) / 2]} rotation={[s * pitch, 0, 0]}>
          <mesh material={mat} castShadow receiveShadow><boxGeometry args={[b.w + 0.6, 0.18, slab]} /></mesh>
        </group>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={"g" + s} position={[s * (b.w / 2) - (s > 0 ? 0.15 : 0), 0, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
          <extrudeGeometry args={[gable, { depth: 0.15, bevelEnabled: false }]} />
          <meshStandardMaterial color={b.wall} roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
};
const FlatRoof: React.FC<{ b: Body; lid: number }> = ({ b, lid }) => (
  <group position={[0, b.h + lid * 5, 0]} rotation={[-lid * 0.2, 0, 0]}>
    <Box p={[0, 0.12, 0]} s={[b.w + 0.1, 0.24, b.d + 0.1]} c={b.roof.color} />
    {[[0, b.d / 2], [0, -b.d / 2]].map(([x, z], i) => <Box key={i} p={[x, 0.45, z]} s={[b.w + 0.1, 0.5, 0.14]} c={b.band ?? b.wall} />)}
    {[[b.w / 2, 0], [-b.w / 2, 0]].map(([x, z], i) => <Box key={"s" + i} p={[x, 0.45, z]} s={[0.14, 0.5, b.d + 0.1]} c={b.band ?? b.wall} />)}
  </group>
);
const SawRoof: React.FC<{ b: Body; lid: number }> = ({ b, lid }) => {
  const n = Math.max(3, Math.round(b.w / 3)), tw = b.w / n;
  const shape = useMemo(() => { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(tw, 1.5); s.lineTo(tw, 0); s.closePath(); return s; }, [tw]);
  return (
    <group position={[0, b.h + lid * 5, 0]}>
      {Array.from({ length: n }).map((_, i) => (
        <group key={i} position={[-b.w / 2 + i * tw, 0, -b.d / 2]}>
          <mesh castShadow receiveShadow><extrudeGeometry args={[shape, { depth: b.d, bevelEnabled: false }]} /><meshStandardMaterial color={b.roof.color} roughness={0.8} /></mesh>
          <Box p={[tw - 0.05, 0.75, b.d / 2]} s={[0.06, 1.3, b.d - 0.4]} c={C.glass} e={0.15} />
        </group>
      ))}
    </group>
  );
};

/* ---------------- Plancher des combles + isolant qui se déroule ---------------- */
const Attic: React.FC<{ b: Body; k: number }> = ({ b, k }) => {
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ map: insulation(), roughness: 1 }), []);
  const strips = Math.max(3, Math.round(b.d / 1.3)), sw = (b.d - 0.4) / strips;
  return (
    <group position={[0, b.h + 0.02, 0]}>
      <Box p={[0, 0.03, 0]} s={[b.w - 0.1, 0.06, b.d - 0.1]} c="#9c8a74" cast={false} />
      {Array.from({ length: Math.round(b.w / 0.8) }).map((_, i) => <Box key={i} p={[-b.w / 2 + 0.4 + i * 0.8, 0.1, 0]} s={[0.12, 0.14, b.d - 0.3]} c="#b8935f" cast={false} />)}
      {Array.from({ length: strips }).map((_, i) => {
        const p = easeIO(clamp01(k * strips * 0.9 - i * 0.75));
        if (p <= 0) return null;
        const L = (b.w - 0.4) * p, z = -b.d / 2 + 0.2 + sw * (i + 0.5);
        return (
          <group key={"s" + i}>
            <mesh position={[-b.w / 2 + 0.2 + L / 2, 0.24, z]} material={mat} castShadow receiveShadow><boxGeometry args={[L, 0.32, sw * 0.96]} /></mesh>
            {p < 1 && <mesh position={[-b.w / 2 + 0.2 + L, 0.24 + 0.25 * (1 - p), z]} rotation={[Math.PI / 2, 0, 0]} material={mat} castShadow><cylinderGeometry args={[0.18 + 0.3 * (1 - p), 0.18 + 0.3 * (1 - p), sw * 0.96, 14]} /></mesh>}
          </group>
        );
      })}
    </group>
  );
};

/* ---------------- Accessoires ---------------- */
const Car: React.FC<{ p: V3; c: string; r?: number }> = ({ p, c, r = 0 }) => (
  <group position={p} rotation={[0, r, 0]}>
    <Box p={[0, 0.45, 0]} s={[1.7, 0.6, 3.6]} c={c} />
    <Box p={[0, 0.95, -0.2]} s={[1.5, 0.5, 2.0]} c={c} />
    <Box p={[0, 0.95, -0.2]} s={[1.52, 0.38, 1.7]} c={C.glass} />
    {[[-0.85, 1.2], [0.85, 1.2], [-0.85, -1.2], [0.85, -1.2]].map(([x, z], i) => <Cyl key={i} p={[x, 0.3, z]} r={0.3} h={0.22} c={C.ink} rot={[0, 0, Math.PI / 2]} />)}
  </group>
);
const Truck: React.FC<{ p: V3; r?: number }> = ({ p, r = 0 }) => (
  <group position={p} rotation={[0, r, 0]}>
    <Box p={[0, 1.4, -1]} s={[2.2, 2.4, 6]} c="#f1efe9" />
    <Box p={[0, 1.1, 2.6]} s={[2.2, 1.8, 1.6]} c={C.green} />
    <Box p={[0, 1.4, 3.41]} s={[1.9, 0.7, 0.02]} c={C.glass} />
    {[[-1.05, 2.4], [1.05, 2.4], [-1.05, -2.6], [1.05, -2.6], [-1.05, -1.3], [1.05, -1.3]].map(([x, z], i) => <Cyl key={i} p={[x, 0.4, z]} r={0.4} h={0.3} c={C.ink} rot={[0, 0, Math.PI / 2]} />)}
  </group>
);
const Fan: React.FC<{ t: number; r?: number }> = ({ t, r = 0.3 }) => (
  <group rotation={[0, 0, t * 9]}>
    {[0, 1, 2].map((i) => <Box key={i} p={[0, 0, 0]} s={[0.07, r * 1.8, 0.02]} c={C.metalDark} r={[0, 0, (i * Math.PI * 2) / 3]} cast={false} />)}
  </group>
);

const ExtraView: React.FC<{ e: Extra; top: number; t: number; lit: boolean }> = ({ e, top, t, lit }) => {
  switch (e.k) {
    case "chimenea": return <Box p={[e.x, top + 1.2, e.z]} s={[0.6, 2.0, 0.6]} c={e.c ?? "#c9b9a0"} />;
    case "chimenea-industrial": return <group><Cyl p={[e.x, 5, e.z]} r={0.5} r2={0.35} h={10} c="#a5553c" /><Cyl p={[e.x, 9.6, e.z]} r={0.4} h={0.4} c={C.ink} /></group>;
    case "silo": { const h = e.h ?? 7; return <group><Cyl p={[e.x, h / 2 + 0.6, e.z]} r={1.1} h={h} c={e.c ?? "#d9dee0"} /><mesh position={[e.x, h + 0.6 + 0.5, e.z]} castShadow><coneGeometry args={[1.15, 1, 16]} /><meshStandardMaterial color={e.c ?? "#c9cfd2"} /></mesh>{[0, 1, 2].map((i) => <Cyl key={i} p={[e.x + (i - 1) * 0.6, 0.3, e.z]} r={0.08} h={0.6} c={C.metalDark} />)}</group>; }
    case "enfriadoras": return <group>{Array.from({ length: e.n }).map((_, i) => <group key={i} position={[-((e.n - 1) * 1.6) / 2 + i * 1.6, top + 0.55, e.y ?? 0]}><Box p={[0, 0, 0]} s={[1.3, 0.9, 1.3]} c="#e4e8ea" /><group position={[0, 0.47, 0]} rotation={[Math.PI / 2, 0, 0]}><Cyl p={[0, 0, 0]} r={0.45} h={0.04} c="#9aa6ad" /><group position={[0, 0.04, 0]}><Fan t={t + i} r={0.4} /></group></group></group>)}</group>;
    case "torre-refrigeracion": return <group><Cyl p={[e.x, 2.2, e.z]} r={1.6} r2={1.2} h={4.4} c="#cfd6d9" /><Cyl p={[e.x, 4.5, e.z]} r={1.25} h={0.3} c={C.metalDark} /></group>;
    case "generador": return <group><Box p={[e.x, 0.85, e.z]} s={[2.6, 1.5, 1.3]} c={C.green} /><Box p={[e.x - 0.9, 1.8, e.z]} s={[0.25, 0.5, 0.25]} c={C.ink} /></group>;
    case "valla": return <group>{Array.from({ length: Math.round(e.w / 1.2) }).map((_, i) => <Box key={i} p={[-e.w / 2 + i * 1.2, 0.6, e.z]} s={[0.08, 1.2, 0.08]} c="#8d9a95" />)}<Box p={[0, 1.1, e.z]} s={[e.w, 0.06, 0.04]} c="#8d9a95" /><Box p={[0, 0.65, e.z]} s={[e.w, 0.9, 0.01]} c="#b9c4c0" o={0.35} /></group>;
    case "pista": return <group><Box p={[0, 0.12, e.z]} s={[e.w, 0.03, 5]} c={e.c ?? "#d46a4a"} cast={false} /><Box p={[0, 0.14, e.z]} s={[e.w - 0.6, 0.01, 0.08]} c="#ffffff" cast={false} /><Box p={[0, 0.14, e.z]} s={[0.08, 0.01, 4.4]} c="#ffffff" cast={false} /></group>;
    case "canastas": return <group>{[-1, 1].map((s) => <group key={s} position={[s * (e.w / 2 - 0.6), 0, e.z]}><Cyl p={[0, 1.6, 0]} r={0.06} h={3.2} c="#3d4a46" /><Box p={[-s * 0.3, 3.1, 0]} s={[0.06, 0.9, 1.2]} c="#ffffff" /></group>)}</group>;
    case "helipuerto": return <group><Cyl p={[e.x, e.y + 0.08, e.z]} r={2.2} h={0.08} c="#5f6a6e" /><Box p={[e.x, e.y + 0.14, e.z]} s={[0.25, 0.01, 1.6]} c="#ffffff" cast={false} /><Box p={[e.x, e.y + 0.14, e.z]} s={[1.0, 0.01, 0.25]} c="#ffffff" cast={false} /><Box p={[e.x - 0.4, e.y + 0.14, e.z]} s={[0.25, 0.01, 1.6]} c="#ffffff" cast={false} /><Box p={[e.x + 0.4, e.y + 0.14, e.z]} s={[0.25, 0.01, 1.6]} c="#ffffff" cast={false} /></group>;
    case "cartel-h": return <group position={[e.x, e.y, e.z]}><Box p={[0, 0, 0]} s={[1.4, 1.4, 0.12]} c="#2f6fb5" e={lit ? 0.5 : 0.1} />{[-0.3, 0.3].map((x) => <Box key={x} p={[x, 0, 0.07]} s={[0.18, 0.9, 0.02]} c="#ffffff" cast={false} />)}<Box p={[0, 0, 0.07]} s={[0.5, 0.18, 0.02]} c="#ffffff" cast={false} /></group>;
    case "porche": return <group><Box p={[e.x, 2.6, e.z]} s={[e.w, 0.16, 2.2]} c={e.c ?? C.kraftDark} />{[-1, 1].map((s) => <Cyl key={s} p={[e.x + s * (e.w / 2 - 0.2), 1.3, e.z + 0.9]} r={0.1} h={2.6} c="#ffffff" />)}</group>;
    case "coche": return <Car p={[e.x, 0.1, e.z]} c={e.c} r={e.r} />;
    case "camion": return <Truck p={[e.x, 0.1, e.z]} r={e.r} />;
    case "muelles": return <group>{Array.from({ length: e.n }).map((_, i) => <group key={i} position={[-e.w / 2 + (i + 0.5) * (e.w / e.n), 0, e.z]}><Box p={[0, 1.4, 0]} s={[2.2, 2.6, 0.1]} c="#7e8a90" /><Box p={[0, 0.5, 0.6]} s={[2.4, 1.0, 1.2]} c="#5a5a5a" /></group>)}</group>;
    case "deposito": return <group><Cyl p={[e.x, 1.6, e.z]} r={1.4} h={3.2} c={e.c ?? "#e9ecee"} /><Cyl p={[e.x, 3.25, e.z]} r={1.45} h={0.1} c={C.metalDark} /></group>;
    case "marquesina": return <group><Box p={[e.x, 3.0, e.z]} s={[e.w, 0.2, 3]} c="#ffffff" />{[-1, 1].map((s) => <Cyl key={s} p={[e.x + s * (e.w / 2 - 0.3), 1.5, e.z + 1.2]} r={0.1} h={3} c="#9aa6ad" />)}</group>;
    case "piscina": return <group><Box p={[e.x, 0.12, e.z]} s={[4.2, 0.06, 2.4]} c="#f1ece2" cast={false} /><Box p={[e.x, 0.15, e.z]} s={[3.8, 0.02, 2.0]} c="#5cc3e6" e={0.15} cast={false} /></group>;
  }
};

const BodyView: React.FC<{ b: Body; isMain: boolean; work: Work; lit: boolean; newFrames: boolean }> = ({ b, isMain, work, lit, newFrames }) => {
  const lid = isMain && work.kind === "aislamiento" ? work.lid : 0;
  const nf = isMain && newFrames;
  const pop = nf ? 1 + 0.03 * Math.sin(clamp01((work.k - 0.5) * 4) * Math.PI) : 1;
  const mats = useMemo(() => {
    const mk = (m: THREE.Texture) => new THREE.MeshStandardMaterial({ map: m, roughness: 0.85, emissive: lit ? "#ffd27a" : "#000000", emissiveMap: lit ? m : null, emissiveIntensity: lit ? 0.35 : 0 });
    const front = faceTex(b, b.w, lit, nf), side = faceTex(b, b.d, lit, nf);
    return [mk(side), mk(side), new THREE.MeshStandardMaterial({ color: b.roof.color }), new THREE.MeshStandardMaterial({ color: "#777" }), mk(front), mk(front)];
  }, [b, lit, nf]);
  return (
    <group position={[b.x ?? 0, 0.1, b.z ?? 0]}>
      <mesh position={[0, b.h / 2, 0]} material={mats} scale={pop} castShadow receiveShadow><boxGeometry args={[b.w, b.h, b.d]} /></mesh>
      {b.band && !b.corrugated && <Box p={[0, 0.5, 0]} s={[b.w + 0.04, 1.0, b.d + 0.04]} c={b.band} />}
      {isMain && work.kind === "aislamiento" && work.lid > 0.02 && <Attic b={b} k={work.k} />}
      {isMain && work.kind === "fachada" && work.k > 0 && <Box p={[0, (b.h * easeIO(work.k)) / 2, b.d / 2 + 0.12]} s={[b.w + 0.24, b.h * easeIO(work.k), 0.22]} c={C.paper} />}
      {b.roof.type === "gable" && <GableRoof b={b} lid={lid} />}
      {b.roof.type === "flat" && <FlatRoof b={b} lid={lid} />}
      {b.roof.type === "saw" && <SawRoof b={b} lid={lid} />}
      {isMain && work.kind === "bomba" && work.k > 0 && (
        <group position={[b.w / 2 + 1.1, 0, 0.5]} scale={easeIO(work.k)}>
          <Box p={[0, 0.15, 0]} s={[1.3, 0.3, 2.0]} c={C.concrete} />
          <Box p={[0, 1.0, 0]} s={[0.8, 1.2, 1.6]} c="#eef1f3" />
          <group position={[0.41, 1.0, 0.2]} rotation={[0, Math.PI / 2, 0]}><Cyl p={[0, 0, 0]} r={0.42} h={0.03} c="#9aa6ad" rot={[Math.PI / 2, 0, 0]} /><group position={[0, 0, 0.03]}><Fan t={work.t} r={0.38} /></group></group>
        </group>
      )}
      {isMain && work.kind === "bacs" && work.k > 0 && (
        <group>{[-1, 0, 1].map((s) => <Ball key={s} p={[s * b.w * 0.3, b.h + 0.6, b.d / 2 - 0.5]} r={0.18} c={Math.floor(work.t * 3 + s) % 2 ? C.green : C.bulb} />)}</group>
      )}
    </group>
  );
};

/* ---------------- Bâtiment complet ---------------- */
export const Building: React.FC<{ spec: BuildingSpec; work: Work; lightsOn: boolean }> = ({ spec, work, lightsOn }) => {
  const lit = lightsOn || (work.kind === "led" && work.k > 0.3);
  const newFrames = work.kind === "ventanas" && work.k > 0.5;
  const mainIdx = Math.max(0, spec.bodies.findIndex((b) => b.main));
  const top = Math.max(...spec.bodies.map((b) => b.h));
  return (
    <group>
      {spec.bodies.map((b, i) => <BodyView key={i} b={b} isMain={i === mainIdx} work={work} lit={lit} newFrames={newFrames} />)}
      {spec.extras.map((e, i) => <ExtraView key={i} e={e} top={top} t={work.t} lit={lit} />)}
    </group>
  );
};

/** Encombrement global (pour le cadrage caméra et la taille du terrain). */
export const extent = (spec: BuildingSpec) => {
  const xs = spec.bodies.flatMap((b) => [(b.x ?? 0) - b.w / 2, (b.x ?? 0) + b.w / 2]);
  const zs = spec.bodies.flatMap((b) => [(b.z ?? 0) - b.d / 2, (b.z ?? 0) + b.d / 2]);
  const main = spec.bodies.find((b) => b.main) ?? spec.bodies[0];
  return { w: Math.max(...xs) - Math.min(...xs), d: Math.max(...zs) - Math.min(...zs), h: Math.max(...spec.bodies.map((b) => b.h + (b.roof.type === "gable" ? (b.d / 2) * Math.tan(b.roof.pitch ?? 0.55) : 0))), main };
};
