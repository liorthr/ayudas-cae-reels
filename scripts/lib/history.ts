import fs from "node:fs";
import path from "node:path";
import type { Platform } from "../../publishers/types";

export const ROOT = path.resolve(import.meta.dirname, "../..");
const FILE = path.join(ROOT, "content/history.json");

export type PlatformRecord = { status: "pending" | "success" | "failed"; remoteId?: string; url?: string; at: string; error?: string };
export type Slot = "matin" | "midi" | "soir";
export type Audience = "pro" | "particular";
export type CommentRecord = { id?: string; attempts: number; at: string; error?: string };
export type Run = { id: string; date: string; slot?: Slot; scheduledFor?: string; platforms: Partial<Record<Platform, PlatformRecord>>; comments?: Partial<Record<Platform, CommentRecord>> };
/** Fuseau des créneaux : heure de Madrid (CET/CEST). */
export const TZ = "Europe/Madrid";
/**
 * 3 créneaux par jour (heure de Madrid), chacun réservé à une cible : 2 « pro » (entreprises, installateurs), 1 « particular ».
 * Les anciens enregistrements sans créneau comptent comme « matin ».
 */
export const SLOTS: Record<Slot, { start: string; label: string; at: string; audience: Audience }> = {
  matin: { start: "07:55", label: "08h30", at: "08:30", audience: "pro" },
  midi: { start: "13:25", label: "14h00", at: "14:00", audience: "particular" },
  soir: { start: "19:55", label: "20h30", at: "20:30", audience: "pro" },
};
export const SLOT_ORDER: Slot[] = ["matin", "midi", "soir"];
export const slotOf = (r: Run): Slot => r.slot ?? "matin";
export type History = { runs: Run[] };

export const loadHistory = (): History => (fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, "utf8")) : { runs: [] });
export const saveHistory = (h: History) => fs.writeFileSync(FILE, JSON.stringify(h, null, 2) + "\n");

export const enabledPlatforms = (): Platform[] =>
  (process.env.ENABLED_PLATFORMS ?? "facebook").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean) as Platform[];

/** Date du jour à Madrid (AAAA-MM-JJ). */
export const todayMadrid = () => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
/** Heure de Madrid « HH:MM ». */
export const nowMadridHM = () => new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date());
/** Créneau courant : null avant le créneau du matin (trop tôt). */
export const currentSlot = (hm = nowMadridHM()): Slot | null => ([...SLOT_ORDER].reverse().find((s) => hm >= SLOTS[s].start) ?? null);

export const isComplete = (h: History, id: string, platforms: Platform[]) => {
  const runs = h.runs.filter((r) => r.id === id);
  return platforms.every((p) => runs.some((r) => r.platforms[p]?.status === "success"));
};

export function upsertRun(h: History, id: string, date: string, slot: Slot = "matin"): Run {
  let run = h.runs.find((r) => r.id === id && r.date === date && slotOf(r) === slot);
  if (!run) { run = { id, date, slot, platforms: {} }; h.runs.push(run); }
  return run;
}

/** Dernier état connu d'une plateforme pour un sujet, tous jours confondus. */
export function lastRecord(h: History, id: string, p: Platform): PlatformRecord | undefined {
  return h.runs.filter((r) => r.id === id && r.platforms[p]).map((r) => r.platforms[p]!).sort((a, b) => a.at.localeCompare(b.at)).pop();
}

/**
 * Sujet « consommé » : publié avec succès sur au moins une plateforme un jour précédent,
 * ou publié sur toutes les plateformes activées. Ainsi un échec sur une plateforme ne bloque pas
 * la suite de la file pour les autres (le sujet peut être republié à la main via video_id).
 */
export const isConsumed = (h: History, id: string, platforms: Platform[], today: string, slot: Slot = "matin") =>
  isComplete(h, id, platforms) ||
  h.runs.some((r) => r.id === id && !(r.date === today && slotOf(r) === slot) && Object.values(r.platforms).some((p) => p?.status === "success"));

/** Instant UTC (ms) d'une heure locale de Madrid (gère l'heure d'été). */
export function madridToUtc(date: string, hm: string): number {
  const [y, m, d] = date.split("-").map(Number);
  const [H, M] = hm.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, H, M);
  const offset = (t: number) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(new Date(t)).map((x) => [x.type, x.value]));
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - t;
  };
  let t = guess - offset(guess);
  t = guess - offset(t);
  return t;
}
export const addDays = (date: string, n: number) => new Date(Date.parse(date + "T12:00:00Z") + n * 86400000).toISOString().slice(0, 10);
