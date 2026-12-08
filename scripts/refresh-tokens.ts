/**
 * Rafraîchissement des tokens TikTok (rotation obligatoire du refresh token).
 * Doc vérifiée le 2026-11-20 : https://developers.tiktok.com/doc/oauth-user-access-token-management
 * « A refresh request will return a different refresh_token […] Replace your stored refresh token every time ».
 * => Le nouveau refresh token est immédiatement réenregistré dans le secret GitHub TIKTOK_REFRESH_TOKEN.
 * Utilisable en module (getTikTokAccessToken) ou en ligne de commande (vérification).
 */
import { request, log } from "../publishers/http";
import { setRepoSecret, canWriteSecrets } from "./lib/github-secrets";

let cached: { token: string; openId: string } | null = null;

export async function getTikTokAccessToken(): Promise<{ token: string; openId: string }> {
  if (cached) return cached;
  const { TIKTOK_CLIENT_KEY: key, TIKTOK_CLIENT_SECRET: secret, TIKTOK_REFRESH_TOKEN: refresh } = process.env;
  if (!key || !secret || !refresh) throw new Error("TIKTOK_CLIENT_KEY / TIKTOK_CLIENT_SECRET / TIKTOK_REFRESH_TOKEN manquant(s)");
  // Sans droit d'écriture sur les secrets, on ne rafraîchit pas : l'ancien refresh token serait perdu.
  if (!(await canWriteSecrets())) throw new Error("GH_SECRETS_PAT absent ou sans droit « Secrets: write » : rafraîchissement TikTok annulé pour ne pas perdre le refresh token");
  const r = await request("https://open.tiktokapis.com/v2/oauth/token/", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_key: key, client_secret: secret, grant_type: "refresh_token", refresh_token: refresh }),
  }, 1); // un seul essai : un refresh réussi mais non sauvegardé invaliderait le token
  if (!r?.access_token || !r?.refresh_token) throw new Error(`TikTok : rafraîchissement refusé (${r?.error ?? "?"} ${r?.error_description ?? ""})`);
  if (r.refresh_token !== refresh) {
    await setRepoSecret("TIKTOK_REFRESH_TOKEN", r.refresh_token);
    process.env.TIKTOK_REFRESH_TOKEN = r.refresh_token;
    log("tiktok", "nouveau refresh token enregistré dans le secret GitHub");
  }
  const days = Math.floor((r.refresh_expires_in ?? 0) / 86400);
  log("tiktok", `token d'accès valable ${Math.round((r.expires_in ?? 0) / 3600)} h, refresh token ${days} j, scopes=${r.scope}`);
  if (days && days < 10) log("tiktok", `ATTENTION : le refresh token expire dans ${days} jours, réautoriser l'app (scripts/setup/tiktok-auth.sh)`);
  if (!String(r.scope ?? "").includes("video.upload") && !String(r.scope ?? "").includes("video.publish"))
    throw new Error("TikTok : le token n'a ni video.upload ni video.publish");
  cached = { token: r.access_token, openId: r.open_id };
  return cached;
}

if (process.argv[1]?.endsWith("refresh-tokens.ts")) {
  getTikTokAccessToken().then(() => console.log("[tiktok] OK")).catch((e) => { console.error(`[tiktok] ÉCHEC : ${e.message}`); process.exit(6); });
}
