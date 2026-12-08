/** Planche des 30 décors (6 types × 5 variantes), ciel et sol variés : out/scenes/*.png + docs/stills/decors-*.png
 * Usage : npx tsx scripts/render-scene-sheet.ts [type...] */
import path from "node:path";
import fs from "node:fs";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import { BUILDING_TYPES, CATALOG } from "../src/three/buildings/catalog";
import { SKIES } from "../src/three/world/sky";
import { GROUNDS } from "../src/three/world/tex";

const ROOT = path.resolve(import.meta.dirname, "..");
const types = process.argv.slice(2).length ? process.argv.slice(2) : [...BUILDING_TYPES];
const browserExecutable = process.env.REMOTION_BROWSER || null;
const chromiumOptions = { gl: "swangle" as const };
const out = path.join(ROOT, "out/scenes");
fs.mkdirSync(out, { recursive: true });
const serveUrl = await bundle({ entryPoint: path.join(ROOT, "src/index.ts"), publicDir: path.join(ROOT, "public") });
let n = 0;
for (const [bi, b] of BUILDING_TYPES.entries()) {
  if (!types.includes(b)) continue;
  for (let v = 0; v < 5; v++) {
    const i = bi * 5 + v;
    const scene = { building: b, variant: v, sky: SKIES[(i * 3) % SKIES.length], ground: GROUNDS[(i * 2 + bi) % GROUNDS.length], seed: i + 1 };
    const inputProps = { scene, label: `${b} ${v + 1} · ${scene.sky} · ${scene.ground}\n${CATALOG[b][v].label}` };
    const composition = await selectComposition({ serveUrl, id: "SceneStill", inputProps, browserExecutable, chromiumOptions });
    const t0 = Date.now();
    await renderStill({ composition, serveUrl, inputProps, browserExecutable, chromiumOptions, output: path.join(out, `${b}-${v + 1}.png`), imageFormat: "jpeg", jpegQuality: 85, timeoutInMilliseconds: 120_000 });
    console.log(`[scene] ${b}-${v + 1} ${scene.sky}/${scene.ground} ${Date.now() - t0} ms`); n++;
  }
}
console.log(`[scene] ${n} images`);
