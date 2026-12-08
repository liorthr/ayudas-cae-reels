/** Visuels des comptes (photo de profil, bannières Facebook et YouTube). Aucun logo officiel. */
import React from "react";
import { AbsoluteFill } from "remotion";
import { Mascot } from "../mascot/Mascot";
import { paper } from "../paper/html";
import { C } from "../paper/Paper";
import { fontFamily } from "../font";

const Bg: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 40%, ${C.skyLight} 0%, ${C.sky} 100%)`, fontFamily }}>{children}</AbsoluteFill>
);

/** Photo de profil 1080×1080 : Toño dans un disque vert (lisible une fois rognée en cercle). */
export const ProfilePic: React.FC = () => (
  <Bg>
    <div style={{ position: "absolute", left: 90, top: 90, width: 900, height: 900, borderRadius: "50%", ...paper(C.green, "grain", 2), overflow: "hidden" }}>
      <div style={{ position: "absolute", left: 450 - (1150 * 400) / 640 / 2, top: 95 }}>
        <Mascot variant="A" pose="pouce" mouth={0.4} glow={1} size={1150} />
      </div>
    </div>
  </Bg>
);

/** Bannière : texte dans la zone centrale, sûre sur ordinateur et sur mobile. */
const Banner: React.FC<{ w: number; h: number; safeW: number; safeH: number; scale: number }> = ({ w, h, safeW, safeH, scale }) => (
  <Bg>
    <div style={{ position: "absolute", left: (w - safeW) / 2, top: (h - safeH) / 2, width: safeW, height: safeH, display: "flex", alignItems: "center", gap: 30 * scale }}>
      <div style={{ flex: "0 0 auto", height: safeH, display: "flex", alignItems: "flex-end" }}>
        <Mascot variant="A" pose="explique" mouth={0.5} glow={1} size={safeH * 0.98} />
      </div>
      <div style={{ flex: 1, color: C.ink }}>
        <div style={{ display: "inline-block", ...paper(C.white, "grain", 1.2), borderRadius: 22 * scale, padding: `${10 * scale}px ${22 * scale}px`, fontSize: 52 * scale, fontWeight: 800, lineHeight: 1.08 }}>
          Valoriza el ahorro energético de tus obras con los <span style={{ color: C.greenDark }}>CAE</span>
        </div>
        <div style={{ marginTop: 14 * scale, display: "inline-block", ...paper(C.bulb, "kraft", 1), borderRadius: 16 * scale, padding: `${6 * scale}px ${18 * scale}px`, fontSize: 40 * scale, fontWeight: 800 }}>
          ayudas-cae.es · estudio gratuito
        </div>
        <div style={{ marginTop: 10 * scale, fontSize: 24 * scale, fontWeight: 600, opacity: 0.8 }}>Empresas, instaladores y particulares · No somos un organismo público</div>
      </div>
    </div>
  </Bg>
);

/** Facebook : 1640×856 (le mobile rogne les côtés : texte dans les 1200 px centraux). */
export const FacebookCover: React.FC = () => <Banner w={1640} h={856} safeW={1240} safeH={560} scale={1.05} />;
/** YouTube : 2560×1440, zone sûre tous écrans 1546×423. */
export const YoutubeBanner: React.FC = () => <Banner w={2560} h={1440} safeW={1546} safeH={423} scale={0.8} />;
