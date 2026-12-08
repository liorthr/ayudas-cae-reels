import React from "react";
import { C, P, Circ, Ell, Rect, Brad, rr, PaperDefs } from "../paper/Paper";

/**
 * Mascotte « Toño », technicien énergie en papier découpé (marionnette à attaches parisiennes).
 * Dessinée UNE FOIS ici ; on l'anime uniquement par la pose (angles des bras), `mouth` (0..1, synchro voix),
 * `blink` (0..1) et `glow` (ampoule allumée 0..1). 3 variantes proposées : A, B, C.
 * Repère : viewBox 0 0 400 640 (pieds vers y = 625).
 */
export const MASCOT_VARIANTS = ["A", "B", "C"] as const;
export type MascotVariant = (typeof MASCOT_VARIANTS)[number];

export const MASCOT_POSES = ["neutre", "explique", "pointe", "pouce", "reflechit", "surpris", "tient-carte"] as const;
export type MascotPose = (typeof MASCOT_POSES)[number];

/** Angles (degrés) : épaule puis coude, bras côté gauche de l'écran (L) et droit (R). 0 = bras le long du corps. */
const POSES: Record<MascotPose, { L: [number, number]; R: [number, number]; tilt: number; brows: number }> = {
  neutre: { L: [12, 8], R: [-12, -8], tilt: 0, brows: 0 },
  explique: { L: [20, 70], R: [-58, -40], tilt: -3, brows: 0.3 },
  pointe: { L: [14, 10], R: [-112, -6], tilt: 3, brows: 0.2 },
  pouce: { L: [14, 10], R: [-40, -110], tilt: -2, brows: 0.4 },
  reflechit: { L: [28, 130], R: [-14, -12], tilt: 6, brows: -0.6 },
  surpris: { L: [120, 40], R: [-120, -40], tilt: 0, brows: 1 },
  "tient-carte": { L: [40, 80], R: [-40, -80], tilt: 0, brows: 0.2 },
};

export type MascotProps = { variant?: MascotVariant; pose?: MascotPose; mouth?: number; blink?: number; glow?: number; size?: number; flip?: boolean };

/** Bras articulé : haut du bras (pivot épaule) + avant-bras (pivot coude) + main, avec rivets. */
const Arm: React.FC<{ sx: number; sy: number; a: number; b: number; up: number; fore: number; w: number; sleeve: string; skin: string; cuff?: string; side: 1 | -1; thumb?: boolean }> = ({ sx, sy, a, b, up, fore, w, sleeve, skin, cuff, side, thumb }) => (
  <g transform={`rotate(${a} ${sx} ${sy})`}>
    <P d={rr(sx - w / 2, sy - w / 2, w, up + w / 2, w / 2)} fill={sleeve} sh={2} />
    <g transform={`rotate(${b} ${sx} ${sy + up})`}>
      <P d={rr(sx - w * 0.42, sy + up - w * 0.42, w * 0.84, fore + w * 0.42, w * 0.42)} fill={cuff ?? skin} sh={2} />
      <Circ cx={sx} cy={sy + up + fore + 4} r={w * 0.55} fill={skin} sh={1} />
      {thumb && <P d={rr(sx - 5 + side * 2, sy + up + fore - w * 0.9, 10, w * 0.8, 5)} fill={skin} sh={1} />}
      <Brad x={sx} y={sy + up} r={6} />
    </g>
    <Brad x={sx} y={sy} r={7} />
  </g>
);

/** Ampoule épinglée (A, C) : verre + culot + halo quand elle « s'allume ». */
const Bulb: React.FC<{ x: number; y: number; s?: number; glow: number }> = ({ x, y, s = 1, glow }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    {glow > 0 && <circle cx={0} cy={-6} r={46} fill="url(#glow)" opacity={glow} />}
    <Circ cx={0} cy={-8} r={17} fill={glow > 0.3 ? C.bulbLight : "#f3ecd6"} sh={1} />
    <P d="M-7,4 L-9,-6 L9,-6 L7,4Z" fill={glow > 0.3 ? C.bulbLight : "#f3ecd6"} sh={0} />
    <path d="M-5,-10 q5,-8 10,0" stroke={C.bulbDark} strokeWidth={2.4} fill="none" strokeLinecap="round" />
    <Rect x={-8} y={3} w={16} h={11} r={2} fill="#a9a196" sh={1} />
    <path d="M-8,7h16M-8,11h16" stroke="#7d766c" strokeWidth={1.6} />
  </g>
);

