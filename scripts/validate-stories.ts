/**
 * Validation de content/stories.json (bloque le pipeline si une histoire enfreint une règle).
 * Usage : npx tsx scripts/validate-stories.ts [--file content/stories.json]
 * Erreurs (code 1) : structure, formulations interdites, sources non autorisées, cartes ou déclencheurs absents,
 * accroche > 18 mots, légendes sans mention « No somos un organismo público », TikTok ≥ 150 caractères,
 * hashtags hors 5-8, chiffre de prix sans « volatile », décor ou CTA inconnus.
 * Avertissements : vérification ancienne (> 180 jours), répartition pro/particulier et quota combles.
 */
import fs from "node:fs";
import path from "node:path";
import { BUILDING_TYPES } from "../src/three/buildings/catalog";
import { SKIES } from "../src/three/world/sky";
import { GROUNDS } from "../src/three/world/tex";
import { MASCOT_POSES } from "../src/mascot/Mascot";

const ROOT = path.resolve(import.meta.dirname, "..");
const arg = (k: string) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : undefined; };
const file = path.resolve(ROOT, arg("file") ?? process.env.QUEUE_FILE ?? "content/stories.json");
const stories: any[] = JSON.parse(fs.readFileSync(file, "utf8"));
const ctas = JSON.parse(fs.readFileSync(path.join(ROOT, "config/ctas.json"), "utf8"));
const CTA_IDS = ctas.variants.map((v: any) => v.id);

const BEATS = ["hook", "problema", "regla", "ejemplo", "conclusion"];
const WORKS = ["aislamiento", "bomba", "ventanas", "fachada", "led", "bacs", "ninguna"];
const SOURCE_RE = /^https:\/\/(www\.)?(boe\.es|miteco\.gob\.es|idae\.es|ayudas-cae\.es)(\/|$)/;
/** Formulations interdites (comparées sans accents ni casse). */
const BANNED: [RegExp, string][] = [
  [/garantiz/, "« garantizado » : aucun montant ni résultat n'est garanti"],
  [/gratis la obra|obra gratis|reforma gratis|gratis tu (obra|reforma)/, "« gratis la obra »"],
  [/te pagan la (obra|reforma)|pagan (toda )?tu (obra|reforma)/, "« te pagan la reforma »"],
  [/subvencion/, "« subvención » : les CAE ne sont pas une subvention"],
  [/ayuda del gobierno|gobierno/, "référence au Gobierno"],
  [/organismo oficial|servicio oficial|web oficial|(?<!no )somos (el|un) (organismo|ministerio)/, "se présenter comme officiel"],
  [/goodleft|\bsas\b/, "mentions légales de la société"],
  [/(\+34|0034)\s?\d|\b[6789]\d{2}\s?\d{3}\s?\d{3}\b/, "numéro de téléphone"],
  [/\bmiteco te|\bel idae te|\bel estado te/, "laisser croire à un service de l'État"],
];
/** Montant chiffré en euros : la valeur du CAE varie, l'histoire doit être marquée volatile. */
const AMOUNT_RE = /\d[\d.]*(,\d+)?\s*(€|euros)|€\/mwh|euros por megavatio/;
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const wnorm = (s: string) => norm(s).replace(/[^a-z0-9]/g, "");
const words = (s: string) => s.trim().split(/\s+/).filter(Boolean);
const hasWord = (text: string, w: string) => words(text).some((t) => wnorm(t) === wnorm(w));

const errors: string[] = [], warnings: string[] = [];
const seen = new Set<string>();
const today = new Date();

