/**
 * Choisit le prochain créneau à préparer et son histoire. 3 Reels par jour (heure de Madrid) :
 *   08h30 « pro » · 14h00 « particular » · 20h30 « pro ».
 *
 * Principe (robuste aux retards des crons GitHub) : chaque run, quelle que soit son heure, prépare le PROCHAIN
 * créneau libre situé entre maintenant + 40 min (temps de rendu) et maintenant + 36 h, puis la vidéo est
 * PROGRAMMÉE chez Facebook / YouTube pour l'heure exacte du créneau.
 *
 * - L'histoire choisie est la première non publiée dont l'audience correspond au créneau
 *   (à défaut, la première non publiée, avec un avertissement).
 * - Une histoire « volatile » (prix, montants) dont la date de vérification dépasse VOLATILE_MAX_DAYS est sautée.
 * - --id X : histoire forcée, publication immédiate (workflow_dispatch video_id).
 * - Un créneau déjà programmé/publié n'est jamais repris (idempotent, aucun doublon).
 * Sorties ($GITHUB_OUTPUT) : id, slot, slot_date, schedule_at (secondes Unix, vide = immédiat),
 *   remaining, remaining_days, stale (ids volatils périmés, séparés par des espaces), done.
 */
import fs from "node:fs";
import path from "node:path";
import {
  ROOT, TZ, loadHistory, enabledPlatforms, todayMadrid, isConsumed, slotOf, SLOTS, SLOT_ORDER, madridToUtc, addDays, currentSlot,
  type Slot,
} from "./lib/history";

const LEAD_MIN = 40;
const HORIZON_H = 36;
const VOLATILE_MAX_DAYS = Number(process.env.VOLATILE_MAX_DAYS || 90);
const arg = (k: string) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : undefined; };
const out = (kv: Record<string, string | number | boolean>) => {
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, Object.entries(kv).map(([k, v]) => `${k}=${v}\n`).join(""));
};
type Story = { id: string; audience: string; volatile?: boolean; verify_date: string };
const queue: Story[] = JSON.parse(fs.readFileSync(path.resolve(ROOT, process.env.QUEUE_FILE || "content/stories.json"), "utf8"));
const h = loadHistory();
const platforms = enabledPlatforms();
const today = todayMadrid();
const now = process.env.PICK_NOW ? Date.parse(process.env.PICK_NOW) : Date.now(); // PICK_NOW : tests uniquement
const fmt = (t: number) => new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, dateStyle: "short", timeStyle: "short" }).format(new Date(t));

const ageDays = (e: Story) => (now - Date.parse(e.verify_date + "T00:00:00Z")) / 86_400_000;
const stale = queue.filter((e) => e.volatile && ageDays(e) > VOLATILE_MAX_DAYS);
const staleIds = new Set(stale.map((e) => e.id));
const open = (d: string, s: Slot) => queue.filter((e) => !isConsumed(h, e.id, platforms, d, s) && !staleIds.has(e.id));
const stock = (d: string, s: Slot) => {
  const left = open(d, s);
  const pro = left.filter((e) => e.audience === "pro").length;
  const part = left.filter((e) => e.audience === "particular").length;
  // 2 créneaux pro et 1 particular par jour
  return { remaining: left.length, remaining_days: Math.min(Math.floor(pro / 2), part) };
};
if (stale.length) console.log(`[pick] ${stale.length} histoire(s) volatile(s) à revérifier (plus de ${VOLATILE_MAX_DAYS} j) : sautée(s) : ${stale.map((e) => e.id).join(", ")}`);

// Publication immédiate d'une histoire forcée
const forced = arg("id");
if (forced) {
  const e = queue.find((x) => x.id === forced);
  if (!e) { console.error(`[pick] ${forced} absent de la file`); process.exit(1); }
  if (staleIds.has(forced)) { console.error(`[pick] ${forced} : chiffres volatils vérifiés il y a plus de ${VOLATILE_MAX_DAYS} j, revérifier (verify_date) avant de publier`); process.exit(1); }
  const slot: Slot = (process.env.SLOT as Slot) || currentSlot() || "matin";
  console.log(`[pick] ${forced} forcé, publication immédiate (créneau ${slot} du ${today})`);
  out({ id: forced, slot, slot_date: today, schedule_at: "", ...stock(today, slot), stale: [...staleIds].join(" "), done: false });
  process.exit(0);
}

// Créneaux candidats : aujourd'hui, demain, après-demain, dans l'ordre chronologique
const slots: { date: string; slot: Slot; t: number }[] = [];
for (const d of [today, addDays(today, 1), addDays(today, 2)])
  for (const s of SLOT_ORDER) slots.push({ date: d, slot: s, t: madridToUtc(d, SLOTS[s].at) });
const isTaken = (d: string, s: Slot) =>
  h.runs.some((r) => r.date === d && slotOf(r) === s && Object.values(r.platforms).some((p) => p?.status === "success"));
const next = slots.find((c) => c.t >= now + LEAD_MIN * 60_000 && c.t <= now + HORIZON_H * 3_600_000 && !isTaken(c.date, c.slot));

if (!next) {
  console.log(`[pick] tous les créneaux des ${HORIZON_H} prochaines heures sont déjà programmés : rien à faire`);
  out({ id: "", slot: "", slot_date: "", schedule_at: "", ...stock(today, "soir"), stale: [...staleIds].join(" "), done: true });
  process.exit(0);
}
const audience = SLOTS[next.slot].audience;
// Reprise d'une tentative inachevée pour ce créneau (même histoire), sinon prochaine histoire de la bonne audience
const pending = h.runs.filter((r) => r.date === next.date && slotOf(r) === next.slot && queue.some((e) => e.id === r.id && !staleIds.has(e.id))).pop();
const candidates = open(next.date, next.slot);
const match = candidates.find((e) => e.audience === audience);
const id = pending?.id ?? match?.id ?? candidates[0]?.id;
if (!id) { console.error("[pick] file vide : plus aucune histoire à publier"); process.exit(3); }
if (!pending && !match) console.log(`[pick] ATTENTION : plus d'histoire « ${audience} », on prend ${id} (${candidates[0].audience})`);
const s = stock(next.date, next.slot);
console.log(`[pick] créneau ${next.slot} (${SLOTS[next.slot].label}, ${audience}) du ${next.date} (${fmt(next.t)}, Madrid) -> ${id}${pending ? " (reprise)" : ""} ; ${s.remaining} histoire(s) restante(s), environ ${s.remaining_days} jour(s)`);
out({ id, slot: next.slot, slot_date: next.date, schedule_at: Math.floor(next.t / 1000), ...s, stale: [...staleIds].join(" "), done: false });
