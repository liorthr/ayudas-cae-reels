/**
 * TikTok : Content Posting API (doc vérifiée le 2026-11-20).
 *
 * Deux modes (variable TIKTOK_MODE) :
 * - "inbox" (défaut, conforme sans audit) : la vidéo arrive en BROUILLON dans la boîte de réception TikTok
 *   (scope video.upload). Vous recevez une notification et publiez en 2 touches depuis l'app, avec la légende fournie.
 *   https://developers.tiktok.com/doc/content-posting-api-get-started-upload-content
 * - "direct" (Direct Post, scope video.publish) : publication directe. Sans audit, TikTok impose SELF_ONLY et un compte privé.
 *   https://developers.tiktok.com/doc/content-posting-api-reference-direct-post
 *
 * Envoi : FILE_UPLOAD. Nos MP4 font moins de 5 Mo, donc un seul morceau (chunk_size = video_size),
 * conformément au guide de transfert.
 */
import fs from "node:fs";
import { request, log, sleep } from "./http";
import { getTikTokAccessToken } from "../scripts/refresh-tokens";
import type { Publisher, PublishResult } from "./types";

const API = "https://open.tiktokapis.com/v2";
const mode = () => ((process.env.TIKTOK_MODE ?? "inbox").toLowerCase() === "direct" ? "direct" : "inbox");
const json = (token: string) => ({ Authorization: `Bearer ${token}`, "Content-Type": "application/json; charset=UTF-8" });
const CHUNK_MAX = 64 * 1024 * 1024;

async function tt(path: string, token: string, body: unknown) {
  const r = await request(`${API}${path}`, { method: "POST", headers: json(token), body: JSON.stringify(body ?? {}) });
  if (r?.error?.code && r.error.code !== "ok") throw new Error(`TikTok ${path} : ${r.error.code} ${r.error.message ?? ""}`);
  return r?.data ?? {};
}

async function fetchStatus(token: string, publishId: string) {
  return tt("/post/publish/status/fetch/", token, { publish_id: publishId });
}

function plan(size: number) {
  // Jusqu'à 64 Mo : envoi en un seul morceau. Au-delà : morceaux de 10 Mo (≥ 5 Mo), le dernier absorbe le reste.
  if (size <= CHUNK_MAX) return { chunk: size, count: 1 };
  const chunk = 10 * 1024 * 1024;
  return { chunk, count: Math.floor(size / chunk) };
}

async function upload(uploadUrl: string, data: Buffer) {
  const { chunk, count } = plan(data.length);
  for (let i = 0; i < count; i++) {
    const start = i * chunk;
    const end = i === count - 1 ? data.length : start + chunk; // le dernier morceau absorbe le reste
    await request(uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": "video/mp4", "Content-Length": String(end - start), "Content-Range": `bytes ${start}-${end - 1}/${data.length}` },
      body: new Uint8Array(data.subarray(start, end)), timeoutMs: 300_000,
    });
  }
}

export const tiktok: Publisher = {
  name: "tiktok",
  requiredEnv: ["TIKTOK_CLIENT_KEY", "TIKTOK_CLIENT_SECRET", "TIKTOK_REFRESH_TOKEN", "GH_SECRETS_PAT"],

  async checkPrevious(publishId) {
    try {
      const { token } = await getTikTokAccessToken();
      const s = await fetchStatus(token, publishId);
      if (s.status === "PUBLISH_COMPLETE" || s.status === "SEND_TO_USER_INBOX")
        return { id: publishId, url: s.status === "SEND_TO_USER_INBOX" ? "tiktok:brouillon-dans-la-boite-de-reception" : (process.env.TIKTOK_PROFILE_URL || "https://www.tiktok.com/") };
    } catch { /* inconnu : on renvoie */ }
    return null;
  },

  async publish({ videoPath, caption, onRemoteId }): Promise<PublishResult> {
    const { token } = await getTikTokAccessToken();
    const data = fs.readFileSync(videoPath);
    const { chunk, count } = plan(data.length);
    const source_info = { source: "FILE_UPLOAD", video_size: data.length, chunk_size: chunk, total_chunk_count: count };
    const m = mode();
    let init: any;

    if (m === "direct") {
      // Règles UX TikTok : lire les infos créateur juste avant de publier.
      const info = await tt("/post/publish/creator_info/query/", token, {});
      const privacy = process.env.TIKTOK_PRIVACY_LEVEL || "SELF_ONLY";
      if (!(info.privacy_level_options ?? []).includes(privacy))
        throw new Error(`TikTok : confidentialité ${privacy} non proposée pour ce compte (${(info.privacy_level_options ?? []).join(", ")})`);
      if (info.max_video_post_duration_sec && info.max_video_post_duration_sec < 25) throw new Error("TikTok : durée max du compte trop courte");
      log("tiktok", `compte @${info.creator_username}, confidentialité ${privacy}`);
      init = await tt("/post/publish/video/init/", token, {
        post_info: {
          title: caption, privacy_level: privacy,
          disable_comment: false, disable_duet: false, disable_stitch: false,
          video_cover_timestamp_ms: 1000,
          brand_organic_toggle: true, // contenu qui promeut sa propre activité (divulgation commerciale)
          brand_content_toggle: false,
          is_aigc: true, // voix de synthèse : étiquette « contenu généré par IA »
        },
        source_info,
      });
    } else {
      // Brouillon : l'API ne transmet pas la légende ; elle est fournie à part (résumé du run + Issue).
      init = await tt("/post/publish/inbox/video/init/", token, { source_info });
    }

    const publishId: string = init.publish_id;
    if (!publishId || !init.upload_url) throw new Error("TikTok : init sans publish_id/upload_url");
    onRemoteId?.(publishId);
    log("tiktok", `init OK (${m}), envoi de ${(data.length / 1e6).toFixed(1)} Mo en ${count} morceau(x)`);
    await upload(init.upload_url, data);

    // Suivi (jusqu'à 10 min)
    const target = m === "direct" ? "PUBLISH_COMPLETE" : "SEND_TO_USER_INBOX";
    // Brouillon : TikTok peut mettre longtemps à traiter. Après 5 min sans échec, on considère l'envoi fait
    // (le brouillon arrivera dans la boîte de réception) ; en publication directe, on attend jusqu'à 10 min.
    const maxPolls = m === "direct" ? 60 : 30;
    for (let i = 0; i < maxPolls; i++) {
      await sleep(Number(process.env.PUBLISH_POLL_MS || 10_000));
      const s = await fetchStatus(token, publishId).catch(() => ({}) as any);
      if (s.status === "FAILED") throw new Error(`TikTok : échec du traitement (${s.fail_reason ?? "inconnu"})`);
      if (s.status === target || s.status === "PUBLISH_COMPLETE") {
        log("tiktok", m === "direct" ? "vidéo publiée" : "brouillon envoyé dans la boîte de réception TikTok");
        return { id: publishId, url: m === "direct" ? (process.env.TIKTOK_PROFILE_URL || "https://www.tiktok.com/") : "tiktok:brouillon-dans-la-boite-de-reception" };
      }
    }
    if (m === "inbox") {
      log("tiktok", "brouillon envoyé, traitement TikTok encore en cours : il arrivera dans la boîte de réception");
      return { id: publishId, url: "tiktok:brouillon-dans-la-boite-de-reception" };
    }
    throw new Error("TikTok : traitement trop long (vérifier l'app TikTok)");
  },
};
