/**
 * Facebook : Reel sur une Page via l'API Reels (Graph API).
 * Doc vérifiée le 2026-11-20 : https://developers.facebook.com/docs/video-api/guides/reels-publishing
 * 1) POST /{page-id}/video_reels upload_phase=start  -> video_id
 * 2) POST https://rupload.facebook.com/video-upload/{version}/{video_id}  (octet-stream, offset, file_size)
 * 3) POST /{page-id}/video_reels upload_phase=finish, video_state=PUBLISHED (ou SCHEDULED + scheduled_publish_time), description
 * Permissions : pages_show_list, pages_read_engagement, pages_manage_posts. Token de Page longue durée.
 */
import fs from "node:fs";
import cfg from "../config/platforms.json" with { type: "json" };
import { request, log, sleep } from "./http";
import type { Publisher, PublishResult } from "./types";

const V = cfg.facebook.graphVersion;
const GRAPH = `https://graph.facebook.com/${V}`;
const env = () => ({ pageId: process.env.FB_PAGE_ID!, token: process.env.FB_PAGE_TOKEN! });
const reelUrl = (id: string) => `https://www.facebook.com/reel/${id}`;

async function status(videoId: string) {
  const { token } = env();
  const r = await request(`${GRAPH}/${videoId}?fields=status&access_token=${encodeURIComponent(token)}`, { timeoutMs: 30_000 });
  return r?.status ?? {};
}

export const facebook: Publisher = {
  name: "facebook",
  requiredEnv: ["FB_PAGE_ID", "FB_PAGE_TOKEN"],

  async checkPrevious(videoId) {
    try {
      const s = await status(videoId);
      const pub = s?.publishing_phase?.status;
      // Publié, ou programmé avec traitement terminé (la vidéo existe déjà : ne pas la renvoyer)
      if (pub === "complete" || s?.video_status === "ready" || s?.processing_phase?.status === "complete") return { id: videoId, url: reelUrl(videoId) };
    } catch { /* vidéo inconnue ou supprimée : on republie */ }
    return null;
  },

  async publish({ videoPath, caption, onRemoteId, scheduleAt }): Promise<PublishResult> {
    const { pageId, token } = env();
    const size = fs.statSync(videoPath).size;

    // 1. Démarrage
    const start = await request(`${GRAPH}/${pageId}/video_reels`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ upload_phase: "start", access_token: token }),
    });
    const videoId: string = start.video_id;
    if (!videoId) throw new Error("Facebook : pas de video_id au démarrage");
    onRemoteId?.(videoId);
    log("facebook", `session ouverte, video_id=${videoId}`);

    // 2. Envoi du fichier (reprise sur offset si interrompu)
    const data = fs.readFileSync(videoPath);
    let offset = 0;
    for (let i = 0; i < 3; i++) {
      try {
        await request(`https://rupload.facebook.com/video-upload/${V}/${videoId}`, {
          method: "POST",
          headers: { Authorization: `OAuth ${token}`, offset: String(offset), file_size: String(size), "Content-Type": "application/octet-stream" },
          body: data.subarray(offset), timeoutMs: 300_000,
        }, 1);
        break;
      } catch (e) {
        if (i === 2) throw e;
        const s = await status(videoId).catch(() => ({}));
        offset = Number((s as any)?.uploading_phase?.bytes_transfered ?? 0);
        log("facebook", `reprise de l'envoi à l'octet ${offset}`);
        await sleep(3000);
      }
    }
    log("facebook", `fichier envoyé (${(size / 1e6).toFixed(1)} Mo)`);

    // 3. Finalisation avec publication
    const fin = await request(`${GRAPH}/${pageId}/video_reels`, {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        access_token: token, video_id: videoId, upload_phase: "finish", description: caption,
        ...(scheduleAt ? { video_state: "SCHEDULED", scheduled_publish_time: String(scheduleAt) } : { video_state: "PUBLISHED" }),
      }),
    }, 1); // pas de nouvel essai automatique : on vérifie l'état ci-dessous pour éviter tout doublon
    if (!fin?.success) throw new Error(`Facebook : finalisation refusée ${JSON.stringify(fin)}`);

    // Suivi du traitement (jusqu'à 10 min)
    for (let i = 0; i < 60; i++) {
      const s: any = await status(videoId).catch(() => ({}));
      const err = s?.processing_phase?.error?.message || s?.publishing_phase?.error?.message;
      if (err) throw new Error(`Facebook : ${err}`);
      if (scheduleAt && (s?.processing_phase?.status === "complete" || s?.publishing_phase?.status === "complete")) {
        log("facebook", `Reel PROGRAMMÉ pour ${new Date(scheduleAt * 1000).toISOString()} (visible à cette heure-là)`);
        break;
      }
      if (!scheduleAt && s?.publishing_phase?.status === "complete") { log("facebook", "Reel publié"); break; }
      if (i === 59) log("facebook", "publication demandée, traitement encore en cours (vérifier la Page)");
      await sleep(Number(process.env.PUBLISH_POLL_MS || 10_000));
    }
    return { id: videoId, url: reelUrl(videoId) };
  },
};
