import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig, spring } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { WorldScene, sceneShots, workShot, type SceneSpec, type Shot } from "./three/world/Scene";
import { SkyBackdrop } from "./stills/SceneStill";
import type { Work, WorkKind } from "./three/buildings/Building";
import { clamp01, easeIO, easeOutBack, type V3 } from "./three/prims";
import { Mascot, type MascotPose } from "./mascot/Mascot";
import { paper } from "./paper/html";
import { C } from "./paper/Paper";
import { fontFamily } from "./font";
import { RENDER_DPR } from "./stills/Preview3D";

/**
 * Épisode complet (45-65 s) : décor 3D continu (bâtiment, ciel, sol tirés par histoire) + Toño papier 2D,
 * cartes papier qui se déplient sur les mots déclencheurs, sous-titres mot à mot, CTA figé en fin.
 * Toutes les positions temporelles viennent de scripts/build-story-props.ts (horodatages réels de la voix).
 */
export type Beat = "hook" | "problema" | "regla" | "ejemplo" | "conclusion";
export type CardSpec =
  | { kind: "rule"; at: number; top?: string; big: string; small?: string }
  | { kind: "cifra"; at: number; big: string; small?: string; source?: string }
  | { kind: "checklist"; at: number; title?: string; items: { label: string; at: number }[] };
export type StoryProps = {
  id: string;
  audience: "pro" | "particular";
  ficha: string;
  scene: SceneSpec;
  work: { kind: WorkKind; at: number; segEnd: number } | null;
  segments: { beat: Beat; mascot: MascotPose; start: number; end: number; cards: CardSpec[] }[];
  words: { text: string; start: number; end: number }[];
  audioSrc: string;
  cta: { id: string; kind: "comment" | "site"; start: number; end: number; key: number; marks?: Record<string, number> };
  ctaWords: { start: number; end: number }[];
  totalDuration: number;
};

const CameraRig: React.FC<{ pos: V3; look: V3 }> = ({ pos, look }) => {
  const { camera } = useThree();
  camera.position.set(...pos);
  camera.lookAt(...look);
  return null;
};
const lerp3 = (a: number[], b: number[], k: number) => a.map((v, i) => v + (b[i] - v) * k) as V3;
const BEAT_SHOT: Record<Beat, string> = { hook: "large", problema: "fachada", regla: "lado", ejemplo: "large", conclusion: "fin" };

/** Taille du gros texte d'une carte : une ligne si possible, sinon deux lignes. */
const fit = (s: string, max = 110, width = 700) => {
  const one = width / (0.5 * s.length);
  return one >= 74 ? { fontSize: Math.min(max, one), whiteSpace: "nowrap" as const } : { fontSize: 78, whiteSpace: "normal" as const };
};

