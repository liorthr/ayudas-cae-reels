import React from "react";
import { Building, extent, type Work } from "../buildings/Building";
import { CATALOG, type BuildingType } from "../buildings/catalog";
import { Nave3D } from "../sets/Nave3D";
import { Ground, Vegetation, Clouds, Rain } from "./World";
import { SKY, type SkyName } from "./sky";
import type { GroundKind } from "./tex";
import type { V3 } from "../prims";

/** Une scène = bâtiment (type + variante 0..4) + ciel/météo + sol + graine (végétation, nuages). */
export type SceneSpec = { building: BuildingType; variant: number; sky: SkyName; ground: GroundKind; seed: number };

export const specOf = (s: SceneSpec) => CATALOG[s.building][s.variant % 5];
const isNave = (s: SceneSpec) => s.building === "fabrica" && s.variant % 5 === 0;

export const layout = (s: SceneSpec) => {
  const ext = isNave(s) ? { w: 13, d: 8, h: 6.3, main: { x: 0, z: -2.2, w: 13, d: 8, h: 4.6 } } : extent(specOf(s));
  const hx = Math.max(12, ext.w / 2 + 5);
  const z0 = -(ext.d / 2 + 5), z1 = Math.max(ext.d / 2 + 9, 12);
  return { ext, hx, z0, z1, main: { x: ext.main.x ?? 0, z: ext.main.z ?? 0, w: ext.main.w, d: ext.main.d, h: ext.main.h } };
};

export const WorldScene: React.FC<{ scene: SceneSpec; work: Work; t: number }> = ({ scene, work, t }) => {
  const sky = SKY[scene.sky];
  const { ext, hx, z0, z1 } = layout(scene);
  return (
    <>
      <fog attach="fog" args={[sky.fog, sky.fogNear, sky.fogFar]} />
      <hemisphereLight args={[sky.hemi[0], sky.hemi[1], sky.hemi[2]]} />
      <ambientLight intensity={sky.ambient} />
      <directionalLight position={sky.sun.pos} color={sky.sun.color} intensity={sky.sun.intensity} castShadow shadow-radius={5}
        shadow-mapSize-width={1024} shadow-mapSize-height={1024} shadow-camera-left={-20} shadow-camera-right={20}
        shadow-camera-top={20} shadow-camera-bottom={-20} shadow-camera-far={80} shadow-bias={-0.0004} />
      <Ground kind={scene.ground} hx={hx} z0={z0} z1={z1} />
      <Vegetation kind={scene.ground} hx={hx} z0={z0} z1={z1} bw={ext.w} bd={ext.d} seed={scene.seed} lightsOn={sky.lightsOn} />
      {sky.clouds > 0 && <Clouds n={sky.clouds} color={sky.cloudColor} t={t} seed={scene.seed} />}
      {sky.rain && <Rain t={t} />}
      {isNave(scene)
        ? <Nave3D bare lamps={work.kind === "led" ? work.k : sky.lightsOn ? 1 : 0} t={t} />
        : <Building spec={specOf(scene)} work={work} lightsOn={sky.lightsOn} />}
    </>
  );
};

/* ---------------- Cadrage caméra calculé d'après la taille du décor (vidéo verticale, fov 40°) ---------------- */
export type Shot = { pos: V3; look: V3 };
const TAN_H = Math.tan((20 * Math.PI) / 180) * (1080 / 1920), TAN_V = Math.tan((20 * Math.PI) / 180);
const shot = (dir: V3, fitW: number, fitH: number, look: V3): Shot => {
  const n = Math.hypot(...dir), D = Math.max(fitW / 2 / TAN_H, fitH / 2 / TAN_V);
  return { pos: [look[0] + (dir[0] / n) * D, look[1] + (dir[1] / n) * D, look[2] + (dir[2] / n) * D], look };
};

export const sceneShots = (s: SceneSpec): Record<string, Shot> => {
  const { ext, hx, main } = layout(s);
  const h = ext.h, mx = main.x, mz = main.z;
  if (isNave(s)) {
    return {
      large: shot([0.45, 0.4, 1], 2 * hx * 0.8, 10, [0, 2.4, -1]),
      fachada: shot([0.1, 0.12, 1], 13, 8, [0, 2.6, -2.6]),
      lado: shot([-1, 0.45, 1], 18, 9, [0, 2.2, -2]),
      obra: shot([-0.2, 0.05, 1], 9, 6, [-1.5, 3.2, -3.5]),
      fin: shot([0.6, 0.55, 1], 2 * hx * 0.85, 12, [0, 2.6, -1]),
    };
  }
  return {
    large: shot([0.45, 0.42, 1], 2 * hx * 0.8, h * 1.5, [0, h * 0.4, 0]),
    fachada: shot([0.12, 0.32, 1], ext.w + 2.5, h * 1.3, [0, h * 0.3, ext.d / 4]),
    lado: shot([-1, 0.45, 0.85], Math.max(ext.w, ext.d) + 5, h * 1.35, [0, h * 0.4, 0]),
    tejado: shot([0.25, 1.15, 0.85], main.w + 4, main.d + 4, [mx, main.h + 0.6, mz]),
    bomba: shot([1, 0.35, 0.7], 7, 5, [mx + main.w / 2 + 1, 1.2, mz + 0.5]),
    fin: shot([0.7, 0.55, 1], 2 * hx * 0.85, h * 1.5, [0, h * 0.42, 0]),
  };
};
/** Plan utilisé pendant l'exemple selon le chantier montré. */
export const workShot = (kind: Work["kind"], s: SceneSpec) =>
  isNave(s) ? "obra" : kind === "aislamiento" || kind === "bacs" ? "tejado" : kind === "bomba" ? "bomba" : "fachada";
