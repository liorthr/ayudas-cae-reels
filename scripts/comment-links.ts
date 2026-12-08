/**
 * Ajoute un commentaire « lien vers ayudas-cae.es » sous chaque vidéo sortie, sur Facebook et YouTube.
 * Une vidéo programmée n'accepte pas de commentaire avant sa sortie : chaque passage du workflow commente
 * les vidéos sorties depuis au moins 5 min et pas encore commentées (5 essais maximum par vidéo).
 * - Facebook : POST /{video-id}/comments (token de Page, permission pages_manage_engagement)
 * - YouTube  : POST commentThreads?part=snippet (scope youtube.force-ssl, 50 unités de quota)
 * Usage : npx tsx scripts/comment-links.ts   (DRY_RUN=true : affiche sans publier)
 */
import cfg from "../config/platforms.json" with { type: "json" };
import { request, log } from "../publishers/http";
import { loadHistory, saveHistory, enabledPlatforms, type CommentRecord } from "./lib/history";
import type { Platform } from "../publishers/types";

type Conf = { enabled: boolean; since: string; message: string };
const dry = process.env.DRY_RUN === "true";
const MAX = 5;

/** Poste le commentaire ; renvoie son id. null = impossible pour l'instant sans compter d'essai (droit manquant). */
const posters: Partial<Record<Platform, { ready: () => boolean; post: (videoId: string, msg: string) => Promise<string | null> }>> = {
  facebook: {
    ready: () => !!process.env.FB_PAGE_TOKEN,
    post: async (videoId, message) => {
      const r = await request(`https://graph.facebook.com/${cfg.facebook.graphVersion}/${videoId}/comments`, {
        method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ message, access_token: process.env.FB_PAGE_TOKEN! }), timeoutMs: 30_000,
      }, 2);
      return r.id;
    },
  },
  youtube: {
    ready: () => !!process.env.YT_REFRESH_TOKEN,
    post: async (videoId, textOriginal) => {
      const yt = await import("../publishers/youtube");
      const token = await yt.youtubeAccessToken();
      if (!yt.youtubeScopes.includes("youtube.force-ssl")) {
        log("commentaire", "YouTube : droit youtube.force-ssl manquant, relancez scripts/setup/youtube-auth.sh sur votre ordinateur");
        return null;
      }
      const r = await request("https://www.googleapis.com/youtube/v3/commentThreads?part=snippet", {
        method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ snippet: { videoId, topLevelComment: { snippet: { textOriginal } } } }), timeoutMs: 30_000,
      }, 2);
      return r.id;
    },
  },
};

const h = loadHistory();
const now = Date.now();
let changed = false, todo = 0;
for (const p of enabledPlatforms()) {
  const conf = (cfg as any)[p]?.linkComment as Conf | undefined;
  const poster = posters[p];
  if (!conf?.enabled || !poster) continue;
  if (!dry && !poster.ready()) { log("commentaire", `${p} : identifiants absents, ignoré`); continue; }
  for (const run of h.runs) {
    const rec = run.platforms[p];
    if (rec?.status !== "success" || !rec.remoteId) continue;
    const live = Date.parse(run.scheduledFor ?? rec.at);
    if (live < Date.parse(conf.since) || live > now - 5 * 60_000) continue;
    const c: CommentRecord = run.comments?.[p] ?? { attempts: 0, at: "" };
    if (c.id || c.attempts >= MAX) continue;
    todo++;
    if (dry) { log("commentaire", `[dry-run] ${p} ${run.id} (${run.date} ${run.slot ?? "matin"}) : « ${conf.message} »`); continue; }
    try {
      const id = await poster.post(rec.remoteId, conf.message);
      if (id === null) break; // droit manquant : on réessaiera après réautorisation, sans consommer d'essai
      (run.comments ??= {})[p] = { id, attempts: c.attempts + 1, at: new Date().toISOString() };
      log("commentaire", `${p} ${run.id} : lien ajouté sous ${rec.url ?? rec.remoteId} (commentaire ${id})`);
    } catch (e: any) {
      (run.comments ??= {})[p] = { attempts: c.attempts + 1, at: new Date().toISOString(), error: String(e?.message ?? e).slice(0, 300) };
      log("commentaire", `${p} ${run.id} : échec (essai ${c.attempts + 1}/${MAX}) ${e?.message ?? e}`);
    }
    changed = true;
  }
}
if (changed) saveHistory(h);
if (!todo) log("commentaire", "aucune vidéo en attente de commentaire");
