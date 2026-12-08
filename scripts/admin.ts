/**
 * Actions ponctuelles sur la Page Facebook (token lu dans les secrets GitHub, jamais affiché).
 * npx tsx scripts/admin.ts status <video_id>   : état d'un Reel (programmé, publié, introuvable)
 * npx tsx scripts/admin.ts delete <video_id>   : supprime un Reel (ex. doublon programmé)
 * npx tsx scripts/admin.ts upcoming            : Reels programmés à venir d'après content/history.json
 */
import fs from "node:fs";
import cfg from "../config/platforms.json" with { type: "json" };
import { request } from "../publishers/http";

const GRAPH = `https://graph.facebook.com/${cfg.facebook.graphVersion}`;
const token = process.env.FB_PAGE_TOKEN!;
const [action, id] = process.argv.slice(2);
const q = (o: Record<string, string>) => new URLSearchParams({ ...o, access_token: token }).toString();

async function status(v: string) {
  try {
    const r = await request(`${GRAPH}/${v}?${q({ fields: "status,permalink_url,description,created_time" })}`, { timeoutMs: 30_000 }, 1);
    const st = r.status ?? {};
    console.log(`[admin] ${v} : video_status=${st.video_status} publication=${st.publishing_phase?.status ?? "?"}${st.publishing_phase?.publish_status ? ` (${st.publishing_phase.publish_status})` : ""} ${st.publishing_phase?.publish_time ? `à ${st.publishing_phase.publish_time}` : ""}`);
    console.log(`[admin]   « ${(r.description ?? "").slice(0, 70)}… »`);
  } catch (e: any) {
    console.log(`[admin] ${v} : introuvable ou supprimé (${String(e.message).slice(0, 120)})`);
  }
}

if (!token) { console.error("FB_PAGE_TOKEN absent"); process.exit(1); }
if (action === "status" && id) await status(id);
else if (action === "delete" && id) {
  await status(id);
  const r = await request(`${GRAPH}/${id}?${q({})}`, { method: "DELETE", timeoutMs: 30_000 }, 1);
  console.log(`[admin] suppression de ${id} : ${JSON.stringify(r)}`);
  await status(id);
} else if (action === "upcoming") {
  const h = JSON.parse(fs.readFileSync("content/history.json", "utf8"));
  const now = new Date().toISOString();
  const up = h.runs.filter((r: any) => r.scheduledFor && r.scheduledFor > now && r.platforms?.facebook?.status === "success");
  if (!up.length) console.log("[admin] aucun Reel programmé à venir dans l'historique");
  for (const r of up) { console.log(`[admin] ${r.scheduledFor} ${r.slot} ${r.id}`); await status(r.platforms.facebook.remoteId); }
} else { console.error("usage : status <id> | delete <id> | upcoming"); process.exit(1); }
