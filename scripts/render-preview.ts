/** Aperçu du style (10 s, sans voix) : npx tsx scripts/render-preview.ts [--frames 0-299] [--still 90,150]
 * 3D en GL logiciel « swangle » (comme sur les runners GitHub), dpr 0,7, ombres 1024. */
import path from "node:path";
import fs from "node:fs";
import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer";

const ROOT = path.resolve(import.meta.dirname, "..");
const arg = (k: string) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : undefined; };
const browserExecutable = process.env.REMOTION_BROWSER || null;
const chromiumOptions = { gl: "swangle" as const };
const out = path.join(ROOT, "out/preview");
fs.mkdirSync(out, { recursive: true });
const serveUrl = await bundle({ entryPoint: path.join(ROOT, "src/index.ts"), publicDir: path.join(ROOT, "public") });
const composition = await selectComposition({ serveUrl, id: "Preview3D", browserExecutable, chromiumOptions });
const stills = arg("still");
if (stills) {
  for (const f of stills.split(",").map(Number)) {
    await renderStill({ composition, serveUrl, browserExecutable, chromiumOptions, frame: f, output: path.join(out, `frame-${f}.png`), imageFormat: "png", timeoutInMilliseconds: 120_000 });
    console.log(`[preview] image ${f}`);
  }
} else {
  const t0 = Date.now();
  const fr = arg("frames")?.split("-").map(Number) as [number, number] | undefined;
  await renderMedia({
    composition, serveUrl, browserExecutable, chromiumOptions, frameRange: fr ?? null,
    codec: "h264", pixelFormat: "yuv420p", crf: 20, gopSize: 60, concurrency: Number(process.env.RENDER_CONCURRENCY || 2), timeoutInMilliseconds: 120_000,
    outputLocation: path.join(out, "preview.mp4"),
  });
  console.log(`[preview] ${composition.durationInFrames} images en ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
