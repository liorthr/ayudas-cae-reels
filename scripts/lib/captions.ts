/** Légende finale par plateforme (texte de l'histoire + sources pour YouTube + hashtags). */
import cfg from "../../config/platforms.json" with { type: "json" };
import type { Platform } from "../../publishers/types";

export function buildCaption(e: any, p: Platform): string {
  const c = (cfg as any)[p];
  // YouTube : description = légende Facebook (la plus rédigée) + sources officielles + hashtags
  const text = (e.captions[p] ?? e.captions.facebook).trim();
  const tags = (e.hashtags as string[]).slice(0, c.maxHashtags);
  // TikTok : légende courte (< 150 caractères au total) : on ajoute les hashtags tant que ça tient
  if (p === "tiktok") {
    let out = text;
    for (const t of tags) if ((out + " " + t).length < c.maxChars) out += " " + t;
    return out;
  }
  const src = c.sources ? `\n\nFuentes: ${String(e.source).split(/\s*;\s*/).join(" ")}` : "";
  return `${text}${src}\n\n${tags.join(" ")}`;
}
