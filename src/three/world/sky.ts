/**
 * Ciels et météo : chaque vidéo reçoit un préréglage différent du précédent.
 * `bg` = dégradé CSS derrière le canevas 3D (transparent), `fog` = brume 3D accordée au ciel,
 * lumières (soleil, ciel, sol), nuages (nombre, couleur), pluie, soleil/lune peints dans le ciel.
 */
export type SkyName = "despejado" | "nubes" | "atardecer" | "amanecer" | "cubierto" | "lluvia" | "niebla" | "anochecer";
export const SKIES: SkyName[] = ["despejado", "nubes", "atardecer", "amanecer", "cubierto", "lluvia", "niebla", "anochecer"];

export type SkySpec = {
  bg: string; fog: string; fogNear: number; fogFar: number;
  sun: { color: string; intensity: number; pos: [number, number, number] };
  hemi: [string, string, number]; ambient: number;
  clouds: number; cloudColor: string; rain: boolean;
  disc?: { color: string; x: number; y: number; r: number; glow: string };
  /** Fenêtres et lampes allumées (soirée) */
  lightsOn: boolean;
};

export const SKY: Record<SkyName, SkySpec> = {
  despejado: {
    bg: "linear-gradient(180deg,#5fb0ea 0%,#a9d6f3 55%,#e6f3fb 100%)", fog: "#d6ebf8", fogNear: 45, fogFar: 120,
    sun: { color: "#fff4e0", intensity: 2.4, pos: [10, 18, 12] }, hemi: ["#eaf6ff", "#6b5a44", 0.9], ambient: 0.1,
    clouds: 3, cloudColor: "#ffffff", rain: false, disc: { color: "#ffe066", x: 80, y: 12, r: 70, glow: "rgba(255,230,120,0.45)" }, lightsOn: false,
  },
  nubes: {
    bg: "linear-gradient(180deg,#78b9e6 0%,#bcdcf2 60%,#eef5fa 100%)", fog: "#dcebf5", fogNear: 40, fogFar: 110,
    sun: { color: "#fff1dc", intensity: 2.0, pos: [-12, 16, 10] }, hemi: ["#eef6ff", "#6b5a44", 1.0], ambient: 0.15,
    clouds: 9, cloudColor: "#ffffff", rain: false, lightsOn: false,
  },
  atardecer: {
    bg: "linear-gradient(180deg,#5b5ea6 0%,#e57f6a 45%,#f8c16c 75%,#fde3b0 100%)", fog: "#f2c49a", fogNear: 35, fogFar: 100,
    sun: { color: "#ffb36b", intensity: 2.2, pos: [-16, 6, -4] }, hemi: ["#ffd9b0", "#5a4060", 0.75], ambient: 0.12,
    clouds: 5, cloudColor: "#f7b7a0", rain: false, disc: { color: "#ffcf70", x: 22, y: 62, r: 90, glow: "rgba(255,160,90,0.55)" }, lightsOn: true,
  },
  amanecer: {
    bg: "linear-gradient(180deg,#9fc3ea 0%,#f3c6d2 55%,#fde9cf 100%)", fog: "#f3dfe0", fogNear: 35, fogFar: 105,
    sun: { color: "#ffd6b0", intensity: 1.9, pos: [16, 7, 6] }, hemi: ["#fbe8f0", "#6b5a60", 0.9], ambient: 0.12,
    clouds: 6, cloudColor: "#fde3ea", rain: false, disc: { color: "#fff0c0", x: 78, y: 58, r: 75, glow: "rgba(255,210,170,0.5)" }, lightsOn: false,
  },
  cubierto: {
    bg: "linear-gradient(180deg,#9aa6b0 0%,#c3cbd1 60%,#e1e5e8 100%)", fog: "#cfd5da", fogNear: 30, fogFar: 90,
    sun: { color: "#eef2f5", intensity: 1.2, pos: [6, 20, 8] }, hemi: ["#e5eaee", "#5d5a55", 1.25], ambient: 0.2,
    clouds: 12, cloudColor: "#d9dee2", rain: false, lightsOn: false,
  },
  lluvia: {
    bg: "linear-gradient(180deg,#6f7d8a 0%,#9eabb6 60%,#c9d1d7 100%)", fog: "#aab5be", fogNear: 32, fogFar: 105,
    sun: { color: "#dfe7ee", intensity: 0.9, pos: [6, 20, 8] }, hemi: ["#d6dee5", "#4d4b48", 1.25], ambient: 0.22,
    clouds: 12, cloudColor: "#9aa5ae", rain: true, lightsOn: true,
  },
  niebla: {
    bg: "linear-gradient(180deg,#c9d4db 0%,#e3e8eb 60%,#f1f3f4 100%)", fog: "#e2e7ea", fogNear: 30, fogFar: 115,
    sun: { color: "#fff6ea", intensity: 1.3, pos: [12, 12, 10] }, hemi: ["#f2f5f7", "#6b6660", 1.2], ambient: 0.2,
    clouds: 0, cloudColor: "#ffffff", rain: false, disc: { color: "#fffaf0", x: 70, y: 18, r: 60, glow: "rgba(255,255,255,0.6)" }, lightsOn: false,
  },
  anochecer: {
    bg: "linear-gradient(180deg,#1d2a5a 0%,#3b4f8f 50%,#8a7fb0 85%,#d9a6a6 100%)", fog: "#4a5486", fogNear: 35, fogFar: 100,
    sun: { color: "#9fb2ff", intensity: 0.9, pos: [-10, 14, 10] }, hemi: ["#7f8fd0", "#2a2440", 0.9], ambient: 0.18,
    clouds: 4, cloudColor: "#6d76a8", rain: false, disc: { color: "#f4f1e0", x: 82, y: 14, r: 40, glow: "rgba(230,230,255,0.35)" }, lightsOn: true,
  },
};
