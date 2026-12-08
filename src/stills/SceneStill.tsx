import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { WorldScene, sceneShots, type SceneSpec } from "../three/world/Scene";
import { SKY } from "../three/world/sky";
import type { Work } from "../three/buildings/Building";
import type { V3 } from "../three/prims";
import { fontFamily } from "../font";
import { RENDER_DPR } from "./Preview3D";

const CameraRig: React.FC<{ pos: V3; look: V3 }> = ({ pos, look }) => {
  const { camera } = useThree();
  camera.position.set(...pos);
  camera.lookAt(...look);
  return null;
};

/** Fond de ciel peint (dégradé + soleil/lune) derrière le canevas 3D transparent. */
export const SkyBackdrop: React.FC<{ sky: SceneSpec["sky"] }> = ({ sky }) => {
  const s = SKY[sky];
  return (
    <AbsoluteFill style={{ background: s.bg }}>
      {s.disc && <div style={{ position: "absolute", left: `${s.disc.x}%`, top: `${s.disc.y}%`, width: s.disc.r * 2, height: s.disc.r * 2, marginLeft: -s.disc.r, marginTop: -s.disc.r, borderRadius: "50%", background: s.disc.color, boxShadow: `0 0 ${s.disc.r}px ${s.disc.r / 2}px ${s.disc.glow}` }} />}
    </AbsoluteFill>
  );
};

/** Image fixe d'une scène (planche des décors). */
export const SceneStill: React.FC<{ scene: SceneSpec; shot?: string; work?: Work; label?: string }> = ({ scene, shot = "large", work, label }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const sh = sceneShots(scene)[shot] ?? sceneShots(scene).large;
  const w: Work = work ?? { kind: "ninguna", k: 0, lid: 0, t: frame / 30 };
  return (
    <AbsoluteFill style={{ fontFamily }}>
      <SkyBackdrop sky={scene.sky} />
      <ThreeCanvas width={width} height={height} shadows="soft" dpr={RENDER_DPR} gl={{ alpha: true }} camera={{ fov: 40, position: sh.pos, near: 0.1, far: 220 }}>
        <CameraRig pos={sh.pos} look={sh.look} />
        <WorldScene scene={scene} work={w} t={frame / 30 + 3} />
      </ThreeCanvas>
      {label && <div style={{ position: "absolute", left: 30, right: 30, bottom: 40, fontSize: 52, fontWeight: 800, color: "#fff", WebkitTextStroke: "8px #2a2622", paintOrder: "stroke fill", textAlign: "center", lineHeight: 1.05 }}>{label}</div>}
    </AbsoluteFill>
  );
};
