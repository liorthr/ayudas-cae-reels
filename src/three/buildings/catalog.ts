import type { BuildingSpec } from "./Building";

/**
 * Catalogue des décors : 6 types × 5 variantes = 30 bâtiments. Aucun symbole officiel ni logo
 * (hôpital : simple « H » blanc sur carré bleu, pas de croix rouge, protégée).
 * La fabrica v0 est la nave en dents de scie ouverte (LED intérieures), rendue par Nave3D.
 */
export const BUILDING_TYPES = ["casa", "comunidad", "escuela", "hospital", "datacenter", "fabrica"] as const;
export type BuildingType = (typeof BUILDING_TYPES)[number];
/** Public principal de chaque type (pro = entreprises / installateurs, particular = particuliers). */
export const AUDIENCE: Record<BuildingType, ("pro" | "particular")[]> = {
  casa: ["particular", "pro"], comunidad: ["particular", "pro"], escuela: ["pro"], hospital: ["pro"], datacenter: ["pro"], fabrica: ["pro"],
};

const tile = "#b85c3c", slate = "#5d6670", flatGrey = "#9a9892";

export const CATALOG: Record<BuildingType, BuildingSpec[]> = {
  casa: [
    { label: "Casa andaluza blanca", bodies: [{ w: 10, d: 7, h: 3.3, floors: 1, wall: "#f7f3ea", frame: "#2f7a52", style: "persiana", door: true, roof: { type: "gable", color: tile }, main: true }],
      extras: [{ k: "chimenea", x: -2.5, z: -0.8 }, { k: "piscina", x: 0, z: 7 }, { k: "coche", x: 7.6, z: 4.5, c: "#d4553a", r: 0.2 }] },
    { label: "Casa de piedra del norte", bodies: [{ w: 9, d: 6.5, h: 5.8, floors: 2, wall: "#b9b1a3", win: "#4a6d8c", frame: "#ffffff", style: "ladrillo", door: true, roof: { type: "gable", color: slate, pitch: 0.7 }, main: true }],
      extras: [{ k: "chimenea", x: 2.6, z: -0.6, c: "#9c948a" }, { k: "porche", x: 0, z: 4.3, w: 3.2 }] },
    { label: "Casa moderna de cubierta plana", bodies: [{ w: 10, d: 7, h: 6, floors: 2, wall: "#fbfbf8", win: "#3d5d78", frame: "#2a2622", style: "bande", door: true, roof: { type: "flat", color: flatGrey }, main: true },
      { x: 6.6, z: 1, w: 3.4, d: 5, h: 3.2, floors: 1, wall: "#c99e68", win: "#3d5d78", frame: "#2a2622", style: "bande", roof: { type: "flat", color: flatGrey } }],
      extras: [{ k: "coche", x: -7.6, z: 4.6, c: "#2f6fb5" }] },
    { label: "Casas adosadas", bodies: [
      { x: -5, w: 5, d: 7, h: 5.8, floors: 2, wall: "#f0d39a", frame: "#ffffff", style: "persiana", door: true, roof: { type: "gable", color: tile } },
      { x: 0, w: 5, d: 7, h: 5.8, floors: 2, wall: "#f2c2b0", frame: "#ffffff", style: "persiana", door: true, roof: { type: "gable", color: tile }, main: true },
      { x: 5, w: 5, d: 7, h: 5.8, floors: 2, wall: "#f6f1e7", frame: "#ffffff", style: "persiana", door: true, roof: { type: "gable", color: tile } }],
      extras: [{ k: "coche", x: -5, z: 6.2, c: "#ffcf33" }] },
    { label: "Casa rural ocre con porche", bodies: [{ w: 10, d: 7.5, h: 6, floors: 2, wall: "#e2b46b", frame: "#7a4a2a", style: "persiana", door: true, roof: { type: "gable", color: "#a94e33", pitch: 0.5 }, main: true }],
      extras: [{ k: "porche", x: 0, z: 4.6, w: 6, c: "#8a5a35" }, { k: "chimenea", x: -3, z: 0.6 }] },
  ],
  comunidad: [
    { label: "Bloque de ladrillo con balcones", bodies: [{ w: 14, d: 8, h: 12.4, floors: 4, wall: "#b96a4a", frame: "#f4efe6", style: "balcon", door: true, roof: { type: "flat", color: flatGrey }, main: true }], extras: [{ k: "coche", x: -9, z: 6, c: "#8cc8ee" }, { k: "coche", x: 9.5, z: 6.5, c: "#ffffff", r: 3.1 }] },
    { label: "Edificio blanco con persianas azules", bodies: [{ w: 12, d: 8, h: 18.6, floors: 6, wall: "#f6f4ef", frame: "#4f9fd3", style: "persiana", door: true, roof: { type: "flat", color: flatGrey }, main: true }], extras: [{ k: "enfriadoras", n: 2, y: -2 }] },
    { label: "Comunidad ocre con tejado", bodies: [{ w: 15, d: 8, h: 9.3, floors: 3, wall: "#e6c08a", frame: "#ffffff", style: "balcon", door: true, roof: { type: "gable", color: tile, pitch: 0.5 }, main: true }], extras: [{ k: "chimenea", x: -4, z: 0 }, { k: "chimenea", x: 4, z: 0 }] },
    { label: "Bloque moderno gris", bodies: [{ w: 12, d: 9, h: 15.5, floors: 5, wall: "#cfd3d4", win: "#35556e", frame: "#2a2622", style: "bande", door: true, roof: { type: "flat", color: "#7d7b76" }, main: true }], extras: [{ k: "coche", x: 8.5, z: 6, c: "#2fa35b" }] },
    { label: "Dos portales de alturas distintas", bodies: [
      { x: -3.5, w: 8, d: 8, h: 12.4, floors: 4, wall: "#f2c2b0", frame: "#ffffff", style: "balcon", door: true, roof: { type: "flat", color: flatGrey }, main: true },
      { x: 4.5, w: 8, d: 8, h: 9.3, floors: 3, wall: "#f4ead6", frame: "#2f7a52", style: "persiana", door: true, roof: { type: "flat", color: flatGrey } }], extras: [] },
  ],
  escuela: [
    { label: "Colegio con patio y canastas", bodies: [{ w: 16, d: 8, h: 7, floors: 2, wall: "#f3e6c8", win: "#4a7fa8", frame: "#2fa35b", style: "bande", door: true, band: "#2fa35b", roof: { type: "flat", color: flatGrey }, main: true }],
      extras: [{ k: "pista", z: 7.5, w: 14 }, { k: "canastas", z: 7.5, w: 14 }, { k: "valla", z: 10.6, w: 20 }] },
    { label: "Escuela de una planta con tejado", bodies: [{ w: 18, d: 7, h: 3.8, floors: 1, wall: "#e9d7b9", frame: "#d4553a", style: "persiana", door: true, roof: { type: "gable", color: tile, pitch: 0.45 }, main: true }], extras: [{ k: "porche", x: 0, z: 4.3, w: 5, c: "#d4553a" }] },
    { label: "Instituto de ladrillo", bodies: [{ w: 15, d: 8, h: 9.6, floors: 3, wall: "#c4744f", frame: "#ffffff", style: "ladrillo", door: true, roof: { type: "gable", color: slate, pitch: 0.45 }, main: true }], extras: [{ k: "pista", z: 7.5, w: 12, c: "#2f8f6b" }] },
    { label: "Colegio moderno de colores", bodies: [{ w: 16, d: 9, h: 7, floors: 2, wall: "#ffffff", win: "#3d6e94", frame: "#ffcf33", style: "bande", door: true, band: "#8cc8ee", roof: { type: "flat", color: flatGrey }, main: true }],
      extras: [{ k: "pista", z: 8, w: 15, c: "#4f9fd3" }, { k: "canastas", z: 8, w: 15 }] },
    { label: "Escuela con gimnasio", bodies: [
      { x: -3, w: 12, d: 7.5, h: 7, floors: 2, wall: "#d9ecf6", frame: "#2f6fb5", style: "simple", door: true, roof: { type: "flat", color: flatGrey }, main: true },
      { x: 6.5, w: 7, d: 8, h: 5, floors: 1, wall: "#f0d39a", style: "ciego", roof: { type: "gable", color: "#7d8f86", tiles: false, pitch: 0.25 } }], extras: [{ k: "valla", z: 9, w: 20 }] },
  ],
  hospital: [
    { label: "Hospital torre con helipuerto", bodies: [
      { w: 9, d: 8, h: 18.6, floors: 6, wall: "#f4f6f6", win: "#3f7fb0", frame: "#ffffff", style: "bande", roof: { type: "flat", color: flatGrey }, main: true },
      { z: 2, w: 17, d: 11, h: 5, floors: 1, wall: "#e6eef2", win: "#3f7fb0", frame: "#ffffff", style: "bande", door: true, band: "#4f9fd3", roof: { type: "flat", color: flatGrey } }],
      extras: [{ k: "helipuerto", x: 0, z: 0, y: 18.8 }, { k: "cartel-h", x: 0, y: 3.5, z: 7.6 }] },
    { label: "Centro de salud de una planta", bodies: [{ w: 17, d: 8, h: 4.4, floors: 1, wall: "#ffffff", win: "#4a7fa8", frame: "#2fa35b", style: "bande", door: true, band: "#2fa35b", roof: { type: "flat", color: flatGrey }, main: true }],
      extras: [{ k: "cartel-h", x: -5, y: 3.3, z: 4.1 }, { k: "marquesina", x: 3, z: 5.4, w: 5 }, { k: "coche", x: -8, z: 7, c: "#f1efe9" }] },
    { label: "Hospital de ladrillo con enfriadoras", bodies: [{ w: 16, d: 9, h: 10, floors: 3, wall: "#c98a6a", frame: "#ffffff", style: "simple", door: true, roof: { type: "flat", color: flatGrey }, main: true }],
      extras: [{ k: "enfriadoras", n: 4, y: -1.5 }, { k: "cartel-h", x: 6, y: 8.5, z: 4.6 }] },
    { label: "Dos torres unidas", bodies: [
      { x: -4.5, w: 7, d: 8, h: 14, floors: 4, wall: "#eef3f5", win: "#3d7aa5", frame: "#ffffff", style: "bande", roof: { type: "flat", color: flatGrey }, main: true },
      { x: 4.5, w: 7, d: 8, h: 14, floors: 4, wall: "#eef3f5", win: "#3d7aa5", frame: "#ffffff", style: "bande", roof: { type: "flat", color: flatGrey } },
      { z: 1, w: 18, d: 8, h: 4.2, floors: 1, wall: "#d6edfa", win: "#3d7aa5", frame: "#ffffff", style: "bande", door: true, roof: { type: "flat", color: flatGrey } }],
      extras: [{ k: "cartel-h", x: 0, y: 3, z: 5.1 }] },
    { label: "Residencia sanitaria con porche", bodies: [{ w: 15, d: 9, h: 7, floors: 2, wall: "#f4ead6", frame: "#2f7a52", style: "persiana", door: true, roof: { type: "gable", color: tile, pitch: 0.45 }, main: true }],
      extras: [{ k: "porche", x: 0, z: 5.6, w: 6, c: "#ffffff" }, { k: "cartel-h", x: -5, y: 5.5, z: 4.6 }] },
  ],
  datacenter: [
    { label: "Centro de datos con enfriadoras", bodies: [{ w: 17, d: 9, h: 5, floors: 1, wall: "#e8ecef", style: "ciego", band: "#2fa35b", roof: { type: "flat", color: "#b9bcbd" }, main: true }],
      extras: [{ k: "enfriadoras", n: 6, y: 0 }, { k: "generador", x: -6, z: 6.5 }, { k: "generador", x: -2.5, z: 6.5 }, { k: "valla", z: 9.5, w: 22 }] },
    { label: "Dos naves de datos", bodies: [
      { x: -5, w: 9, d: 9, h: 5.5, floors: 1, wall: "#dfe5ea", style: "ciego", band: "#4f9fd3", roof: { type: "flat", color: "#b9bcbd" }, main: true },
      { x: 5.5, w: 9, d: 9, h: 5.5, floors: 1, wall: "#dfe5ea", style: "ciego", band: "#4f9fd3", roof: { type: "flat", color: "#b9bcbd" } }],
      extras: [{ k: "enfriadoras", n: 4, y: 0 }, { k: "deposito", x: 9, z: 7 }] },
    { label: "Centro de datos alto con torres", bodies: [{ w: 12, d: 10, h: 9, floors: 2, wall: "#5a6268", style: "ciego", band: "#ffcf33", roof: { type: "flat", color: "#7d7b76" }, main: true }],
      extras: [{ k: "torre-refrigeracion", x: 9, z: -2 }, { k: "torre-refrigeracion", x: 9, z: 3 }, { k: "valla", z: 9, w: 24 }] },
    { label: "Nave de datos con oficinas", bodies: [
      { x: -2.5, w: 14, d: 9, h: 5, floors: 1, wall: "#f1f3f4", style: "ciego", roof: { type: "flat", color: "#b9bcbd" }, main: true },
      { x: 7, z: 2, w: 5, d: 6, h: 7, floors: 2, wall: "#3d6e94", win: "#bfe3f2", frame: "#2a2622", style: "bande", door: true, roof: { type: "flat", color: flatGrey } }],
      extras: [{ k: "enfriadoras", n: 5, y: -1 }, { k: "coche", x: 7, z: 8, c: "#ffffff" }] },
    { label: "Centro de datos blanco con depósitos", bodies: [{ w: 16, d: 8, h: 6, floors: 1, wall: "#ffffff", style: "ciego", band: "#2fa35b", roof: { type: "flat", color: "#b9bcbd" }, main: true }],
      extras: [{ k: "deposito", x: -10, z: -1 }, { k: "deposito", x: -10, z: 3, c: "#d6edfa" }, { k: "enfriadoras", n: 5, y: 1 }, { k: "generador", x: 5, z: 6.5 }] },
  ],
  fabrica: [
    { label: "Nave en dientes de sierra (interior visible)", bodies: [{ w: 13, d: 8, h: 4.6, wall: "#ece4d2", roof: { type: "saw", color: "#7d8f86" }, main: true }], extras: [] },
    { label: "Nave a dos aguas con silos", bodies: [{ w: 16, d: 10, h: 6, floors: 1, wall: "#dfe7ea", corrugated: true, band: "#4f9fd3", roof: { type: "gable", color: "#8a9aa2", tiles: false, pitch: 0.2 }, main: true }],
      extras: [{ k: "silo", x: -10.5, z: -1 }, { k: "silo", x: -10.5, z: 2.4, h: 6 }, { k: "camion", x: 6, z: 8, r: 1.57 }] },
    { label: "Fábrica de ladrillo con chimenea", bodies: [{ w: 14, d: 9, h: 7, floors: 2, wall: "#b4654a", frame: "#e9e2d0", style: "ladrillo", door: true, roof: { type: "saw", color: "#6f6a63" }, main: true }],
      extras: [{ k: "chimenea-industrial", x: 9, z: -2 }] },
    { label: "Almacén frigorífico con muelles", bodies: [{ w: 18, d: 10, h: 8, floors: 1, wall: "#f3f4f2", corrugated: true, band: "#2fa35b", roof: { type: "flat", color: "#b9bcbd" }, main: true }],
      extras: [{ k: "muelles", z: 5.1, n: 4, w: 14 }, { k: "camion", x: -4, z: 10, r: 0 }] },
    { label: "Industria agroalimentaria", bodies: [{ w: 14, d: 9, h: 6.5, floors: 1, wall: "#f0d39a", corrugated: true, band: "#2fa35b", roof: { type: "gable", color: "#a94e33", tiles: false, pitch: 0.22 }, main: true }],
      extras: [{ k: "deposito", x: 9.5, z: -2, c: "#d9dee0" }, { k: "deposito", x: 9.5, z: 2 }, { k: "silo", x: -9.5, z: 0, h: 8, c: "#e9e2d0" }] },
  ],
};
