/**
 * Publie la vidéo d'un sujet sur les plateformes de ENABLED_PLATFORMS (par défaut : facebook).
 * Usage : npx tsx scripts/publish.ts --id cae-001 [--dry-run]
 * - Idempotent : une plateforme déjà réussie pour ce sujet n'est jamais republiée, même si le job est relancé.
 * - Un échec sur une plateforme ne bloque pas les autres.
 * - --dry-run : aucun appel de publication ; écrit out/<id>/captions.json.
 * Codes : 0 tout publié, 4 contrôle qualité KO, 5 au moins une plateforme en échec, 1 erreur.
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { ROOT, loadHistory, saveHistory, enabledPlatforms, todayMadrid, upsertRun, lastRecord, type Slot } from "./lib/history";
import { PLATFORMS, type Platform, type Publisher } from "../publishers/types";
import { redact, log } from "../publishers/http";
import { buildCaption } from "./lib/captions";

const arg = (k: string) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : undefined; };
const id = arg("id");
const dryRun = process.argv.includes("--dry-run") || process.env.DRY_RUN === "true";
if (!id) { console.error("usage: --id <id> [--dry-run]"); process.exit(1); }

const queue = JSON.parse(fs.readFileSync(path.resolve(ROOT, process.env.QUEUE_FILE || "content/stories.json"), "utf8"));
const entry = queue.find((e: any) => e.id === id);
if (!entry) { console.error(`[publish] ${id} absent de la file`); process.exit(1); }
const outDir = path.join(ROOT, "out", id);
const videoPath = path.join(outDir, "video.mp4");


const platforms = enabledPlatforms();
const unknown = platforms.filter((p) => !PLATFORMS.includes(p));
if (unknown.length) { console.error(`[publish] plateformes inconnues : ${unknown.join(", ")}`); process.exit(1); }

// Garde-fou : jamais de publication hors 45-65 s, sans CTA figé intact ou sans son
const qc = spawnSync(process.execPath, [path.join(ROOT, "node_modules/tsx/dist/cli.mjs"), path.join(ROOT, "scripts/qc.ts"), "--id", id], { stdio: "inherit" });
if (qc.status !== 0) { console.error("[publish] contrôle qualité KO : publication annulée"); process.exit(4); }

const captions = Object.fromEntries(PLATFORMS.map((p) => [p, buildCaption(entry, p)]));
fs.writeFileSync(path.join(outDir, "captions.json"), JSON.stringify(captions, null, 2));

if (dryRun) {
  console.log(`[publish] DRY RUN ${id} : aucune publication. Vidéo : out/${id}/video.mp4, légendes : out/${id}/captions.json`);
  for (const p of platforms) console.log(`\n--- ${p} ---\n${captions[p]}`);
  process.exit(0);
}

const loaders: Record<Platform, () => Promise<Publisher>> = {
  facebook: async () => (await import("../publishers/facebook")).facebook,
  instagram: async () => (await import("../publishers/instagram")).instagram,
  tiktok: async () => (await import("../publishers/tiktok")).tiktok,
  youtube: async () => (await import("../publishers/youtube")).youtube,
};

const h = loadHistory();
const scheduleAt = process.env.SCHEDULE_AT ? Number(process.env.SCHEDULE_AT) : undefined;
const run = upsertRun(h, id, process.env.SLOT_DATE || todayMadrid(), (process.env.SLOT as Slot) || "matin");
if (scheduleAt) run.scheduledFor = new Date(scheduleAt * 1000).toISOString();
const now = () => new Date().toISOString();
let failures = 0;

for (const p of platforms) {
  const prev = lastRecord(h, id, p);
  if (prev?.status === "success") { log(p, `déjà publié (${prev.url}) : ignoré`); continue; }
  try {
    const pub = await loaders[p]();
    const missing = pub.requiredEnv.filter((k) => !process.env[k]);
    if (missing.length) throw new Error(`secret(s) manquant(s) : ${missing.join(", ")}`);
    if (prev?.remoteId && pub.checkPrevious) {
      const done = await pub.checkPrevious(prev.remoteId);
      if (done) {
        run.platforms[p] = { status: "success", remoteId: done.id, url: done.url, at: now() };
        saveHistory(h); log(p, `tentative précédente déjà publiée : ${done.url}`); continue;
      }
    }
    run.platforms[p] = { status: "pending", at: now() };
    saveHistory(h);
    const res = await pub.publish({
      videoPath, caption: captions[p], entryId: id, previousRemoteId: prev?.remoteId, scheduleAt: p === "facebook" || p === "youtube" ? scheduleAt : undefined,
      title: entry.captions.youtube_title, tags: entry.hashtags,
      onRemoteId: (rid) => { run.platforms[p] = { status: "pending", remoteId: rid, at: now() }; saveHistory(h); },
    });
    run.platforms[p] = { status: "success", remoteId: res.id, url: res.url, at: now() };
    saveHistory(h);
    log(p, `OK ${res.url}`);
    if (p === "tiktok" && res.url.startsWith("tiktok:brouillon")) {
      // L'API brouillon ne transmet pas la légende : on la fournit pour copier-coller dans l'app TikTok.
      fs.writeFileSync(path.join(outDir, "tiktok-caption.txt"), captions.tiktok);
    }
  } catch (e: any) {
    failures++;
    const msg = redact(String(e?.message ?? e)).slice(0, 500);
    run.platforms[p] = { ...run.platforms[p], status: "failed", at: now(), error: msg };
    saveHistory(h);
    console.error(`[${p}] ÉCHEC : ${msg}`);
  }
}
process.exit(failures ? 5 : 0);
