import * as THREE from "three";

/**
 * Textures procédurales du « monde » (sols, façades, isolant). Déterministes, mémorisées, aucune image externe.
 */
const rng = (seed: number) => () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const canvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return [c, c.getContext("2d")!] as const;
};
const tex = (c: HTMLCanvasElement, repeat: [number, number] = [1, 1]) => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.anisotropy = 4;
  return t;
};
const cache = new Map<string, THREE.Texture>();
const memo = (k: string, f: () => THREE.Texture) => cache.get(k) ?? (cache.set(k, f()), cache.get(k)!);
const speckle = (g: CanvasRenderingContext2D, w: number, h: number, n: number, r: () => number, a = 0.06) => {
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(${r() < 0.5 ? "0,0,0" : "255,255,255"},${a * (0.5 + r())})`;
    g.fillRect(r() * w, r() * h, 1 + r() * 2.5, 1 + r() * 2.5);
  }
};

/* ---------------- Sols (dessus du bloc de terrain) ---------------- */
export type GroundKind = "cesped" | "hormigon" | "arena" | "tierra" | "grava";
export const GROUNDS: GroundKind[] = ["cesped", "hormigon", "arena", "tierra", "grava"];

export const groundTop = (kind: GroundKind) => memo("g-" + kind, () => {
  const [c, g] = canvas(512, 512);
  const r = rng(kind.length * 31);
  if (kind === "cesped") {
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? "#5fa646" : "#6db352"; g.fillRect(i * 64, 0, 64, 512); }
    for (let i = 0; i < 14000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? "20,60,10" : "200,240,160"},${0.06 + r() * 0.08})`; g.fillRect(r() * 512, r() * 512, 1, 2 + r() * 3); }
  } else if (kind === "hormigon") {
    g.fillStyle = "#c6c1b6"; g.fillRect(0, 0, 512, 512); speckle(g, 512, 512, 16000, r, 0.05);
    g.strokeStyle = "rgba(80,70,60,0.28)"; g.lineWidth = 2;
    for (let k = 0; k <= 512; k += 128) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 512); g.moveTo(0, k); g.lineTo(512, k); g.stroke(); }
  } else if (kind === "arena") {
    g.fillStyle = "#e3cc98"; g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 6) { g.strokeStyle = `rgba(170,130,70,${0.06 + r() * 0.06})`; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= 512; x += 32) g.lineTo(x, y + Math.sin(x / 40 + y) * 3); g.stroke(); }
    speckle(g, 512, 512, 18000, r, 0.07);
  } else if (kind === "tierra") {
    g.fillStyle = "#a47a52"; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${r() < 0.5 ? "90,60,35" : "190,150,110"},0.25)`; g.beginPath(); g.ellipse(r() * 512, r() * 512, 6 + r() * 22, 4 + r() * 12, r() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 200; i++) { g.fillStyle = `rgba(90,140,60,${0.4 + r() * 0.4})`; g.fillRect(r() * 512, r() * 512, 2, 4 + r() * 5); }
    speckle(g, 512, 512, 15000, r, 0.07);
  } else {
    g.fillStyle = "#b5afa5"; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 5000; i++) { const v = 130 + r() * 110; g.fillStyle = `rgb(${v},${v - 4},${v - 10})`; g.beginPath(); g.ellipse(r() * 512, r() * 512, 2 + r() * 4, 2 + r() * 3, r() * 3, 0, 7); g.fill(); }
  }
  return tex(c, [6, 6]);
});

/** Coupe du terrain : couches ondulées. Teinte selon le sol de surface. */
export const soilSide = (kind: GroundKind) => memo("s-" + kind, () => {
  const W = 1024, H = 512;
  const [c, g] = canvas(W, H);
  const r = rng(7 + kind.length);
  const top = kind === "arena" ? ["#d9bf86", "#c9a96c"] : kind === "hormigon" ? ["#9c9a94", "#7f6a52"] : kind === "grava" ? ["#9f9a91", "#86705a"] : ["#4a301a", "#6b4429"];
  const layers: [number, string, string][] = [[0, top[0], top[1]], [0.14, "#7a5232", "#8e623c"], [0.42, "#9c6e45", "#a98457"], [0.68, "#b59c78", "#a9967a"], [0.86, "#8f8b84", "#a09b93"]];
  layers.forEach(([y0, c1, c2], i) => {
    const grd = g.createLinearGradient(0, y0 * H, 0, H); grd.addColorStop(0, c1); grd.addColorStop(1, c2);
    g.fillStyle = grd; g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W; x += 16) g.lineTo(x, y0 * H + (i ? Math.sin(x / 105 + i * 1.7) * 9 + Math.sin(x / 33 + i) * 3.5 : 0));
    g.lineTo(W, H); g.closePath(); g.fill();
  });
  speckle(g, W, H, 12000, r, 0.07);
  for (let i = 0; i < 260; i++) {
    const y = H * (0.3 + Math.pow(r(), 0.7) * 0.7), x = r() * W, s = 2 + r() * (y / H) * 13, tone = 150 + r() * 70;
    g.fillStyle = `rgb(${tone},${tone - 6},${tone - 14})`; g.beginPath(); g.ellipse(x, y, s, s * 0.7, r() * 3, 0, 7); g.fill();
  }
  if (kind === "cesped" || kind === "tierra") { g.fillStyle = "#4e8f37"; g.fillRect(0, 0, W, 6); }
  return tex(c);
});

/* ---------------- Façades : fenêtres peintes dans la texture (1 boîte = 1 façade, rapide) ---------------- */
export type FacadeSpec = { wall: string; win: string; frame: string; cols: number; rows: number; style?: "simple" | "balcon" | "bande" | "persiana" | "ladrillo" | "ciego"; lit?: boolean; door?: boolean };
export const facade = (f: FacadeSpec) => memo("f-" + JSON.stringify(f), () => {
  const W = 512, H = 512;
  const [c, g] = canvas(W, H);
  const r = rng(f.cols * 13 + f.rows * 7);
  g.fillStyle = f.wall; g.fillRect(0, 0, W, H);
  if (f.style === "ladrillo") {
    for (let y = 0; y < H; y += 10) for (let x = (y / 10) % 2 ? -12 : 0; x < W; x += 24) { g.fillStyle = `rgba(${r() < 0.5 ? "60,20,10" : "255,200,170"},${0.06 + r() * 0.08})`; g.fillRect(x + 1, y + 1, 22, 8); }
  }
  speckle(g, W, H, 4000, r, 0.04);
  if (f.style === "ciego") {
    // Datacenter : bardage horizontal, aucune fenêtre
    for (let y = 0; y < H; y += 32) { g.fillStyle = "rgba(0,0,0,0.08)"; g.fillRect(0, y, W, 3); }
    return tex(c);
  }
  const cw = W / f.cols, rh = H / f.rows;
  for (let j = 0; j < f.rows; j++) {
    for (let i = 0; i < f.cols; i++) {
      const x = i * cw, y = j * rh;
      const ground = j === f.rows - 1 && f.door && i === Math.floor(f.cols / 2);
      const ww = f.style === "bande" ? cw * 0.92 : cw * 0.52, wh = ground ? rh * 0.78 : rh * 0.5;
      const wx = x + (cw - ww) / 2, wy = ground ? y + rh - wh : y + rh * 0.22;
      g.fillStyle = f.frame; g.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
      const lit = f.lit && r() < 0.65;
      g.fillStyle = ground ? "#6b4a33" : lit ? "#ffe9a8" : f.win; g.fillRect(wx, wy, ww, wh);
      if (!ground) { g.fillStyle = "rgba(255,255,255,0.25)"; g.beginPath(); g.moveTo(wx, wy + wh); g.lineTo(wx + ww * 0.45, wy); g.lineTo(wx + ww * 0.6, wy); g.lineTo(wx + ww * 0.15, wy + wh); g.fill(); }
      if (f.style === "persiana" && !ground) { g.fillStyle = f.frame; g.fillRect(wx - cw * 0.16, wy - 4, cw * 0.13, wh + 8); g.fillRect(wx + ww + cw * 0.03, wy - 4, cw * 0.13, wh + 8); }
      if (f.style === "balcon" && !ground && j < f.rows - 1) { g.fillStyle = "rgba(40,40,40,0.75)"; g.fillRect(x + cw * 0.12, wy + wh + 2, cw * 0.76, 5); for (let k = 0; k < 7; k++) g.fillRect(x + cw * 0.12 + k * cw * 0.12, wy + wh * 0.55, 2, wh * 0.45 + 6); }
    }
    if (f.style === "bande") { g.fillStyle = "rgba(0,0,0,0.12)"; g.fillRect(0, (j + 1) * rh - 6, W, 6); }
  }
  return tex(c);
});

/** Isolant (laine minérale en rouleaux) : jaune paille, fibres. */
export const insulation = () => memo("insul", () => {
  const [c, g] = canvas(256, 256);
  const r = rng(29);
  g.fillStyle = "#f3cf63"; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { g.strokeStyle = `rgba(${r() < 0.5 ? "190,140,40" : "255,245,200"},${0.2 + r() * 0.3})`; g.beginPath(); const x = r() * 256, y = r() * 256; g.moveTo(x, y); g.quadraticCurveTo(x + 6, y + (r() - 0.5) * 8, x + 12, y + (r() - 0.5) * 6); g.stroke(); }
  return tex(c, [2, 1]);
});

/** Toiture en tuiles (variante de couleur). */
export const tiles = (base: string) => memo("t-" + base, () => {
  const [c, g] = canvas(512, 512);
  const r = rng(11);
  const col = new THREE.Color(base);
  for (let row = 0; row < 16; row++) for (let k = 0; k < 17; k++) {
    const x = k * 32 - (row % 2) * 16, y = row * 32, v = 0.85 + r() * 0.25;
    g.fillStyle = `rgb(${Math.min(255, col.r * 255 * v)},${Math.min(255, col.g * 255 * v)},${Math.min(255, col.b * 255 * v)})`;
    g.beginPath(); g.roundRect(x + 1, y + 1, 30, 30, [0, 0, 12, 12]); g.fill();
    g.fillStyle = "rgba(0,0,0,0.22)"; g.fillRect(x + 1, y + 26, 30, 5);
  }
  return tex(c, [3, 2]);
});
