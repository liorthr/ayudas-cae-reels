// Fusionne deux historiques (le nôtre et celui du dépôt) sans perte : union des runs par (id, date, créneau),
// et pour chaque plateforme on garde l'état le plus récent (champ « at »). Usage : node scripts/merge-history.mjs ours.json theirs.json > fusion.json
import fs from "node:fs";
const [a, b] = process.argv.slice(2).map((f) => JSON.parse(fs.readFileSync(f, "utf8")));
const key = (r) => `${r.id}|${r.date}|${r.slot ?? "matin"}`;
const out = new Map();
for (const r of [...b.runs, ...a.runs]) {
  const k = key(r);
  const cur = out.get(k);
  if (!cur) { out.set(k, structuredClone(r)); continue; }
  if (r.scheduledFor) cur.scheduledFor = r.scheduledFor;
  for (const [p, c] of Object.entries(r.comments ?? {})) {
    const old = cur.comments?.[p];
    // un commentaire publié l'emporte ; sinon l'état le plus récent
    if (!old || (!old.id && (c.id || (c.at ?? "") >= (old.at ?? "")))) (cur.comments ??= {})[p] = c;
  }
  for (const [p, rec] of Object.entries(r.platforms ?? {})) {
    const old = cur.platforms[p];
    if (!old || (rec.at ?? "") >= (old.at ?? "")) cur.platforms[p] = rec;
  }
}
process.stdout.write(JSON.stringify({ runs: [...out.values()] }, null, 2) + "\n");