/** Compteur kWh à pince (B) : boîtier crème, écran LCD vert. */
const KwhMeter: React.FC<{ x: number; y: number; glow: number }> = ({ x, y, glow }) => (
  <g transform={`translate(${x} ${y})`}>
    <Rect x={-6} y={-46} w={12} h={22} r={3} fill={C.kraftDark} tex="kraft" sh={1} />
    <Rect x={-34} y={-28} w={68} h={58} r={9} fill={C.paper} sh={2} />
    <Rect x={-26} y={-20} w={52} h={24} r={4} fill={glow > 0.3 ? "#cdeec0" : "#b9d6a8"} sh={0} tex="none" />
    <text x={0} y={-2} textAnchor="middle" fontSize={17} fontWeight={800} fill={C.greenDark} style={{ fontFamily: "Baloo2" }}>0042</text>
    <text x={0} y={22} textAnchor="middle" fontSize={14} fontWeight={800} fill={C.ink} style={{ fontFamily: "Baloo2" }}>kWh</text>
    <circle cx={22} cy={14} r={4} fill={glow > 0.3 ? C.green : C.greenDark} />
  </g>
);

/** Bouche : pièce sombre dont la hauteur suit `mouth` ; à 0, simple sourire. */
const Mouth: React.FC<{ x: number; y: number; w: number; open: number }> = ({ x, y, w, open }) => {
  const h = 4 + open * 22;
  if (open < 0.05) return <path d={`M${x - w / 2},${y} q${w / 2},${12} ${w},0`} stroke={C.ink} strokeWidth={5} fill="none" strokeLinecap="round" />;
  return (
    <g>
      <path d={`M${x - w / 2},${y} q${w / 2},${h * 2} ${w},0 q${-w / 2},${4} ${-w},0Z`} fill="#5b2a22" />
      <path d={`M${x - w / 4},${y + h * 0.75} q${w / 4},${h * 0.5} ${w / 2},0`} fill="#e07a6a" opacity={open > 0.3 ? 1 : 0} />
    </g>
  );
};

const Eye: React.FC<{ x: number; y: number; r: number; blink: number }> = ({ x, y, r, blink }) => (
  <g>
    <ellipse cx={x} cy={y} rx={r} ry={r * 1.25 * (1 - 0.9 * blink)} fill={C.ink} />
    {blink < 0.5 && <circle cx={x + r * 0.35} cy={y - r * 0.45} r={r * 0.36} fill="#fff" />}
  </g>
);

/** Casque de chantier vert (commun aux 3 variantes, proportions différentes). */
const HardHat: React.FC<{ cx: number; y: number; w: number; h: number; logo?: "bolt" | "leaf" }> = ({ cx, y, w, h, logo = "bolt" }) => (
  <g>
    <P d={`M${cx - w / 2},${y} C${cx - w / 2},${y - h * 1.25} ${cx + w / 2},${y - h * 1.25} ${cx + w / 2},${y}Z`} fill={C.green} sh={2} />
    <P d={`M${cx - 9},${y - h * 0.92} C${cx - 9},${y - h * 0.97} ${cx + 9},${y - h * 0.97} ${cx + 9},${y - h * 0.92} L${cx + 11},${y}L${cx - 11},${y}Z`} fill={C.greenDark} sh={0} />
    <P d={rr(cx - w / 2 - 18, y - 6, w + 36, 16, 8)} fill={C.green} sh={1} />
    {logo === "bolt" && <P d={`M${cx - w * 0.28},${y - h * 0.62} l-12,22 h11 l-6,18 l20,-26 h-11 l6,-14Z`} fill={C.bulb} sh={1} tex="none" />}
    {logo === "leaf" && <P d={`M${cx - w * 0.3},${y - h * 0.25} c0,-26 18,-34 34,-34 c0,18 -8,34 -34,34Z`} fill={C.bulb} sh={1} tex="none" />}
  </g>
);

