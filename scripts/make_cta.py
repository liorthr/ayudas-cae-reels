"""CTA finaux : un mp3 par variante de config/ctas.json + horodatage des mots.
- Aperçu (rien de figé)  : python3 scripts/make_cta.py --preview      -> out/ctas/cta-<id>.mp3
- Figer (UNE seule fois) : python3 scripts/make_cta.py                -> assets/audio/cta-<id>.mp3 + .timings.json (sha256)
Un CTA déjà figé n'est jamais régénéré, sauf --force (changement de voix : tous les CTA ensemble)."""
import hashlib, json, sys, tempfile
from pathlib import Path
from voice_common import ROOT, VOICE, synthesize, normalize_to_wav, ff, duration

cfg = json.loads((ROOT / "config/ctas.json").read_text())
preview = "--preview" in sys.argv
force = "--force" in sys.argv
out_dir = ROOT / ("out/ctas" if preview else "assets/audio")
out_dir.mkdir(parents=True, exist_ok=True)
norm = lambda s: s.lower().strip(".,;:¿?¡!«»\"'")

for v in cfg["variants"]:
    mp3, tj = out_dir / f"cta-{v['id']}.mp3", out_dir / f"cta-{v['id']}.timings.json"
    if mp3.exists() and not (preview or force):
        print(f"[cta] {v['id']} : déjà figé, ignoré"); continue
    with tempfile.TemporaryDirectory() as td:
        raw, wav = Path(td) / "raw.mp3", Path(td) / "cta.wav"
        words = synthesize(v["spoken_text"], raw)
        normalize_to_wav(raw, wav)
        ff("-i", str(wav), "-c:a", "libmp3lame", "-b:a", "192k", "-ar", str(VOICE["sample_rate"]), "-ac", "1", str(mp3))
    # Repères pour l'animation : mot-clé (commentaire) ou morceaux du site (ayudas / guion / cae / punto es)
    marks = {}
    for w in words:
        n = norm(w["text"])
        if v["kind"] == "comment" and n == "ayudas" and "keyword" not in marks: marks["keyword"] = w["start"]
        if v["kind"] == "site":
            if n == "ayudas": marks.setdefault("site_ayudas", w["start"])
            elif n == "guion": marks.setdefault("site_guion", w["start"])
            elif n == "cae" and "site_guion" in marks: marks.setdefault("site_cae", w["start"])
            elif n == "punto": marks.setdefault("site_es", w["start"])
    need = ["keyword"] if v["kind"] == "comment" else ["site_ayudas", "site_guion", "site_cae", "site_es"]
    if any(k not in marks for k in need):
        raise SystemExit(f"[cta] {v['id']} : repères introuvables {need} dans {[w['text'] for w in words]}")
    t = {"id": v["id"], "kind": v["kind"], "voice": VOICE["voice"], "rate": VOICE["rate"], "pitch": VOICE["pitch"],
         "text": v["spoken_text"], "duration": round(duration(mp3), 3),
         "sha256": hashlib.sha256(mp3.read_bytes()).hexdigest(), "marks": marks, "words": words}
    tj.write_text(json.dumps(t, ensure_ascii=False, indent=1) + "\n")
    print(f"[cta] {v['id']:16s} {t['duration']:5.2f} s  repères {marks}")
