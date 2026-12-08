/**
 * Props d'un épisode : calage des segments, cartes et chantier sur les horodatages réels de la voix.
 * Usage : npx tsx scripts/build-story-props.ts --id cae-001   (après scripts/tts.py)
 * Si l'histoire n'a pas de « scene », elle est tirée de façon déterministe depuis son id (bâtiment adapté à l'audience).
 */
import fs from "node:fs";
import path from "node:path";

const arg = (k: string) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : undefined; };
const ROOT = path.resolve(import.meta.dirname, "..");
const id = arg("id")!;
const queue = process.env.QUEUE_FILE ? path.resolve(ROOT, process.env.QUEUE_FILE) : path.join(ROOT, "content/stories.json");
const e = JSON.parse(fs.readFileSync(queue, "utf8")).find((s: any) => s.id === id);
if (!e) { console.error(`[props] ${id} introuvable`); process.exit(1); }
const outDir = path.join(ROOT, "out", id);
const voice = JSON.parse(fs.readFileSync(path.join(outDir, "voice.json"), "utf8"));

/** Normalisation pour comparer un mot prononcé et un mot du texte (accents, ponctuation, ¿¡). */
export const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

// Position de chaque mot prononcé dans le texte complet (les WordBoundary d'Edge n'ont pas la ponctuation)
const text: string = e.segments.map((s: any) => s.text.trim()).join(" ");
let cur = 0;
const words = voice.words.map((w: any) => {
  const i = text.indexOf(w.text, cur);
  if (i < 0) throw new Error(`mot « ${w.text} » introuvable après la position ${cur}`);
  cur = i + w.text.length;
  // Mot affiché = jeton du texte (garde « ¿ », accents), sans ponctuation finale
  const tokStart = text.lastIndexOf(" ", i) + 1;
  const tokEnd = (() => { const j = text.indexOf(" ", cur); return j < 0 ? text.length : j; })();
  const shown = text.slice(tokStart, tokEnd).replace(/[.,:;!?»”"]+$/, "").replace(/^[«“"]+/, "");
  return { text: shown, raw: w.text, start: w.start, end: w.end, pos: i };
});
let c = 0;
const segs = e.segments.map((s: any) => { const a = text.indexOf(s.text.trim(), c); c = a + s.text.trim().length; return { ...s, a, b: c }; });
const starts = segs.map((s: any, i: number) => (i === 0 ? 0 : words.find((w: any) => w.pos >= s.a)!.start));
const ends = segs.map((_: any, i: number) => (i < segs.length - 1 ? starts[i + 1] : voice.ctaStart));
/** Instant où un mot (déclencheur) est prononcé dans un segment ; début du segment sinon. */
const wordAt = (si: number, label?: string) => {
  if (!label) return starts[si];
  // Edge regroupe parfois un nombre et le mot suivant (« 150 kilovatios ») : on compare chaque partie
  const w = words.find((w: any) => w.pos >= segs[si].a && w.pos < segs[si].b && w.raw.split(/\s+/).some((p: string) => norm(p) === norm(label)));
  if (!w) throw new Error(`déclencheur « ${label} » absent du segment ${segs[si].beat}`);
  return w.start;
};

const segments = segs.map((s: any, i: number) => ({
  beat: s.beat, mascot: s.mascot, start: starts[i], end: ends[i],
  cards: (s.cards ?? []).map((cd: any) => ({
    ...cd, at: wordAt(i, cd.word),
    ...(cd.items ? { items: cd.items.map((it: any) => ({ ...it, at: wordAt(i, it.word) })) } : {}),
  })),
}));
const wi = e.work ? segs.findIndex((s: any) => s.beat === e.work.beat) : -1;
const props = {
  id, audience: e.audience, ficha: e.ficha, scene: e.scene,
  work: e.work ? { kind: e.work.kind, at: wordAt(wi, e.work.trigger), segEnd: ends[wi] } : null,
  segments,
  words: words.map(({ text, start, end }: any) => ({ text, start, end })),
  audioSrc: `runtime/${id}.mp3`,
  cta: voice.cta.kind === "comment"
    ? { id: voice.cta.id, kind: "comment", start: voice.ctaStart, end: voice.ctaStart + voice.cta.duration, key: voice.cta.marks.keyword }
    : { id: voice.cta.id, kind: "site", start: voice.ctaStart, end: voice.ctaStart + voice.cta.duration, key: voice.cta.marks.site_ayudas, marks: voice.cta.marks },
  ctaWords: voice.cta.words.map((w: any) => ({ start: w.start, end: w.end })),
  totalDuration: voice.totalDuration,
};
fs.mkdirSync(path.join(ROOT, "public/runtime"), { recursive: true });
fs.copyFileSync(path.join(outDir, "audio.mp3"), path.join(ROOT, "public/runtime", `${id}.mp3`));
fs.writeFileSync(path.join(outDir, "props.json"), JSON.stringify(props, null, 1));
console.log(`[props] ${id} : ${segments.map((s: any) => `${s.beat}@${s.start.toFixed(1)}`).join(" ")} | chantier ${props.work?.kind ?? "-"}@${props.work?.at?.toFixed(1) ?? "-"} | ${props.totalDuration}s`);
