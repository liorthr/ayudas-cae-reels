// Garde-fou : vérifie dans content/history.json que les créneaux du jour déjà passés ont bien été publiés sur Facebook.
// Usage : node scripts/watchdog.mjs matin|midi|soir   (vérifie ce créneau et ceux d'avant ; aucune dépendance npm)
// Code 7 + message si un créneau attendu est manquant ou en échec (le workflow ouvre alors une Issue).
import fs from "node:fs";
const ORDER = ["matin", "midi", "soir"];
const LABEL = { matin: "08h30", midi: "14h00", soir: "20h30" };
const upTo = Math.max(0, ORDER.indexOf(process.argv[2] ?? "matin"));
const want = ORDER.slice(0, upTo + 1);
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date());
const h = JSON.parse(fs.readFileSync("content/history.json", "utf8"));
// Avant la toute première publication (pipeline pas encore activé), rien à surveiller
if (!h.runs.some((r) => Object.values(r.platforms ?? {}).some((p) => p?.status === "success"))) {
  console.log("[watchdog] aucune publication réussie dans l'historique : pipeline pas encore activé, rien à vérifier");
  process.exit(0);
}
const problems = [];
for (const slot of want) {
  const runs = h.runs.filter((r) => r.date === today && (r.slot ?? "matin") === slot);
  const fb = runs.map((r) => r.platforms?.facebook).filter(Boolean);
  if (!runs.length) problems.push(`${today} ${slot} (${LABEL[slot]}) : aucune publication enregistrée (run non lancé, retardé ou échoué avant publication)`);
  else if (!fb.some((p) => p.status === "success")) problems.push(`${today} ${slot} (${LABEL[slot]}) : Facebook en échec (${fb.map((p) => p.error ?? p.status).join(" | ")})`);
  else console.log(`[watchdog] ${today} ${slot} : OK ${runs.map((r) => r.id).join(", ")}`);
}
if (problems.length) { console.log(problems.join("\n")); fs.writeFileSync("watchdog.txt", problems.join("\n")); process.exit(7); }
