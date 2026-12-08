import React from "react";
import { AbsoluteFill } from "remotion";
import { Mascot, type MascotVariant, type MascotPose } from "../mascot/Mascot";
import { Nave } from "../scenes/Nave";
import { paper } from "../paper/html";
import { C } from "../paper/Paper";
import { fontFamily } from "../font";

const NAMES: Record<MascotVariant, [string, string]> = {
  A: ["Variante A · Toño redondo", "Chibi, grosse tête ronde, gilet jaune, ampoule épinglée qui s'allume"],
  B: ["Variante B · Toño ingeniero", "Grand, moustache, salopette bleue, compteur kWh à pince"],
  C: ["Variante C · Toño pegatina", "Contour sticker blanc, barbe kraft, ampoule porte-clés"],
};

const Bubble: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div style={{ position: "absolute", ...paper(C.white, "grain", 1.5), borderRadius: 34, padding: "22px 34px", fontSize: 46, fontWeight: 800, color: C.ink, lineHeight: 1.1, ...style }}>
    {children}
  </div>
);

/** Planche d'une variante : grande pose « explique » + 3 petites poses (articulations aux attaches parisiennes). */
export const MascotVariantStill: React.FC<{ variant: MascotVariant }> = ({ variant }) => {
  const small: MascotPose[] = ["pointe", "pouce", "surpris"];
  return (
    <AbsoluteFill style={{ ...paper(C.kraftLight, "kraft", 0), fontFamily }}>
      <div style={{ position: "absolute", left: 50, top: 46, ...paper(C.green), color: C.white, padding: "10px 30px", borderRadius: 12, fontSize: 50, fontWeight: 800, transform: "rotate(-2deg)" }}>{NAMES[variant][0]}</div>
      <div style={{ position: "absolute", left: 56, top: 140, fontSize: 32, fontWeight: 700, color: C.ink, width: 980 }}>{NAMES[variant][1]}</div>
      <div style={{ position: "absolute", left: 40, top: 230 }}>
        <Mascot variant={variant} pose="explique" mouth={0.6} glow={1} size={860} />
      </div>
      <Bubble style={{ left: 560, top: 250, width: 460 }}>¡Hola! Soy Toño, tu técnico de energía.</Bubble>
      <div style={{ position: "absolute", left: 600, top: 560, display: "flex", flexDirection: "column", gap: 6 }}>
        {small.map((p) => (
          <div key={p} style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <Mascot variant={variant} pose={p} mouth={p === "surpris" ? 0.9 : 0} glow={p === "pouce" ? 1 : 0} blink={0} size={250} />
            <div style={{ fontSize: 30, fontWeight: 700, color: C.ink }}>{p}</div>
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};

/** Comparaison côte à côte des 3 variantes. */
export const MascotCompare: React.FC = () => (
  <AbsoluteFill style={{ ...paper(C.kraftLight, "kraft", 0), fontFamily, flexDirection: "row", justifyContent: "space-around", alignItems: "flex-end", paddingBottom: 70 }}>
    {(["A", "B", "C"] as const).map((v) => (
      <div key={v} style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
        <Mascot variant={v} pose="neutre" mouth={0} glow={1} size={760} />
        <div style={{ marginTop: 18, ...paper(C.paper), padding: "8px 26px", borderRadius: 10, fontSize: 44, fontWeight: 800, color: C.ink }}>{v}</div>
      </div>
    ))}
  </AbsoluteFill>
);

/** Image fixe d'un plan de vidéo : décor « nave industrial » + Toño + carte « cifra » + sous-titre mot à mot. */
export const DecorStill: React.FC<{ variant?: MascotVariant }> = ({ variant = "A" }) => (
  <AbsoluteFill style={{ fontFamily, overflow: "hidden" }}>
    <Nave t={0.3} lamps={1} pop={1} />
    {/* Pastille de marque */}
    <div style={{ position: "absolute", left: 54, top: 150, ...paper(C.green), color: C.white, padding: "8px 26px", borderRadius: 14, fontSize: 46, fontWeight: 800, transform: "rotate(-3deg)" }}>
      ayudas-cae.es
    </div>
    {/* Carte « cifra » en pop-up */}
    <div style={{ position: "absolute", left: 150, top: 290, width: 780, ...paper(C.paper, "grain", 2.5), borderRadius: 24, padding: "34px 40px 26px", transform: "rotate(1.5deg)", textAlign: "center" }}>
      <div style={{ position: "absolute", top: -30, left: 40, ...paper(C.bulb), padding: "2px 22px", borderRadius: 10, fontSize: 36, fontWeight: 800, color: C.ink }}>CIFRA</div>
      <div style={{ fontSize: 116, fontWeight: 800, color: C.greenDark, lineHeight: 1.05, whiteSpace: "nowrap" }}>1 CAE = 1 kWh</div>
      <div style={{ fontSize: 50, fontWeight: 700, color: C.ink, marginTop: 8 }}>de energía final ahorrada</div>
      <div style={{ fontSize: 28, fontWeight: 600, color: "#6b5a44", marginTop: 12 }}>Fuente: Real Decreto 36/2023 (BOE)</div>
    </div>
    {/* Sous-titre : un mot à la fois, sur une bande de papier jaune */}
    <div style={{ position: "absolute", left: 0, right: 0, top: 1010, display: "flex", justifyContent: "center" }}>
      <div style={{ ...paper(C.bulb, "grain", 2), padding: "0 40px", borderRadius: 16, fontSize: 150, fontWeight: 800, color: C.ink, transform: "rotate(-2deg)", lineHeight: 1.25 }}>ahorrada</div>
    </div>
    <div style={{ position: "absolute", left: 30, top: 1150 }}>
      <Mascot variant={variant} pose="explique" mouth={0.55} glow={1} size={560} />
    </div>
  </AbsoluteFill>
);