/* ------------------------------------------------------------------ */
/* Variante A : « Toño redondo » — chibi, grosse tête ronde, gilet jaune haute visibilité, ampoule épinglée. */
const VariantA: React.FC<Required<Omit<MascotProps, "size" | "flip" | "variant">>> = ({ pose, mouth, blink, glow }) => {
  const p = POSES[pose];
  const skin = "#f0bf94";
  return (
    <g>
      {/* Jambes + chaussures */}
      <Rect x={156} y={470} w={38} h={120} r={14} fill={C.kraftDark} tex="kraft" sh={2} />
      <Rect x={206} y={470} w={38} h={120} r={14} fill={C.kraftDark} tex="kraft" sh={2} />
      <P d={rr(138, 580, 62, 36, 16)} fill={C.ink} sh={2} />
      <P d={rr(200, 580, 62, 36, 16)} fill={C.ink} sh={2} />
      {/* Bras arrière */}
      <Arm sx={140} sy={318} a={p.L[0]} b={p.L[1]} up={78} fore={70} w={36} sleeve={C.sky} skin={skin} side={-1} />
      {/* Torse : chemise bleu ciel + gilet jaune */}
      <P d={rr(128, 296, 144, 196, 44)} fill={C.sky} sh={2} />
      <P d={`M132,330 Q134,300 170,298 L186,300 L180,490 L150,490 Q130,488 130,460Z`} fill={C.bulb} sh={2} />
      <P d={`M268,330 Q266,300 230,298 L214,300 L220,490 L250,490 Q270,488 270,460Z`} fill={C.bulb} sh={2} />
      <Rect x={131} y={410} w={52} h={13} fill={C.paper} sh={0} />
      <Rect x={217} y={410} w={52} h={13} fill={C.paper} sh={0} />
      <Rect x={131} y={436} w={50} h={13} fill={C.paper} sh={0} />
      <Rect x={219} y={436} w={50} h={13} fill={C.paper} sh={0} />
      {/* Ampoule épinglée sur le gilet */}
      <Rect x={225} y={346} w={30} h={10} r={3} fill="#a9a196" sh={1} />
      <Bulb x={240} y={384} s={1.05} glow={glow} />
      {/* Bras avant */}
      <Arm sx={260} sy={318} a={p.R[0]} b={p.R[1]} up={78} fore={70} w={36} sleeve={C.sky} skin={skin} side={1} thumb={pose === "pouce"} />
      {/* Tête */}
      <g transform={`rotate(${p.tilt} 200 300)`}>
        <Rect x={184} y={270} w={32} h={34} r={8} fill={skin} sh={1} />
        <Circ cx={110} cy={200} r={20} fill={skin} sh={1} />
        <Circ cx={290} cy={200} r={20} fill={skin} sh={1} />
        <Circ cx={200} cy={190} r={96} fill={skin} sh={2} />
        <ellipse cx={142} cy={222} rx={17} ry={10} fill="#f08a7a" opacity={0.45} />
        <ellipse cx={258} cy={222} rx={17} ry={10} fill="#f08a7a" opacity={0.45} />
        <Eye x={166} y={192} r={11} blink={blink} />
        <Eye x={234} y={192} r={11} blink={blink} />
        <path d={`M150,${162 - p.brows * 8} q16,-9 32,0 M218,${162 - p.brows * 8} q16,-9 32,0`} stroke={C.kraftDark} strokeWidth={7} fill="none" strokeLinecap="round" />
        <Ell cx={200} cy={214} rx={12} ry={9} fill="#e3a57b" sh={0} />
        <Mouth x={200} y={240} w={48} open={mouth} />
        <HardHat cx={200} y={140} w={206} h={92} />
      </g>
    </g>
  );
};

