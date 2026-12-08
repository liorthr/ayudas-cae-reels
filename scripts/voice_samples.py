"""Échantillons de voix à écouter (étape 2) : out/voices/<nom>.mp3, normalisés -16 LUFS. Rien n'est figé ici.
Usage : SSL_CERT_FILE=... python3 scripts/voice_samples.py"""
import asyncio, json, os, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import voice_common as vc

TEXT = ("¿Vas a cambiar la iluminación de tu nave a LED? Espera un momento. "
        "Ese ahorro de energía puede generar Certificados de Ahorro Energético, los CAE. "
        "Un CAE equivale a un kilovatio hora de energía final ahorrada. "
        "Pero ojo: pide el estudio antes de firmar el pedido.")
SAMPLES = {
    "1-alvaro-natural": ("es-ES-AlvaroNeural", "+0%", "+0Hz"),
    "2-alvaro-dinamico": ("es-ES-AlvaroNeural", "+10%", "-2Hz"),
    "3-andrew-multilingual": ("en-US-AndrewMultilingualNeural", "+0%", "+0Hz"),
    "4-giuseppe-multilingual": ("it-IT-GiuseppeMultilingualNeural", "+0%", "+0Hz"),
}
out = vc.ROOT / "out/voices"
out.mkdir(parents=True, exist_ok=True)
for name, (voice, rate, pitch) in SAMPLES.items():
    vc.VOICE.update(voice=voice, rate=rate, pitch=pitch)
    raw = out / f"{name}.raw.mp3"
    words = vc.synthesize(TEXT, raw)
    wav = out / f"{name}.wav"
    vc.normalize_to_wav(raw, wav)
    vc.ff("-i", str(wav), "-c:a", "libmp3lame", "-b:a", "192k", str(out / f"{name}.mp3"))
    raw.unlink(); wav.unlink()
    d = vc.duration(out / f"{name}.mp3")
    print(f"{name:26s} {voice:34s} {rate:>5s} {pitch:>5s}  {d:5.2f} s  {len(TEXT.split()) / d:.2f} mots/s  CAE lu : {[w['text'] for w in words if 'CAE' in w['text'].upper()]}")