for (const [i, s] of stories.entries()) {
  const E = (m: string) => errors.push(`${s.id ?? `#${i}`} : ${m}`);
  const W = (m: string) => warnings.push(`${s.id ?? `#${i}`} : ${m}`);
  if (!/^cae-\d{3}$/.test(s.id ?? "")) E("id attendu cae-NNN");
  if (seen.has(s.id)) E("id en double");
  seen.add(s.id);
  if (!["pro", "particular"].includes(s.audience)) E(`audience « ${s.audience} »`);
  for (const k of ["ficha", "topic", "source", "verify_date"]) if (!s[k]) E(`champ ${k} manquant`);
  if (typeof s.volatile !== "boolean") E("champ volatile (booléen) manquant");
  if (typeof s.combles !== "boolean") E("champ combles (booléen) manquant");

  // Décor
  const sc = s.scene ?? {};
  if (!BUILDING_TYPES.includes(sc.building)) E(`bâtiment « ${sc.building} »`);
  if (!(Number.isInteger(sc.variant) && sc.variant >= 0 && sc.variant <= 4)) E("variante 0-4");
  if (!SKIES.includes(sc.sky)) E(`ciel « ${sc.sky} »`);
  if (!GROUNDS.includes(sc.ground)) E(`sol « ${sc.ground} »`);
  if (!Number.isInteger(sc.seed)) E("graine entière");
  if (!CTA_IDS.includes(s.cta)) E(`CTA « ${s.cta} » inconnu`);

  // Segments
  const segs: any[] = s.segments ?? [];
  if (segs.map((x) => x.beat).join() !== BEATS.join()) E(`segments attendus ${BEATS.join(" > ")}`);
  for (const g of segs) {
    if (!g.text?.trim()) E(`${g.beat} : texte vide`);
    if (!MASCOT_POSES.includes(g.mascot)) E(`${g.beat} : pose « ${g.mascot} »`);
    for (const c of g.cards ?? []) {
      const trig = (w?: string, what = "carte") => { if (w && !hasWord(g.text, w)) E(`${g.beat} : déclencheur « ${w} » (${what}) absent du texte`); };
      trig(c.word);
      if (c.kind === "rule" || c.kind === "cifra") {
        if (!c.big) E(`${g.beat} : carte sans « big »`);
        if ((c.big ?? "").length > 28) E(`${g.beat} : « ${c.big} » trop long pour la carte (28 max)`);
        if (c.kind === "cifra" && !c.source) E(`${g.beat} : carte cifra sans source`);
      } else if (c.kind === "checklist") {
        if (!(c.items?.length >= 2 && c.items.length <= 4)) E(`${g.beat} : checklist de 2 à 4 lignes`);
        for (const it of c.items ?? []) { trig(it.word, it.label); if ((it.label ?? "").length > 30) E(`${g.beat} : ligne « ${it.label} » trop longue`); }
      } else E(`${g.beat} : type de carte « ${c.kind} »`);
    }
  }
  const hook = segs[0]?.text ?? "";
  if (words(hook).length > 18) E(`accroche de ${words(hook).length} mots (18 max)`);
  const total = segs.reduce((n, g) => n + words(g.text ?? "").length, 0);
  if (total < 100 || total > 165) E(`${total} mots au total (100-165 pour 45-65 s)`);

  // Chantier
  const wk = s.work ?? {};
  if (!WORKS.includes(wk.kind)) E(`chantier « ${wk.kind} »`);
  const wseg = segs.find((g) => g.beat === wk.beat);
  if (!wseg) E(`chantier : segment « ${wk.beat} » absent`);
  else if (wk.trigger && !hasWord(wseg.text, wk.trigger)) E(`chantier : déclencheur « ${wk.trigger} » absent de ${wk.beat}`);

  // Légendes et hashtags
  const cap = s.captions ?? {};
  for (const k of ["facebook", "instagram", "tiktok"]) {
    if (!cap[k]) { E(`légende ${k} manquante`); continue; }
    if (!cap[k].includes("No somos un organismo público")) E(`légende ${k} sans « No somos un organismo público »`);
    if (!cap[k].includes("ayudas-cae.es")) E(`légende ${k} sans ayudas-cae.es`);
    if (s.cta === "comenta-privado" && !cap[k].includes("AYUDAS")) E(`légende ${k} : CTA commentaire sans « AYUDAS »`);
  }
  if ((cap.tiktok ?? "").length >= 150) E(`légende TikTok de ${cap.tiktok.length} caractères (< 150)`);
  if (cap.youtube_title !== hook) E("titre YouTube différent de l'accroche");
  if ((cap.youtube_title ?? "").length > 100) E("titre YouTube > 100 caractères");
  if (!/no la pagan entera|no pagan? toda/.test(norm(cap.facebook ?? ""))) E("légende Facebook : préciser que les CAE ne paient pas toute l'obra");
  const tags: string[] = s.hashtags ?? [];
  if (tags.length < 5 || tags.length > 8) E(`${tags.length} hashtags (5-8)`);
  if (tags.some((t) => !/^#[A-Za-zÀ-ÿ0-9]+$/.test(t)) || new Set(tags).size !== tags.length) E("hashtags invalides ou en double");

  // Sources et dates
  for (const u of String(s.source ?? "").split(/\s*;\s*/).filter(Boolean)) if (!SOURCE_RE.test(u)) E(`source non autorisée : ${u}`);
  const vd = new Date(s.verify_date);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s.verify_date ?? "") || isNaN(+vd)) E("verify_date AAAA-MM-JJ");
  else if ((+today - +vd) / 86_400_000 > 180) W(`vérifiée le ${s.verify_date} : à revérifier (> 180 jours)`);

  // Formulations interdites et chiffres volatils
  const all = [...segs.map((g) => g.text), ...segs.flatMap((g) => (g.cards ?? []).flatMap((c: any) => [c.top, c.big, c.small, c.source, ...(c.items ?? []).map((x: any) => x.label)])),
    cap.facebook, cap.instagram, cap.tiktok].filter(Boolean).join(" \n ");
  for (const [re, why] of BANNED) if (re.test(norm(all))) E(`formulation interdite : ${why}`);
  if (AMOUNT_RE.test(norm(all)) && !s.volatile) E("montant en euros : marquer volatile: true");
}

// Répartition
const n = stories.length;
const pro = stories.filter((s) => s.audience === "pro").length;
const comb = stories.filter((s) => s.combles).length;
if (n < 60) warnings.push(`seulement ${n} histoires (60 visées)`);
if (Math.abs(comb / n - 0.4) > 0.05) warnings.push(`combles : ${((comb / n) * 100).toFixed(0)} % (40 % visés)`);
if (Math.abs(pro / n - 2 / 3) > 0.05) warnings.push(`pro : ${pro}/${n} (2/3 visés)`);
for (let i = 1; i < n; i++) if (stories[i].scene?.building === stories[i - 1].scene?.building) warnings.push(`${stories[i].id} : même bâtiment que la précédente`);

for (const w of warnings) console.warn(`[stories] avertissement ${w}`);
if (errors.length) { console.error(`[stories] ${errors.length} erreur(s) :\n - ${errors.join("\n - ")}`); process.exit(1); }
console.log(`[stories] OK : ${n} histoires, ${pro} pro / ${n - pro} particulier, ${comb} combles (${((comb / n) * 100).toFixed(0)} %), ${stories.filter((s) => s.volatile).length} volatiles`);
