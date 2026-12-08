/**
 * Vérifie les tokens Meta (Facebook, et Instagram s'il est activé).
 * Échec (code 6) si un token est invalide, s'il expire dans moins de 10 jours,
 * ou si l'accès aux données (data_access_expires_at) expire dans moins de 10 jours.
 * Le workflow ouvre alors une Issue. Aucun secret n'est affiché.
 */
import cfg from "../config/platforms.json" with { type: "json" };
import { request } from "../publishers/http";
import { enabledPlatforms } from "./lib/history";
import { canWriteSecrets } from "./lib/github-secrets";

const GRAPH = `https://graph.facebook.com/${cfg.facebook.graphVersion}`;
const DAYS = 10;
const problems: string[] = [];
const platforms = enabledPlatforms();
const needsMeta = platforms.includes("facebook") || platforms.includes("instagram");

if (needsMeta) {
  const token = process.env.FB_PAGE_TOKEN;
  if (!token) problems.push("FB_PAGE_TOKEN absent des secrets");
  else {
    try {
      const d = (await request(`${GRAPH}/debug_token?input_token=${encodeURIComponent(token)}&access_token=${encodeURIComponent(token)}`, { timeoutMs: 30_000 })).data ?? {};
      const now = Date.now() / 1000;
      const fmt = (t: number) => (t ? new Date(t * 1000).toISOString().slice(0, 10) : "jamais");
      console.log(`[tokens] Facebook : valide=${d.is_valid}, type=${d.type}, expire=${fmt(d.expires_at)}, accès aux données jusqu'au ${fmt(d.data_access_expires_at)}, permissions=${(d.scopes ?? []).join(",")}`);
      if (!d.is_valid) problems.push(`token Facebook invalide${d.error?.message ? ` (${d.error.message})` : ""}`);
      if (d.expires_at && d.expires_at - now < DAYS * 86400) problems.push(`token Facebook expire le ${fmt(d.expires_at)}`);
      if (d.data_access_expires_at && d.data_access_expires_at - now < DAYS * 86400) problems.push(`accès aux données Facebook expire le ${fmt(d.data_access_expires_at)}`);
      for (const s of ["pages_manage_posts", "pages_read_engagement", "pages_show_list", "pages_manage_engagement"]) if (d.scopes && !d.scopes.includes(s)) problems.push(`permission manquante : ${s}`);
      if (platforms.includes("instagram")) for (const s of ["instagram_basic", "instagram_content_publish"]) if (d.scopes && !d.scopes.includes(s)) problems.push(`permission manquante : ${s}`);
      if (d.profile_id && process.env.FB_PAGE_ID && d.profile_id !== process.env.FB_PAGE_ID) problems.push("le token ne correspond pas à FB_PAGE_ID");
    } catch (e: any) {
      problems.push(`vérification du token Facebook impossible : ${e?.message ?? e}`);
    }
  }
}
if (platforms.includes("tiktok")) {
  // Pas de rafraîchissement ici (rotation du refresh token) : il est fait une seule fois, au moment de publier.
  for (const k of ["TIKTOK_CLIENT_KEY", "TIKTOK_CLIENT_SECRET", "TIKTOK_REFRESH_TOKEN", "GH_SECRETS_PAT"]) if (!process.env[k]) problems.push(`${k} absent des secrets`);
  if (process.env.GH_SECRETS_PAT && !(await canWriteSecrets())) problems.push("GH_SECRETS_PAT invalide, expiré ou sans droit « Secrets : Read and write » sur ce repo");
  else if (process.env.GH_SECRETS_PAT) console.log("[tokens] TikTok : secrets présents, PAT GitHub OK");
}
if (platforms.includes("youtube")) {
  try {
    const yt = await import("../publishers/youtube");
    await yt.youtubeAccessToken();
    console.log(`[tokens] YouTube : autorisation OK (droits : ${yt.youtubeScopes.replace(/https:\/\/www\.googleapis\.com\/auth\//g, "")})`);
    // Le token doit bien publier sur LA chaîne Ayudas CAE (et pas sur une autre chaîne du même compte Google)
    const want = (cfg as any).youtube.channelId as string;
    const me = await request("https://www.googleapis.com/youtube/v3/channels?part=id&mine=true", { headers: { Authorization: `Bearer ${await yt.youtubeAccessToken()}` }, timeoutMs: 30_000 }, 2);
    const got = (me?.items ?? []).map((c: any) => c.id);
    if (!got.includes(want)) problems.push(`YouTube : le token donne accès à ${got.join(", ") || "aucune chaîne"}, pas à la chaîne ${want}`);
    else console.log(`[tokens] YouTube : chaîne ${want} OK`);
    if (!yt.youtubeScopes.includes("youtube.force-ssl")) problems.push("YouTube : droit « youtube.force-ssl » manquant, le commentaire avec le lien ne peut pas être posté (relancer scripts/setup/youtube-auth.sh)");
  } catch (e: any) {
    problems.push(`YouTube : ${e?.message ?? e} (relancer scripts/setup/youtube-auth.sh)`);
  }
}
if (problems.length) {
  console.error(`[tokens] PROBLÈME :\n - ${problems.join("\n - ")}`);
  process.exit(6);
}
console.log("[tokens] OK");
