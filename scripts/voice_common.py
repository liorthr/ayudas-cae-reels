"""Outils communs voix : Edge TTS, ffmpeg. Aucun repli vers une autre voix."""
import asyncio, json, os, ssl, subprocess, time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VOICE = json.loads((ROOT / "config/voice.json").read_text())


def _patch_ssl():
    # Respecte SSL_CERT_FILE (proxys d'entreprise / bacs à sable). Sans effet en CI.
    ca = os.environ.get("SSL_CERT_FILE")
    if ca and os.path.exists(ca):
        import edge_tts.communicate as c
        c._SSL_CTX = ssl.create_default_context(cafile=ca)


async def _edge(text: str, out_mp3: Path):
    import edge_tts
    _patch_ssl()
    com = edge_tts.Communicate(
        text, VOICE["voice"], rate=VOICE["rate"], pitch=VOICE["pitch"],
        boundary="WordBoundary", proxy=os.environ.get("HTTPS_PROXY") or None,
    )
    words, audio = [], bytearray()
    async for ch in com.stream():
        if ch["type"] == "audio":
            audio += ch["data"]
        elif ch["type"] == "WordBoundary":
            s = ch["offset"] / 1e7
            words.append({"text": ch["text"], "start": round(s, 3), "end": round(s + ch["duration"] / 1e7, 3)})
    if not audio or not words:
        raise RuntimeError("Edge TTS a renvoyé un flux vide")
    out_mp3.write_bytes(bytes(audio))
    return words


def synthesize(text: str, out_mp3: Path, attempts: int = 3):
    """Synthèse avec la voix figée. 3 essais avec backoff, puis échec propre."""
    if VOICE["engine"] != "edge-tts":
        raise SystemExit(f"Moteur {VOICE['engine']} : voir README (plan B Piper).")
    last = None
    for i in range(attempts):
        try:
            return asyncio.run(_edge(text, out_mp3))
        except Exception as e:  # noqa
            last = e
            print(f"[tts] essai {i + 1}/{attempts} échoué : {type(e).__name__}: {e}")
            time.sleep(2 ** (i + 1))
    raise SystemExit(f"[tts] ÉCHEC Edge TTS après {attempts} essais ({last}). Pas de repli de voix.")


def ff(*args):
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *args], check=True)


def duration(path: Path) -> float:
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
                       capture_output=True, text=True, check=True)
    return float(r.stdout.strip())


def normalize_to_wav(src: Path, dst: Path, trim_end=True):
    """Normalise à ~-16 LUFS, mono 48 kHz, et retire le silence de fin."""
    af = f"loudnorm=I={VOICE['target_lufs']}:TP={VOICE['true_peak_db']}:LRA=11"
    if trim_end:
        af = "areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse," + af
    ff("-i", str(src), "-af", af, "-ar", str(VOICE["sample_rate"]), "-ac", "1", str(dst))