/* ------------------------------------------------------------------ */
/* Variante B : « Toño ingeniero » — grand, tête rectangulaire, moustache, salopette bleue, compteur kWh à pince. */
const VariantB: React.FC<Required<Omit<MascotProps, "size" | "flip" | "variant">>> = ({ pose, mouth, blink, glow }) => {
  const p = POSES[pose];
  const skin = "#c98e62";
  return (
    <g>
      <Rect x={158} y={440} w={40} h={150} r={8} fill={C.skyDark} sh={2} />
      <Rect x={204} y={440} w={40} h={150} r={8} fill={C.skyDark} sh={2} />
      <P d={rr(140, 584, 64, 32, 10)} fill={C.ink} sh={2} />
      <P d={rr(200, 584, 64, 32, 10)} fill={C.ink} sh={2} />
      <Arm sx={140} sy={268} a={p.L[0]} b={p.L[1]} up={88} fore={80} w={34} sleeve={C.paper} skin={skin} side={-1} />
      {/* Chemise crème + salopette bleue */}
      <P d={rr(126, 250, 150, 200, 22)} fill={C.paper} sh={2} />
      <P d={`M146,318 h110 v130 q0,14 -14,14 h-82 q-14,0 -14,-14Z`} fill={C.skyDark} sh={2} />
      <P d={`M148,320 L160,256 L172,256 L166,320Z`} fill={C.skyDark} sh={1} />
      <P d={`M254,320 L242,256 L230,256 L236,320Z`} fill={C.skyDark} sh={1} />
      <Brad x={163} y={322} r={6} />
      <Brad x={239} y={322} r={6} />
      {/* Ceinture à outils kraft */}
      <Rect x={140} y={430} w={122} h={22} r={4} fill={C.kraft} tex="kraft" sh={2} />
      <Rect x={228} y={438} w={28} h={34} r={4} fill={C.kraftDark} tex="kraft" sh={2} />
      {/* Compteur kWh sur la bavette */}
      <KwhMeter x={201} y={378} glow={glow} />
      <Arm sx={262} sy={268} a={p.R[0]} b={p.R[1]} up={88} fore={80} w={34} sleeve={C.paper} skin={skin} side={1} thumb={pose === "pouce"} />
      <g transform={`rotate(${p.tilt} 200 250)`}>
        <Rect x={184} y={226} w={34} h={32} r={6} fill={skin} sh={1} />
        <P d={rr(130, 92, 142, 150, 30)} fill={skin} sh={2} />
        <Rect x={120} y={150} w={16} h={36} r={8} fill={skin} sh={1} />
        <Rect x={266} y={150} w={16} h={36} r={8} fill={skin} sh={1} />
        <Eye x={172} y={160} r={9} blink={blink} />
        <Eye x={230} y={160} r={9} blink={blink} />
        <path d={`M156,${136 - p.brows * 8} h30 M216,${136 - p.brows * 8} h30`} stroke={C.ink} strokeWidth={7} strokeLinecap="round" />
        <P d="M201,164 l-12,30 h22Z" fill="#b57a50" sh={0} />
        <P d="M164,204 q37,-20 74,0 q-10,14 -37,6 q-27,8 -37,-6Z" fill="#5a3b22" sh={1} />
        <Mouth x={201} y={222} w={34} open={mouth} />
        <HardHat cx={201} y={104} w={170} h={78} logo="leaf" />
        {/* Lunettes de sécurité posées sur le casque */}
        <Rect x={150} y={84} w={44} h={20} r={8} fill={C.skyLight} sh={1} />
        <Rect x={208} y={84} w={44} h={20} r={8} fill={C.skyLight} sh={1} />
      </g>
    </g>
  );
};