const Tag: React.FC<{ children: React.ReactNode; color?: string }> = ({ children, color = C.bulb }) => (
  <div style={{ position: "absolute", top: -32, left: 40, ...paper(color), padding: "2px 22px", borderRadius: 10, fontSize: 36, fontWeight: 800, color: C.ink, whiteSpace: "nowrap" }}>{children}</div>
);
const Tick: React.FC<{ on: number }> = ({ on }) => (
  <div style={{ width: 62, height: 62, flex: "none", borderRadius: 14, ...paper(on > 0 ? C.green : C.white), display: "grid", placeItems: "center" }}>
    {on > 0 && <svg width={44} height={44} viewBox="0 0 44 44" style={{ transform: `scale(${easeOutBack(on)})` }}><path d="M8 23 L18 33 L36 11" fill="none" stroke={C.white} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" /></svg>}
  </div>
);

const Card: React.FC<{ card: CardSpec; t: number; show: number; tilt: number }> = ({ card, t, show, tilt }) => {
  const fold = easeOutBack(show);
  let body: React.ReactNode;
  if (card.kind === "rule") {
    body = (<>
      {card.top && <Tag>{card.top}</Tag>}
      <div style={{ ...fit(card.big), fontWeight: 800, color: C.greenDark, lineHeight: 1.02, marginTop: 6 }}>{card.big}</div>
      {card.small && <div style={{ fontSize: 48, fontWeight: 700, color: C.ink, marginTop: 10, lineHeight: 1.1 }}>{card.small}</div>}
    </>);
  } else if (card.kind === "cifra") {
    body = (<>
      <Tag>CIFRA</Tag>
      <div style={{ ...fit(card.big, 116), fontWeight: 800, color: C.greenDark, lineHeight: 1.05 }}>{card.big}</div>
      {card.small && <div style={{ fontSize: 50, fontWeight: 700, color: C.ink, marginTop: 8 }}>{card.small}</div>}
      {card.source && <div style={{ fontSize: 30, fontWeight: 600, color: "#6b5a44", marginTop: 12 }}>Fuente: {card.source}</div>}
    </>);
  } else {
    body = (<>
      <Tag color={C.greenLight}>{card.title ?? "Paso a paso"}</Tag>
      <div style={{ display: "flex", flexDirection: "column", gap: 18, marginTop: 10, textAlign: "left" }}>
        {card.items.map((it, j) => {
          const on = clamp01((t - it.at) / 0.3);
          return (
            <div key={j} style={{ display: "flex", alignItems: "center", gap: 24, opacity: 0.55 + 0.45 * Math.min(1, on * 2) }}>
              <Tick on={on} />
              <div style={{ fontSize: 58, fontWeight: 800, color: C.ink, lineHeight: 1.05 }}>{it.label}</div>
            </div>
          );
        })}
      </div>
    </>);
  }
  return (
    <div style={{ position: "absolute", left: 130, top: 280, width: 820, perspective: 1400 }}>
      <div style={{ ...paper(C.paper, "grain", 2.5), position: "relative", borderRadius: 24, padding: "40px 44px 30px", textAlign: "center", transformOrigin: "50% 0%", transform: `rotateX(${(1 - fold) * -95}deg) rotate(${tilt}deg)`, opacity: Math.min(1, show * 3) }}>
        {body}
      </div>
    </div>
  );
};

/* ---------------- CTA ---------------- */
const CtaComment: React.FC<{ t: number; frame: number; fps: number; cta: StoryProps["cta"] }> = ({ t, frame, fps, cta }) => {
  const enter = spring({ frame: frame - Math.round(cta.start * fps), fps, config: { damping: 14 } });
  const big = spring({ frame: frame - Math.round((cta.key - 0.08) * fps), fps, config: { damping: 9, mass: 0.6 } });
  const tail = clamp01((t - cta.key - 0.6) / 0.4);
  const free = spring({ frame: frame - Math.round((cta.end - 1.5) * fps), fps, config: { damping: 12 } });
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: 250, display: "flex", flexDirection: "column", alignItems: "center" }}>
      <div style={{ ...paper(C.white, "grain", 2), borderRadius: 30, padding: "8px 46px", fontSize: 84, fontWeight: 800, color: C.ink, transform: `scale(${enter}) rotate(-3deg)` }}>Comenta</div>
      <div style={{ marginTop: 26, ...paper(C.green, "grain", 3), borderRadius: 30, padding: "4px 56px", fontSize: 190, fontWeight: 800, color: C.white, letterSpacing: 4, lineHeight: 1.15, transform: `scale(${big}) rotate(2deg)` }}>AYUDAS</div>
      <div style={{ marginTop: 26, ...paper(C.bulb, "grain", 2), borderRadius: 18, padding: "4px 34px", fontSize: 58, fontWeight: 800, color: C.ink, opacity: tail, transform: `translateY(${(1 - tail) * 30}px) rotate(-1.5deg)` }}>y te lo mando por privado</div>
      <div style={{ marginTop: 22, ...paper(C.paper, "grain", 1.5), borderRadius: 16, padding: "2px 28px", fontSize: 46, fontWeight: 800, color: C.greenDark, transform: `scale(${free})` }}>Estudio gratuito</div>
    </div>
  );
};
const CtaSite: React.FC<{ t: number; frame: number; fps: number; cta: StoryProps["cta"] }> = ({ frame, fps, cta }) => {
  const m = cta.marks ?? {};
  const enter = spring({ frame: frame - Math.round(cta.start * fps), fps, config: { damping: 14 } });
  const parts: [string, number][] = [["ayudas", m.site_ayudas], ["-", m.site_guion], ["cae", m.site_cae], [".es", m.site_es]];
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: 300, display: "flex", flexDirection: "column", alignItems: "center" }}>
      <div style={{ ...paper(C.white, "grain", 2), borderRadius: 30, padding: "8px 46px", fontSize: 72, fontWeight: 800, color: C.ink, transform: `scale(${enter}) rotate(-3deg)` }}>Más información</div>
      <div style={{ marginTop: 34, ...paper(C.green, "grain", 3), borderRadius: 30, padding: "6px 40px", display: "flex", fontSize: 138, fontWeight: 800, color: C.white, lineHeight: 1.15, transform: "rotate(1.5deg)" }}>
        {parts.map(([s, at], i) => {
          const k = spring({ frame: frame - Math.round(((at ?? cta.start) - 0.05) * fps), fps, config: { damping: 10, mass: 0.5 } });
          return <span key={i} style={{ display: "inline-block", transform: `translateY(${(1 - k) * 60}px) scale(${0.4 + 0.6 * k})`, opacity: Math.min(1, k * 2) }}>{s}</span>;
        })}
      </div>
    </div>
  );
};

