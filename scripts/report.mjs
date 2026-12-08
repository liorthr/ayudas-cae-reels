// Rapport lisible de tout ce qui a été fait sur Facebook, YouTube et TikTok (d'après content/history.json).
// Usage : node scripts/report.mjs [nombre de lignes, défaut 20]
import fs from "node:fs";
const n = Number(process.argv[2] || 20);
const h = JSON.parse(fs.readFileSync("content/history.json", "utf8"));
const stories = fs.existsSync("content/stories.json") ? JSON.parse(fs.readFileSync("content/stories.json", "utf8")) : [];
const theme = (id) => { const e = stories.find((x) => x.id === id); return e ? `${e.audience} ${e.ficha}` : ""; };
const paris = (iso) => (iso ? new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Madrid", dateStyle: "short", timeStyle: "short" }).format(new Date(iso)) : "");
const now = new Date().toISOString();
const fb = (r) => {
  const p = r.platforms.facebook;
  if (!p) return "—";
  if (p.status !== "success") return `ÉCHEC (${(p.error ?? p.status).slice(0, 60)})`;
  if (r.scheduledFor && r.scheduledFor > now) return `PROGRAMMÉ ${paris(r.scheduledFor)}  ${p.url}`;
  return `PUBLIÉ ${paris(r.scheduledFor ?? p.at)}  ${p.url}`;
};
const tt = (r) => {
  const p = r.platforms.tiktok;
  if (!p) return "—";
  return p.status === "success" ? "brouillon envoyé (à publier dans l'app)" : `ÉCHEC (${(p.error ?? p.status).slice(0, 60)})`;
};
const runs = h.runs.slice(-n);
console.log(`\nAyudas CAE — ${runs.length} dernières publications (heure de Madrid)\n`);
for (const r of runs) {
  console.log(`${r.date} ${(r.slot ?? "—").padEnd(5)} ${r.id.padEnd(10)} ${theme(r.id).padEnd(18)}`);
  console.log(`   Facebook : ${fb(r)}`);
  for (const [p, cm] of Object.entries(r.comments ?? {}))
    console.log(`   Lien en commentaire ${p === "youtube" ? "YouTube " : "Facebook"} : ${cm.id ? "ajouté" : `échec (${cm.attempts}/5)`}`);
  console.log(`   TikTok   : ${tt(r)}`);
  if (r.platforms.youtube) console.log(`   YouTube  : ${r.platforms.youtube.status === "success" ? (r.scheduledFor && r.scheduledFor > now ? "PROGRAMMÉ " : "PUBLIÉ ") + r.platforms.youtube.url : "ÉCHEC (" + (r.platforms.youtube.error ?? "").slice(0, 60) + ")"}`);
}
const used = new Set(h.runs.map((r) => r.id));
const left = stories.filter((e) => !used.has(e.id)).length;
const next = h.runs.filter((r) => r.scheduledFor && r.scheduledFor > now);
console.log(`\nÀ venir : ${next.length ? next.map((r) => `${r.id} le ${paris(r.scheduledFor)}`).join(", ") : "rien de programmé pour l'instant (le prochain passage s'en charge)"}`);
console.log(`Histoires restantes dans la file : ${left}\n`);
