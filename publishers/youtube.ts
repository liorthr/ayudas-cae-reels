/**
 * YouTube Shorts : YouTube Data API v3, videos.insert en envoi « resumable ».
 * Doc vérifiée le 2026-11-29 : https://developers.google.com/youtube/v3/docs/videos/insert
 * - Vidéo verticale de moins de 3 min = Short.
 * - Publication programmée : status.privacyStatus = "private" + status.publishAt (ISO 8601) ; YouTube la rend publique à l'heure dite.
 * - Depuis le 2026-11-02, les projets API non audités ne sont plus bloqués en privé (revision history).
 * - status.containsSyntheticMedia = true : voix de synthèse déclarée.
 * Authentification : OAuth « application de bureau », refresh token stocké dans YT_REFRESH_TOKEN.
 */
import fs from "node:fs";
import cfg from "../config/platforms.json" with { type: "json" };
import { request, log, redact, sleep } from "./http";
import type { Publisher, PublishResult } from "./types";

const API = "https://www.googleapis.com/youtube/v3";
const UPLOAD = "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status";
const shortsUrl = (id: string) => `https://www.youtube.com/shorts/${id}`;
let cachedToken: string | null = null;
/** Droits accordés au token (ex. youtube.force-ssl, nécessaire pour commenter). */
export let youtubeScopes = "";

export async function youtubeAccessToken(): Promise<string> {
  if (cachedToken) return cachedToken;
  const { YT_CLIENT_ID: id, YT_CLIENT_SECRET: secret, YT_REFRESH_TOKEN: refresh } = process.env;
  if (!id || !secret || !refresh) throw new Error("YT_CLIENT_ID / YT_CLIENT_SECRET / YT_REFRESH_TOKEN manquant(s)");
  const r = await request("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: id, client_secret: secret, refresh_token: refresh, grant_type: "refresh_token" }),
  });
  if (!r?.access_token) throw new Error(`YouTube : rafraîchissement refusé (${r?.error ?? "?"} ${r?.error_description ?? ""})`);
  if (!String(r.scope ?? "").includes("youtube.upload")) throw new Error("YouTube : le token n'a pas le droit youtube.upload");
  youtubeScopes = String(r.scope ?? "");
  cachedToken = r.access_token;
  return cachedToken!;
}

/** Titre YouTube : 100 caractères max, sans < >. */
export const ytTitle = (t: string) => {
  const clean = t.replace(/[<>]/g, "").replace(/\s+/g, " ").trim();
  return clean.length <= 95 ? clean : clean.slice(0, 92).replace(/\s+\S*$/, "") + "…";
};

async function startSession(token: string, size: number, meta: unknown): Promise<string> {
  let last: unknown;
  for (let i = 1; i <= 3; i++) {
    try {
      const res = await fetch(UPLOAD, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Length": String(size), "X-Upload-Content-Type": "video/mp4" },
        body: JSON.stringify(meta), signal: AbortSignal.timeout(60_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} ${redact((await res.text()).slice(0, 300))}`);
      const loc = res.headers.get("location");
      if (!loc) throw new Error("pas d'URL d'envoi (Location)");
      return loc;
    } catch (e) { last = e; log("youtube", `ouverture de session, essai ${i}/3 : ${redact(String((e as Error).message))}`); await sleep(2000 * i); }
  }
  throw last;
}

export const youtube: Publisher = {
  name: "youtube",
  requiredEnv: ["YT_CLIENT_ID", "YT_CLIENT_SECRET", "YT_REFRESH_TOKEN"],

  async checkPrevious(videoId) {
    try {
      const token = await youtubeAccessToken();
      const r = await request(`${API}/videos?part=status&id=${encodeURIComponent(videoId)}`, { headers: { Authorization: `Bearer ${token}` } }, 1);
      if (r?.items?.length && r.items[0].status?.uploadStatus !== "failed" && r.items[0].status?.uploadStatus !== "rejected") return { id: videoId, url: shortsUrl(videoId) };
    } catch { /* inconnue : on renvoie */ }
    return null;
  },

  async publish({ videoPath, caption, title, tags, onRemoteId, scheduleAt }): Promise<PublishResult> {
    const token = await youtubeAccessToken();
    const data = fs.readFileSync(videoPath);
    const future = scheduleAt && scheduleAt * 1000 > Date.now() + 5 * 60_000;
    const meta = {
      snippet: {
        title: ytTitle(title ?? caption.split("\n")[0]),
        description: caption.slice(0, 4900),
        tags: (tags ?? []).map((t) => t.replace(/^#/, "")).slice(0, 15),
        categoryId: (cfg as any).youtube.categoryId,
        defaultLanguage: (cfg as any).youtube.language, defaultAudioLanguage: (cfg as any).youtube.language,
      },
      status: {
        privacyStatus: future ? "private" : "public",
        ...(future ? { publishAt: new Date(scheduleAt! * 1000).toISOString() } : {}),
        selfDeclaredMadeForKids: false,
        containsSyntheticMedia: true,
      },
    };
    const uploadUrl = await startSession(token, data.length, meta);
    log("youtube", `session ouverte, envoi de ${(data.length / 1e6).toFixed(1)} Mo`);
    let video: any;
    for (let i = 1; i <= 3; i++) {
      const res = await fetch(uploadUrl, { method: "PUT", headers: { "Content-Type": "video/mp4", "Content-Length": String(data.length) }, body: new Uint8Array(data), signal: AbortSignal.timeout(600_000) }).catch((e) => e as Error);
      if (res instanceof Response && res.ok) { video = await res.json(); break; }
      const msg = res instanceof Response ? `HTTP ${res.status} ${redact((await res.text()).slice(0, 300))}` : String(res.message);
      log("youtube", `envoi, essai ${i}/3 : ${msg}`);
      if (i === 3) throw new Error(`YouTube : envoi impossible (${msg})`);
      await sleep(4000 * i);
    }
    if (!video?.id) throw new Error("YouTube : pas d'identifiant de vidéo en retour");
    onRemoteId?.(video.id);
    log("youtube", future ? `Short PROGRAMMÉ pour ${new Date(scheduleAt! * 1000).toISOString()} : ${shortsUrl(video.id)}` : `Short publié : ${shortsUrl(video.id)}`);
    return { id: video.id, url: shortsUrl(video.id) };
  },
};
