/**
 * Contrôle qualité avant publication : npx tsx scripts/qc.ts --id cae-001
 * Échoue (code 4) si : durée hors [45, 65] s (config/voice.json ; --min/--max), fichier vide, résolution/fps/codec incorrects,
 * audio non AAC stéréo 48 kHz, images clés espacées de plus de 5 s, CTA absent, silencieux ou altéré (hash du mp3 figé).
 */
import { execFileSync, spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const arg = (k: string) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : undefined; };
const id = arg("id")!;
const VOICE = JSON.parse(fs.readFileSync(path.join(ROOT, "config/voice.json"), "utf8"));
const MIN = Number(arg("min") ?? VOICE.min_total_s), MAX = Number(arg("max") ?? VOICE.max_total_s);
const video = path.join(ROOT, "out", id, "video.mp4");
const errors: string[] = [];
const ok = (c: boolean, m: string) => { if (!c) errors.push(m); };

ok(fs.existsSync(video) && fs.statSync(video).size > 100_000, "fichier MP4 absent ou vide");
if (!errors.length) {
  const probe = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", video]).toString());
  const v = probe.streams.find((s: any) => s.codec_type === "video");
  const a = probe.streams.find((s: any) => s.codec_type === "audio");
  const dur = parseFloat(probe.format.duration);
  ok(dur >= MIN && dur <= MAX, `durée ${dur.toFixed(2)} s hors [${MIN}, ${MAX}]`);
  ok(v?.width === 1080 && v?.height === 1920, `résolution ${v?.width}x${v?.height}`);
  ok(v?.codec_name === "h264", `codec vidéo ${v?.codec_name}`);
  ok(v?.r_frame_rate === "30/1", `fps ${v?.r_frame_rate}`);
  ok(a?.codec_name === "aac", `audio absent ou non AAC (${a?.codec_name})`);
  ok(a?.channels === 2 && a?.sample_rate === "48000", `audio attendu stéréo 48 kHz (${a?.channels} canaux, ${a?.sample_rate} Hz)`);
  const kf = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v", "-skip_frame", "nokey", "-show_entries", "frame=pts_time", "-of", "csv=p=0", video])
    .toString().trim().split("\n").map((l) => parseFloat(l));
  const maxGap = Math.max(...kf.map((t, i) => (i ? t - kf[i - 1] : t)), dur - kf[kf.length - 1]);
  ok(maxGap <= 5.01, `images clés espacées de ${maxGap.toFixed(1)} s (5 s max)`);
  // CTA figé : hash du mp3 = hash enregistré = hash utilisé pour la voix de l'épisode
  const voice = JSON.parse(fs.readFileSync(path.join(ROOT, "out", id, "voice.json"), "utf8"));
  const ctaId = voice.cta.id;
  const timings = JSON.parse(fs.readFileSync(path.join(ROOT, `assets/audio/cta-${ctaId}.timings.json`), "utf8"));
  const sha = crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT, `assets/audio/cta-${ctaId}.mp3`))).digest("hex");
  ok(sha === timings.sha256 && voice.cta.sha256 === sha, `cta-${ctaId}.mp3 altéré (hash différent)`);
  ok(dur - voice.ctaStart >= timings.duration && dur - voice.ctaStart <= timings.duration + 1.5, "CTA absent de la fin de la vidéo");
  const vd = spawnSync("ffmpeg", ["-hide_banner", "-ss", String(voice.ctaStart + 0.3), "-t", String(Math.min(3, timings.duration - 0.4)), "-i", video, "-af", "volumedetect", "-f", "null", "-"]).stderr.toString();
  const mean = parseFloat(vd.match(/mean_volume: (-?[\d.]+) dB/)?.[1] ?? "-99");
  ok(mean > -40, `audio du CTA silencieux (${mean} dB)`);
  console.log(`[qc] ${id} : ${dur.toFixed(2)} s, ${v.width}x${v.height} ${v.codec_name} ${v.r_frame_rate}, audio ${a?.codec_name} ${a?.channels}ch ${a?.sample_rate} Hz, images clés ≤ ${maxGap.toFixed(1)} s, CTA ${ctaId} à ${voice.ctaStart} s (${mean} dB)`);
}
if (errors.length) { console.error(`[qc] ÉCHEC ${id} :\n - ${errors.join("\n - ")}`); process.exit(4); }
console.log(`[qc] OK ${id}`);
