import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, spring } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { Nave3D, NAVE_SHOTS } from "../three/sets/Nave3D";
import { clamp01, easeIO, easeOutBack, type V3 } from "../three/prims";
import { Mascot, type MascotPose } from "../mascot/Mascot";
import { paper } from "../paper/html";
import { C } from "../paper/Paper";
import { fontFamily } from "../font";

/** Résolution interne de la 3D (GL logiciel sur GitHub) : 0,7 comme permizy. */
export const RENDER_DPR = 0.7;

const CameraRig: React.FC<{ pos: V3; look: V3 }> = ({ pos, look }) => {
  const { camera } = useThree();
  camera.position.set(...pos);
  camera.lookAt(...look);
  return null;
};
const lerp3 = (a: number[], b: number[], k: number) => a.map((v, i) => v + (b[i] - v) * k) as V3;

/** Aperçu de 10 s : décor 3D + caméra continue + Toño (papier 2D) + carte pop-up + sous-titres mot à mot. Sans voix. */
const TIMELINE: { t: number; shot: keyof typeof NAVE_SHOTS }[] = [
  { t: 0, shot: "large" }, { t: 2.2, shot: "interieur" }, { t: 4.6, shot: "led" }, { t: 7.2, shot: "cote" },
];
const WORDS = "¿Tu nave gasta luz día y noche? Cambiar a LED puede generar CAE: 1 CAE es 1 kWh ahorrado.".split(" ");

export const Preview3D: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;

  let i = 0;
  TIMELINE.forEach((kf, j) => { if (t >= kf.t) i = j; });
  const prev = NAVE_SHOTS[TIMELINE[Math.max(0, i - 1)].shot], cur = NAVE_SHOTS[TIMELINE[i].shot];
  const k = i === 0 ? 1 : easeIO(clamp01((t - TIMELINE[i].t) / 1.8));
  const intro = 1 - easeIO(clamp01(t / 2.2));
  const drift = Math.sin(t * 0.4) * 0.6;
  const camPos = lerp3(prev.pos, cur.pos, k).map((v, j) => v + (j === 0 ? drift : 0) + (j === 2 ? intro * 6 : 0) + (j === 1 ? intro * 2 : 0)) as V3;
  const camLook = lerp3(prev.look, cur.look, k);
  const lamps = clamp01((t - 3.0) / 2.4);

  const wi = Math.min(WORDS.length - 1, Math.floor(t / (9.2 / WORDS.length)));
  const wStart = (wi * 9.2) / WORDS.length;
  const pop = spring({ frame: frame - Math.round(wStart * fps), fps, config: { damping: 12, mass: 0.4 } });
  const speaking = (t % 9.2) / (9.2 / WORDS.length) % 1 < 0.8;
  const mouth = speaking ? 0.25 + 0.75 * Math.abs(Math.sin(t * Math.PI * 7)) : 0;
  const pose: MascotPose = t < 2.2 ? "pointe" : t < 5.5 ? "explique" : t < 8 ? "tient-carte" : "pouce";
  const blink = frame % 90 < 3 ? 1 : 0;
  const card = clamp01((t - 5.6) / 0.5);
  const bob = Math.sin(t * Math.PI * 1.4) * 4;

  return (
    <AbsoluteFill style={{ fontFamily, background: `linear-gradient(180deg, #8cc8ee 0%, #cfe8f7 55%, #eef6fb 100%)` }}>
      <ThreeCanvas width={width} height={height} shadows="soft" dpr={RENDER_DPR} gl={{ alpha: true }} camera={{ fov: 40, position: camPos, near: 0.1, far: 200 }}>
        <CameraRig pos={camPos} look={camLook} />
        <fog attach="fog" args={["#dcedf8", 40, 100]} />
        <hemisphereLight args={["#eaf6ff", "#6b5a44", 0.9]} />
        <ambientLight intensity={0.15 + lamps * 0.25} color="#fff1c0" />
        <directionalLight position={[10, 16, 12]} color="#fff3df" intensity={2.3} castShadow shadow-radius={5}
          shadow-mapSize-width={1024} shadow-mapSize-height={1024} shadow-camera-left={-16} shadow-camera-right={16}
          shadow-camera-top={16} shadow-camera-bottom={-16} shadow-bias={-0.0004} />
        <Nave3D lamps={lamps} t={t} />
      </ThreeCanvas>

      {/* Pastille de marque */}
      <div style={{ position: "absolute", left: 54, top: 150, ...paper(C.green), color: C.white, padding: "8px 26px", borderRadius: 14, fontSize: 46, fontWeight: 800, transform: "rotate(-3deg)" }}>ayudas-cae.es</div>

      {/* Carte « cifra » qui se déplie (pop-up) */}
      {card > 0 && (
        <div style={{ position: "absolute", left: 150, top: 270, width: 780, perspective: 1400 }}>
          <div style={{ ...paper(C.paper, "grain", 2.5), borderRadius: 24, padding: "34px 40px 26px", textAlign: "center", transformOrigin: "50% 0%", transform: `rotateX(${(1 - easeOutBack(card)) * -95}deg) rotate(1.5deg)` }}>
            <div style={{ position: "absolute", top: -30, left: 40, ...paper(C.bulb), padding: "2px 22px", borderRadius: 10, fontSize: 36, fontWeight: 800, color: C.ink }}>CIFRA</div>
            <div style={{ fontSize: 116, fontWeight: 800, color: C.greenDark, lineHeight: 1.05, whiteSpace: "nowrap" }}>1 CAE = 1 kWh</div>
            <div style={{ fontSize: 50, fontWeight: 700, color: C.ink, marginTop: 8 }}>de energía final ahorrada</div>
            <div style={{ fontSize: 28, fontWeight: 600, color: "#6b5a44", marginTop: 12 }}>Fuente: Real Decreto 36/2023 (BOE)</div>
          </div>
        </div>
      )}

      {/* Sous-titre : un mot à la fois, bande de papier jaune */}
      <div style={{ position: "absolute", left: 0, right: 0, top: 1010, display: "flex", justifyContent: "center" }}>
        <div style={{ ...paper(C.bulb, "grain", 2), padding: "0 40px", borderRadius: 16, fontSize: 140, fontWeight: 800, color: C.ink, transform: `rotate(${wi % 2 ? 2 : -2}deg) scale(${0.82 + 0.18 * pop})`, lineHeight: 1.25 }}>
          {WORDS[wi].replace(/[.,:;]+$/, "")}
        </div>
      </div>

      {/* Toño (papier 2D) devant le décor 3D */}
      <div style={{ position: "absolute", left: 30, top: 1150 + bob, transform: `translateX(${(1 - easeIO(clamp01(t / 0.8))) * -500}px)` }}>
        <Mascot variant="A" pose={pose} mouth={mouth} blink={blink} glow={lamps} size={560} />
      </div>
    </AbsoluteFill>
  );
};
