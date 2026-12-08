"""Voix d'un épisode : corps (Edge TTS, voix figée) + pause + CTA figé de l'histoire (jamais régénéré).

Usage : python scripts/tts.py --id cae-001 [--queue content/stories.json] [--out out/cae-001]
Sorties : <out>/audio.mp3 et <out>/voice.json (mots horodatés, CTA et ses repères décalés, durées).
Codes de sortie : 0 ok, 2 durée hors bornes (corriger l'histoire), 3 CTA altéré ou voix différente, 1 autre erreur.
"""
import argparse, hashlib, json, sys, tempfile
from pathlib import Path
from voice_common import ROOT, VOICE, synthesize, normalize_to_wav, ff, duration

TAIL_HOLD_S = 0.8  # écran final tenu après la dernière syllabe du CTA


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--id", required=True)
    ap.add_argument("--queue", default=str(ROOT / "content/stories.json"))
    ap.add_argument("--out")
    ap.add_argument("--min", type=float, default=None)
    ap.add_argument("--max", type=float, default=None)
    a = ap.parse_args()
    mn = a.min if a.min is not None else VOICE["min_total_s"]
    mx = a.max if a.max is not None else VOICE["max_total_s"]

    queue = json.loads(Path(a.queue).read_text())
    entry = next((e for e in queue if e["id"] == a.id), None)
    if not entry:
        sys.exit(f"[tts] entrée {a.id} introuvable dans {a.queue}")
    out = Path(a.out or ROOT / "out" / a.id)
    out.mkdir(parents=True, exist_ok=True)

    ctas = {v["id"]: v for v in json.loads((ROOT / "config/ctas.json").read_text())["variants"]}
    cta_id = entry.get("cta")
    if cta_id not in ctas:
        sys.exit(f"[tts] CTA « {cta_id} » inconnu (config/ctas.json : {', '.join(ctas)})")
    cta_mp3 = ROOT / f"assets/audio/cta-{cta_id}.mp3"
    cta_t = json.loads((ROOT / f"assets/audio/cta-{cta_id}.timings.json").read_text())
    if hashlib.sha256(cta_mp3.read_bytes()).hexdigest() != cta_t["sha256"]:
        print(f"[tts] ERREUR : cta-{cta_id}.mp3 ne correspond plus au hash figé.", file=sys.stderr)
        sys.exit(3)
    if (cta_t["voice"], cta_t["rate"], cta_t["pitch"]) != (VOICE["voice"], VOICE["rate"], VOICE["pitch"]):
        print("[tts] ERREUR : la voix du CTA diffère de config/voice.json (jamais deux voix).", file=sys.stderr)
        sys.exit(3)

    text = " ".join(s["text"].strip() for s in entry["segments"])
    key = hashlib.sha256(json.dumps([text, VOICE["voice"], VOICE["rate"], VOICE["pitch"]]).encode()).hexdigest()[:20]
    cache = ROOT / ".cache/tts"
    cache.mkdir(parents=True, exist_ok=True)
    raw, rawj = cache / f"{key}.mp3", cache / f"{key}.json"
    if raw.exists() and rawj.exists():
        words = json.loads(rawj.read_text())
        print(f"[tts] cache {key}")
    else:
        words = synthesize(text, raw)
        rawj.write_text(json.dumps(words, ensure_ascii=False))

    pause = VOICE["pause_before_cta_ms"] / 1000
    sr = str(VOICE["sample_rate"])
    with tempfile.TemporaryDirectory() as td:
        body = Path(td) / "body.wav"
        normalize_to_wav(raw, body)
        body_d = duration(body)
        # Concaténation PCM : corps + silence + CTA (décodé tel quel, sans retraitement) + silence de fin
        ff("-i", str(body), "-f", "lavfi", "-t", f"{pause}", "-i", f"anullsrc=r={sr}:cl=mono", "-i", str(cta_mp3),
           "-f", "lavfi", "-t", f"{TAIL_HOLD_S}", "-i", f"anullsrc=r={sr}:cl=mono",
           "-filter_complex", "[0:a][1:a][2:a][3:a]concat=n=4:v=0:a=1[a]", "-map", "[a]",
           "-c:a", "libmp3lame", "-b:a", "192k", "-ar", sr, "-ac", "1", str(out / "audio.mp3"))
    cta_start = round(body_d + pause, 3)
    total = round(cta_start + cta_t["duration"] + TAIL_HOLD_S, 3)
    shift = lambda w: {**w, "start": round(cta_start + w["start"], 3), "end": round(cta_start + w["end"], 3)}
    info = {
        "id": a.id, "voice": VOICE["voice"], "words": words, "wordCount": len(text.split()),
        "bodyDuration": round(body_d, 3), "ctaStart": cta_start,
        "cta": {"id": cta_id, "kind": cta_t["kind"], "duration": cta_t["duration"], "sha256": cta_t["sha256"],
                "marks": {k: round(cta_start + v, 3) for k, v in cta_t["marks"].items()}, "words": [shift(w) for w in cta_t["words"]]},
        "audioDuration": round(duration(out / "audio.mp3"), 3), "totalDuration": total,
    }
    (out / "voice.json").write_text(json.dumps(info, ensure_ascii=False, indent=1))
    print(f"[tts] {a.id} : {info['wordCount']} mots, corps {body_d:.2f}s, CTA {cta_id} à {cta_start:.2f}s, total vidéo {total:.2f}s")
    if not (mn <= total <= mx):
        need = "raccourcir" if total > mx else "allonger"
        print(f"[tts] ERREUR : durée {total:.2f}s hors [{mn}, {mx}] s. Corriger {a.id} : {need} le texte.", file=sys.stderr)
        sys.exit(2)


if __name__ == "__main__":
    main()