/* ------------------------------------------------------------------ */
/* Variante C : « Toño pegatina » — contour blanc épais (sticker), barbe kraft, gilet jaune, tablette, ampoule porte-clés. */
const VariantCBody: React.FC<Required<Omit<MascotProps, "size" | "flip" | "variant">> & { outline?: boolean }> = ({ pose, mouth, blink, glow }) => {
  const p = POSES[pose];
  const skin = "#e7aa7c";
  return (
    <g>
      <Rect x={158} y={460} w={38} h={130} r={12} fill={C.greenDark} sh={2} />
      <Rect x={204} y={460} w={38} h={130} r={12} fill={C.greenDark} sh={2} />
      <P d={rr(140, 582, 62, 34, 14)} fill={C.kraftDark} tex="kraft" sh={2} />
      <P d={rr(198, 582, 62, 34, 14)} fill={C.kraftDark} tex="kraft" sh={2} />
      <Arm sx={142} sy={306} a={p.L[0]} b={p.L[1]} up={80} fore={74} w={36} sleeve={C.greenDark} skin={skin} side={-1} />
      <P d={rr(126, 286, 148, 190, 36)} fill={C.greenDark} sh={2} />
      <P d={`M128,316 Q132,288 176,288 L190,476 L148,476 Q128,474 128,450Z`} fill={C.bulb} sh={2} />
      <P d={`M272,316 Q268,288 224,288 L210,476 L252,476 Q272,474 272,450Z`} fill={C.bulb} sh={2} />
      <Rect x={129} y={400} w={56} h={12} fill={C.paper} sh={0} />
      <Rect x={215} y={400} w={56} h={12} fill={C.paper} sh={0} />
      {/* Poche + ampoule porte-clés qui pend */}
      <Rect x={140} y={340} w={36} h={32} r={4} fill={C.bulbDark} sh={1} />
      <path d="M158,346 v26" stroke="#8d867b" strokeWidth={3} />
      <Bulb x={158} y={392} s={0.9} glow={glow} />
      <Arm sx={258} sy={306} a={p.R[0]} b={p.R[1]} up={80} fore={74} w={36} sleeve={C.greenDark} skin={skin} side={1} thumb={pose === "pouce"} />
      <g transform={`rotate(${p.tilt} 200 290)`}>
        <Rect x={184} y={262} w={32} h={34} r={8} fill={skin} sh={1} />
        <Circ cx={124} cy={196} r={18} fill={skin} sh={1} />
        <Circ cx={276} cy={196} r={18} fill={skin} sh={1} />
        <Ell cx={200} cy={190} rx={80} ry={88} fill={skin} sh={2} />
        {/* Barbe kraft */}
        <P d="M122,190 q4,96 78,98 q74,-2 78,-98 q-14,40 -40,40 q-20,-12 -38,-12 q-18,0 -38,12 q-26,0 -40,-40Z" fill={C.kraftDark} tex="kraft" sh={1} />
        <Eye x={172} y={180} r={9} blink={blink} />
        <Eye x={228} y={180} r={9} blink={blink} />
        <path d={`M156,${156 - p.brows * 8} q16,-8 30,0 M214,${156 - p.brows * 8} q16,-8 30,0`} stroke={C.ink} strokeWidth={7} fill="none" strokeLinecap="round" />
        <Ell cx={200} cy={204} rx={11} ry={8} fill="#cf8f62" sh={0} />
        <Mouth x={200} y={236} w={40} open={mouth} />
        <HardHat cx={200} y={136} w={180} h={84} />
      </g>
    </g>
  );
};
const VariantC: React.FC<Required<Omit<MascotProps, "size" | "flip" | "variant">>> = (props) => (
  <g>
    {/* Contour sticker : silhouette agrandie en blanc crème, puis le personnage par-dessus */}
    <g filter="url(#sh2)">
      <g style={{ filter: "url(#sticker)" }}>
        <VariantCBody {...props} />
      </g>
    </g>
    <VariantCBody {...props} />
  </g>
);

export const Mascot: React.FC<MascotProps> = ({ variant = "A", pose = "neutre", mouth = 0, blink = 0, glow = 0, size = 600, flip = false }) => {
  const V = variant === "A" ? VariantA : variant === "B" ? VariantB : VariantC;
  return (
    <svg viewBox="0 0 400 640" width={(size * 400) / 640} height={size} style={{ overflow: "visible", transform: flip ? "scaleX(-1)" : undefined }}>
      <PaperDefs />
      <defs>
        {/* Contour « sticker » : dilatation de la silhouette, remplie de blanc crème */}
        <filter id="sticker" x="-20%" y="-20%" width="140%" height="140%">
          <feMorphology in="SourceAlpha" operator="dilate" radius="9" result="d" />
          <feFlood floodColor={C.paper} />
          <feComposite in2="d" operator="in" />
        </filter>
      </defs>
      <V pose={pose} mouth={mouth} blink={blink} glow={glow} />
    </svg>
  );
};
