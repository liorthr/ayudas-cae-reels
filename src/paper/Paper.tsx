import React from "react";
import { staticFile } from "remotion";
import brand from "../../config/brand.json";

/**
 * Briques du style « papier découpé ». Tout est vectoriel (SVG) + 3 textures PNG précalculées
 * (scripts/make_textures.py) posées en « multiply » : aucun filtre de bruit calculé à chaque image.
 * Les ombres portées sont de simples flous décalés (feDropShadow), peu coûteux.
 */
export const C = brand.colors;
export type Tex = "grain" | "kraft" | "cardboard" | "none";

/** À placer une fois dans chaque <svg>. */
export const PaperDefs: React.FC<{ scale?: number }> = ({ scale = 1 }) => (
  <defs>
    {(["grain", "kraft", "cardboard"] as const).map((t) => (
      <pattern key={t} id={`tex-${t}`} patternUnits="userSpaceOnUse" width={512} height={512} patternTransform={`scale(${scale})`}>
        <image href={staticFile(`textures/${t}.png`)} width={512} height={512} />
      </pattern>
    ))}
    {/* Ombres portées douces : feuille posée (sh1), feuille surélevée (sh2), carte pop-up (sh3) */}
    <filter id="sh1" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="3" stdDeviation="2.5" floodColor="#3a2a14" floodOpacity="0.35" /></filter>
    <filter id="sh2" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="2" dy="8" stdDeviation="6" floodColor="#3a2a14" floodOpacity="0.32" /></filter>
    <filter id="sh3" x="-25%" y="-25%" width="150%" height="170%"><feDropShadow dx="4" dy="18" stdDeviation="14" floodColor="#2a1c08" floodOpacity="0.35" /></filter>
    <radialGradient id="glow"><stop offset="0" stopColor={C.bulbLight} stopOpacity="0.95" /><stop offset="0.45" stopColor={C.bulb} stopOpacity="0.45" /><stop offset="1" stopColor={C.bulb} stopOpacity="0" /></radialGradient>
  </defs>
);

type Common = { fill: string; tex?: Tex; texOpacity?: number; sh?: 0 | 1 | 2 | 3; stroke?: string; sw?: number; style?: React.CSSProperties; transform?: string; opacity?: number };

/** Une pièce de papier : forme colorée + texture en multiply (+ ombre portée optionnelle). */
export const P: React.FC<Common & { d: string }> = ({ d, fill, tex = "grain", texOpacity = 1, sh = 1, stroke, sw, style, transform, opacity }) => (
  <g filter={sh ? `url(#sh${sh})` : undefined} transform={transform} opacity={opacity} style={style}>
    <path d={d} fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
    {tex !== "none" && <path d={d} fill={`url(#tex-${tex})`} opacity={texOpacity} style={{ mixBlendMode: "multiply" }} />}
  </g>
);

export const Circ: React.FC<Common & { cx: number; cy: number; r: number }> = ({ cx, cy, r, ...rest }) => (
  <P {...rest} d={`M${cx - r},${cy}a${r},${r} 0 1,0 ${2 * r},0a${r},${r} 0 1,0 ${-2 * r},0Z`} />
);

export const Ell: React.FC<Common & { cx: number; cy: number; rx: number; ry: number }> = ({ cx, cy, rx, ry, ...rest }) => (
  <P {...rest} d={`M${cx - rx},${cy}a${rx},${ry} 0 1,0 ${2 * rx},0a${rx},${ry} 0 1,0 ${-2 * rx},0Z`} />
);

/** Rectangle arrondi en chemin (pour pouvoir le texturer comme le reste). */
export const rr = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r},${y}h${w - 2 * r}a${r},${r} 0 0 1 ${r},${r}v${h - 2 * r}a${r},${r} 0 0 1 ${-r},${r}h${-(w - 2 * r)}a${r},${r} 0 0 1 ${-r},${-r}v${-(h - 2 * r)}a${r},${r} 0 0 1 ${r},${-r}Z`;
export const Rect: React.FC<Common & { x: number; y: number; w: number; h: number; r?: number }> = ({ x, y, w, h, r = 0, ...rest }) => (
  <P {...rest} d={r ? rr(x, y, w, h, r) : `M${x},${y}h${w}v${h}h${-w}Z`} />
);

/** Attache parisienne (brad) : le petit rivet métallique des marionnettes en papier, aux articulations. */
export const Brad: React.FC<{ x: number; y: number; r?: number }> = ({ x, y, r = 7 }) => (
  <g filter="url(#sh1)">
    <circle cx={x} cy={y} r={r} fill="#b9b2a6" />
    <circle cx={x} cy={y} r={r * 0.72} fill="#d9d3c8" />
    <circle cx={x - r * 0.28} cy={y - r * 0.3} r={r * 0.25} fill="#fff" opacity={0.8} />
  </g>
);

/** Bord « découpé aux ciseaux » : petit zigzag irrégulier pour les herbes, nuages, papiers déchirés. */
export const zig = (x0: number, x1: number, y: number, amp: number, step: number, seed = 1) => {
  let s = seed;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  let d = "";
  for (let x = x0; x <= x1; x += step) d += `L${x},${y - rnd() * amp}`;
  return d;
};
