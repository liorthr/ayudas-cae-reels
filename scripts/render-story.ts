/**
 * Rendu d'un épisode : npx tsx scripts/render-story.ts --id cae-001 [--frames 0,300,900] (images de contrôle seulement)
 * H.264 crf 20, image clé toutes les 2 s (gopSize 60), AAC 48 kHz stéréo 192 kb/s. 3D en GL logiciel (swangle).
 */
import path from "node:path";
import fs from "node:fs";
import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer";

const arg = (k: string) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : undefined; };
const id = arg("id")!;
const ROOT = path.resolve(import.meta.dirname, "..");
const outDir = path.join(ROOT, "out", id);
const inputProps = JSON.parse(fs.readFileSync(path.join(outDir, "props.json"), "utf8"));
const browserExecutable = process.env.REMOTION_BROWSER || null;
const chromiumOptions = { gl: "swangle" as const };
const t0 = Date.now();
const serveUrl = await bundle({ entryPoint: path.join(ROOT, "src/index.ts"), publicDir: path.join(ROOT, "public") });
const composition = await selectComposition({ serveUrl, id: "StoryVideo", inputProps, browserExecutable, chromiumOptions });
const frames = arg("frames");
if (frames) {
  for (const f of frames.split(",").map(Number)) {
    const output = path.join(outDir, `frame-${String(f).padStart(4, "0")}.png`);
    await renderStill({ composition, serveUrl, inputProps, browserExecutable, chromiumOptions, frame: f, output });
    console.log(`[render] ${output}`);
  }
  process.exit(0);
}
let last = -1;
await renderMedia({
  composition, serveUrl, inputProps, browserExecutable, chromiumOptions,
  codec: "h264", audioCodec: "aac", pixelFormat: "yuv420p", crf: 20, gopSize: 60, audioBitrate: "192k", sampleRate: 48000,
  concurrency: Number(process.env.RENDER_CONCURRENCY || 2), timeoutInMilliseconds: 120_000,
  outputLocation: path.join(outDir, "video.mp4"),
  onProgress: ({ progress }) => { const p = Math.floor(progress * 10); if (p !== last) { last = p; console.log(`[render] ${p * 10}%`); } },
});
console.log(`[render] ${id} : ${composition.durationInFrames} images en ${((Date.now() - t0) / 1000).toFixed(0)} s`);
