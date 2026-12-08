import * as THREE from "three";

/**
 * Textures procédurales (dessinées par le code, déterministes : même rendu à chaque image et à chaque run).
 * Aucune image externe.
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

/** Coupe de terrain « comme un gâteau » : couches ondulées, cailloux, racines. Haut = surface. */
export const soilCut = () => memo("soil", () => {
  const W = 2048, H = 1024;
  const [c, g] = canvas(W, H);
  const r = rng(7);
  const layers: [number, string, string][] = [
    [0.0, "#3b2614", "#4a301a"], [0.1, "#6b4429", "#7a4f2f"], [0.38, "#8e623c", "#9c6e45"],
    [0.62, "#a9906c", "#b59c78"], [0.84, "#8f8b84", "#a09b93"],
  ];
  for (let i = 0; i < layers.length; i++) {
    const [y0, c1, c2] = layers[i];
    const grd = g.createLinearGradient(0, y0 * H, 0, H);
    grd.addColorStop(0, c1); grd.addColorStop(1, c2);
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(0, H);
    for (let x = 0; x <= W; x += 32) {
      const wave = i === 0 ? 0 : Math.sin(x / 210 + i * 1.7) * 18 + Math.sin(x / 67 + i) * 7;
      g.lineTo(x, y0 * H + wave);
    }
    g.lineTo(W, H); g.closePath(); g.fill();
  }
  // grain
  for (let i = 0; i < 26000; i++) {
    const x = r() * W, y = r() * H;
    g.fillStyle = `rgba(${r() < 0.5 ? "0,0,0" : "255,240,220"},${0.04 + r() * 0.08})`;
    g.fillRect(x, y, 1 + r() * 3, 1 + r() * 3);
  }
  // cailloux (plus nombreux en profondeur)
  for (let i = 0; i < 520; i++) {
    const y = H * (0.3 + Math.pow(r(), 0.7) * 0.7), x = r() * W, s = 4 + r() * (y / H) * 26;
    const tone = 150 + r() * 70;
    g.fillStyle = `rgb(${tone},${tone - 6},${tone - 14})`;
    g.beginPath(); g.ellipse(x, y, s, s * (0.55 + r() * 0.35), r() * Math.PI, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(255,255,255,0.18)";
    g.beginPath(); g.ellipse(x - s * 0.25, y - s * 0.25, s * 0.35, s * 0.2, 0, 0, Math.PI * 2); g.fill();
  }
  // racines dans la couche supérieure
  g.strokeStyle = "rgba(210,180,140,0.55)"; g.lineCap = "round";
  for (let i = 0; i < 60; i++) {
    let x = r() * W, y = 0.02 * H + r() * 0.05 * H;
    g.lineWidth = 1 + r() * 2.5;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 8; k++) { x += (r() - 0.5) * 40; y += 12 + r() * 22; g.lineTo(x, y); }
    g.stroke();
  }
  // liseré d'herbe en haut
  g.fillStyle = "#4e8f37"; g.fillRect(0, 0, W, 10);
  return tex(c);
});

/** Pelouse tondue en bandes (comme la référence). */
export const lawn = () => memo("lawn", () => {
  const [c, g] = canvas(512, 512);
  const r = rng(3);
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? "#5fa646" : "#6fb553"; g.fillRect(i * 64, 0, 64, 512); }
  for (let i = 0; i < 14000; i++) {
    g.fillStyle = `rgba(${r() < 0.5 ? "20,60,10" : "200,240,160"},${0.06 + r() * 0.08})`;
    g.fillRect(r() * 512, r() * 512, 1, 2 + r() * 3);
  }
  return tex(c, [4, 4]);
});

/** Tuiles de toit en rangées. */
export const roofTiles = (base = "#b9573d") => memo("roof" + base, () => {
  const [c, g] = canvas(512, 512);
  const r = rng(11);
  const col = new THREE.Color(base);
  for (let row = 0; row < 16; row++) {
    for (let k = 0; k < 17; k++) {
      const x = k * 32 - (row % 2) * 16, y = row * 32;
      const v = 0.85 + r() * 0.25;
      g.fillStyle = `rgb(${Math.min(255, col.r * 255 * v)},${Math.min(255, col.g * 255 * v)},${Math.min(255, col.b * 255 * v)})`;
      g.beginPath(); g.roundRect(x + 1, y + 1, 30, 30, [0, 0, 12, 12]); g.fill();
      g.fillStyle = "rgba(0,0,0,0.22)"; g.fillRect(x + 1, y + 26, 30, 5);
    }
  }
  return tex(c, [3, 2]);
});

/** Crépi de façade, discret. */
export const plaster = (base = "#f1e7d4") => memo("plaster" + base, () => {
  const [c, g] = canvas(256, 256);
  const r = rng(5);
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = `rgba(${r() < 0.5 ? "0,0,0" : "255,255,255"},${0.03 + r() * 0.04})`;
    g.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2);
  }
  return tex(c, [3, 2]);
});

/** Dalle / terrasse. */
export const pavers = () => memo("pavers", () => {
  const [c, g] = canvas(256, 256);
  const r = rng(13);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const v = 200 + r() * 25;
    g.fillStyle = `rgb(${v},${v - 8},${v - 22})`; g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
  }
  return tex(c, [3, 2]);
});

/** Bardage métallique ondulé (façade de nave) : nervures verticales + grain léger. */
export const corrugated = (base = "#ece4d2") => memo("corr" + base, () => {
  const [c, g] = canvas(512, 256);
  const r = rng(17);
  g.fillStyle = base; g.fillRect(0, 0, 512, 256);
  for (let x = 0; x < 512; x += 16) {
    const grd = g.createLinearGradient(x, 0, x + 16, 0);
    grd.addColorStop(0, "rgba(0,0,0,0.10)"); grd.addColorStop(0.5, "rgba(255,255,255,0.18)"); grd.addColorStop(1, "rgba(0,0,0,0.10)");
    g.fillStyle = grd; g.fillRect(x, 0, 16, 256);
  }
  for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? "0,0,0" : "255,255,255"},${0.03 + r() * 0.04})`; g.fillRect(r() * 512, r() * 256, 1 + r() * 2, 1 + r() * 2); }
  return tex(c, [4, 1]);
});

/** Sol béton ciré de l'atelier, avec lignes de circulation jaunes. */
export const concreteFloor = () => memo("floor", () => {
  const [c, g] = canvas(512, 512);
  const r = rng(19);
  g.fillStyle = "#c9c4b8"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 12000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? "0,0,0" : "255,255,255"},${0.03 + r() * 0.05})`; g.fillRect(r() * 512, r() * 512, 1 + r() * 3, 1 + r() * 3); }
  g.strokeStyle = "rgba(90,80,70,0.25)"; g.lineWidth = 2;
  for (let k = 0; k <= 512; k += 128) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 512); g.moveTo(0, k); g.lineTo(512, k); g.stroke(); }
  return tex(c, [3, 2]);
});

/** Carton (cartons sur palettes) : kraft + scotch. */
export const cardboardBox = () => memo("box", () => {
  const [c, g] = canvas(256, 256);
  const r = rng(23);
  g.fillStyle = "#c99e68"; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(${r() < 0.6 ? "80,50,20" : "255,240,210"},${0.05 + r() * 0.08})`; g.fillRect(r() * 256, r() * 256, 1, 2 + r() * 5); }
  g.fillStyle = "rgba(230,205,160,0.9)"; g.fillRect(112, 0, 32, 256);
  return tex(c);
});
