/** Rendu des images fixes de style (docs/stills/*.png) : npx tsx scripts/render-stills.ts [id ...] */
import path from "node:path";
import fs from "node:fs";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";

const ROOT = path.resolve(import.meta.dirname, "..");
const ids = process.argv.slice(2).length ? process.argv.slice(2) : ["MascotA", "MascotB", "MascotC", "MascotCompare", "DecorNave"];
const browserExecutable = process.env.REMOTION_BROWSER || null;
const out = path.join(ROOT, "docs/stills");
fs.mkdirSync(out, { recursive: true });
const serveUrl = await bundle({ entryPoint: path.join(ROOT, "src/index.ts"), publicDir: path.join(ROOT, "public") });
for (const id of ids) {
  const t0 = Date.now();
  const composition = await selectComposition({ serveUrl, id, browserExecutable });
  await renderStill({ composition, serveUrl, browserExecutable, output: path.join(out, `${id}.png`), imageFormat: "png" });
  console.log(`[still] ${id} en ${Date.now() - t0} ms`);
}
