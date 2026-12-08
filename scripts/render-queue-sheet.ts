/**
 * Planche de contrôle de la file : une image par épisode (au milieu de la « regla », carte visible).
 * Prérequis : out/<id>/props.json (tts.py + build-story-props.ts). Usage : npx tsx scripts/render-queue-sheet.ts [--ids cae-001,cae-002]
 * Sortie : out/sheet/<id>.jpg puis assemblage ffmpeg dans docs/stills/file-<n>.jpg (20 épisodes par planche).
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";

const ROOT = path.resolve(import.meta.dirname, "..");
const arg = (k: string) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : undefined; };
const all = JSON.parse(fs.readFileSync(path.join(ROOT, "content/stories.json"), "utf8")).map((s: any) => s.id as string);
const ids: string[] = arg("ids")?.split(",") ?? all;
const browserExecutable = process.env.REMOTION_BROWSER || null;
const chromiumOptions = { gl: "swangle" as const };
const serveUrl = await bundle({ entryPoint: path.join(ROOT, "src/index.ts"), publicDir: path.join(ROOT, "public") });
const dir = path.join(ROOT, "out/sheet");
fs.mkdirSync(dir, { recursive: true });
for (const id of ids) {
  const inputProps = JSON.parse(fs.readFileSync(path.join(ROOT, "out", id, "props.json"), "utf8"));
  const regla = inputProps.segments.find((s: any) => s.beat === "regla");
  const frame = Math.round(((regla.cards[0]?.at ?? regla.start) + 1.2) * 30);
  const composition = await selectComposition({ serveUrl, id: "StoryVideo", inputProps, browserExecutable, chromiumOptions });
  const png = path.join(dir, `${id}.png`);
  await renderStill({ composition, serveUrl, inputProps, browserExecutable, chromiumOptions, frame, output: png, scale: 0.25 });
  console.log(`[sheet] ${id}`);
}
// Assemblage : 10 colonnes x 2 lignes par planche, numéro de l'épisode en bas
const chunk = 20;
for (let p = 0; p * chunk < ids.length; p++) {
  const part = ids.slice(p * chunk, (p + 1) * chunk);
  const inputs = part.flatMap((id) => ["-i", path.join(dir, `${id}.png`)]);
  const lab = part.map((id, i) => `[${i}]drawtext=text='${id}':x=(w-tw)/2:y=h-34:fontsize=22:fontcolor=white:box=1:boxcolor=black@0.6:boxborderw=6[v${i}]`).join(";");
  const n = part.length, cols = Math.min(10, n), rows = Math.ceil(n / cols);
  const layout = part.map((_, i) => `${(i % cols) * 270}_${Math.floor(i / cols) * 480}`).join("|");
  execFileSync("ffmpeg", ["-v", "error", "-y", ...inputs, "-filter_complex", `${lab};${part.map((_, i) => `[v${i}]`).join("")}xstack=inputs=${n}:layout=${layout}:fill=white`, "-q:v", "3", path.join(ROOT, `docs/stills/file-${p + 1}.jpg`)]);
  console.log(`[sheet] docs/stills/file-${p + 1}.jpg (${rows} x ${cols})`);
}