/* ---------------- Composition ---------------- */
export const StoryVideo: React.FC<StoryProps> = (props) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const { segments, words, cta, scene } = props;
  const inCta = t >= cta.start;

  // Chantier (déclenché par le mot prononcé)
  const w0 = props.work;
  const work: Work = { kind: w0?.kind ?? "ninguna", k: 0, lid: 0, t };
  if (w0) {
    if (w0.kind === "aislamiento") {
      const down = Math.max(w0.at + 5, w0.segEnd - 1.2);
      work.lid = easeIO(clamp01((t - w0.at + 0.3) / 1.2)) * (1 - easeIO(clamp01((t - down) / 1.0)));
      work.k = clamp01((t - w0.at - 0.6) / 4);
    } else work.k = clamp01((t - w0.at) / 2.8);
  }

  // Caméra : un plan continu, transitions douces à chaque étape (plan de chantier pendant l'exemple)
  const shots = sceneShots(scene);
  const workBeat = w0 ? segments.find((s) => s.end === w0.segEnd)?.beat : undefined;
  const shotOf = (b: Beat): Shot => (b === workBeat ? shots[workShot(w0!.kind, scene)] : shots[BEAT_SHOT[b]]) ?? shots.large;
  const timeline = segments.map((s) => ({ t: s.beat === "hook" ? 0 : s.start - 0.3, shot: shotOf(s.beat) }));
  let i = 0;
  timeline.forEach((kf, j) => { if (t >= kf.t) i = j; });
  const prev = timeline[Math.max(0, i - 1)].shot, cur = timeline[i].shot;
  const k = i === 0 ? 1 : easeIO(clamp01((t - timeline[i].t) / 1.6));
  const side = scene.seed % 2 ? 1 : -1;
  const drift = Math.sin(t * 0.3 + scene.seed) * 0.8;
  const intro = 1 - easeIO(clamp01(t / 3));
  const camPos = lerp3(prev.pos, cur.pos, k).map((v, j) => v + (j === 0 ? drift + intro * 6 * side : 0) + (j === 2 ? intro * 7 : 0) + (j === 1 ? intro * 2.5 : 0)) as V3;
  const camLook = lerp3(prev.look, cur.look, k);

  // Segment courant, mot courant, bouche
  const seg = [...segments].reverse().find((s) => t >= s.start) ?? segments[0];
  const w = inCta ? undefined : [...words].reverse().find((x) => t >= x.start);
  const wIdx = w ? words.indexOf(w) : 0;
  const pop = w ? spring({ frame: frame - Math.round(w.start * fps), fps, config: { damping: 12, mass: 0.4 } }) : 0;
  const speaking = [...words, ...props.ctaWords].some((x) => t >= x.start && t < x.end + 0.04);
  const mouth = speaking ? 0.25 + 0.75 * Math.abs(Math.sin(t * Math.PI * 7)) : 0;
  const blink = frame % 96 < 3 ? 1 : 0;
  const bob = Math.sin(t * Math.PI * 1.4) * 4;

  // Carte active : la dernière dont le mot est passé dans le segment courant
  const card = inCta ? undefined : [...seg.cards].reverse().find((c) => t >= c.at - 0.15);
  const cardIdx = card ? seg.cards.indexOf(card) : -1;
  const show = card ? clamp01((t - card.at + 0.15) / 0.5) * clamp01((seg.end - 0.1 - t) / 0.35) : 0;

  // Toño : côté selon la graine ; au centre pendant le CTA
  const tonoLeft = side > 0;
  const enterX = (1 - easeIO(clamp01(t / 0.8))) * (tonoLeft ? -500 : 500);
  const ctaK = easeIO(clamp01((t - cta.start) / 0.6));
  const tonoX = (tonoLeft ? 20 : 1080 - 20 - (540 * 400) / 640) * (1 - ctaK) + (540 - (600 * 400) / 640 / 2) * ctaK;
  const pose: MascotPose = inCta ? "pouce" : seg.mascot;

  return (
    <AbsoluteFill style={{ fontFamily }}>
      <Audio src={staticFile(props.audioSrc)} />
      <SkyBackdrop sky={scene.sky} />
      <ThreeCanvas width={width} height={height} shadows="soft" dpr={RENDER_DPR} gl={{ alpha: true }} camera={{ fov: 40, position: camPos, near: 0.1, far: 220 }}>
        <CameraRig pos={camPos} look={camLook} />
        <WorldScene scene={scene} work={work} t={t} />
      </ThreeCanvas>

      {/* Pastille de marque */}
      <div style={{ position: "absolute", left: 54, top: 140, ...paper(C.green), color: C.white, padding: "6px 26px", borderRadius: 14, fontSize: 44, fontWeight: 800, transform: "rotate(-3deg)" }}>ayudas-cae.es</div>

      {card && show > 0 && <Card key={`${seg.beat}-${cardIdx}`} card={card} t={t} show={show} tilt={cardIdx % 2 ? -1.5 : 1.5} />}

      {/* Sous-titre : un mot à la fois, bande de papier jaune */}
      {w && (
        <div style={{ position: "absolute", left: 0, right: 0, top: 1010, display: "flex", justifyContent: "center" }}>
          <div style={{ ...paper(C.bulb, "grain", 2), padding: "0 40px", borderRadius: 16, fontSize: w.text.length > 11 ? 112 : 136, fontWeight: 800, color: C.ink, transform: `rotate(${wIdx % 2 ? 2 : -2}deg) scale(${0.82 + 0.18 * pop})`, lineHeight: 1.25, whiteSpace: "nowrap" }}>
            {w.text}
          </div>
        </div>
      )}

      {inCta && (cta.kind === "comment" ? <CtaComment t={t} frame={frame} fps={fps} cta={cta} /> : <CtaSite t={t} frame={frame} fps={fps} cta={cta} />)}

      {/* Toño (papier 2D) devant le décor */}
      <div style={{ position: "absolute", left: tonoX, top: 1180 + bob - ctaK * 40, transform: `translateX(${enterX}px)` }}>
        <Mascot variant="A" pose={pose} mouth={mouth} blink={blink} glow={inCta ? 1 : work.k} size={540 + 60 * ctaK} flip={!tonoLeft && !inCta} />
      </div>
    </AbsoluteFill>
  );
};
