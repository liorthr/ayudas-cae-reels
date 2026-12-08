"""Génère (une fois, déterministe) les textures papier du style « papier découpé » dans public/textures/.
Toutes sont raccordables (tileable) et précalculées : aucun filtre SVG coûteux au rendu.
- grain.png     : grain de papier presque blanc, à poser en « multiply » sur n'importe quelle couleur
- kraft.png     : fibres de papier kraft, presque blanc, en « multiply » sur une couleur kraft
- cardboard.png : carton ondulé (cannelures + grain), presque blanc, en « multiply »
Usage : python3 scripts/make_textures.py
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "public/textures"
OUT.mkdir(parents=True, exist_ok=True)
N = 512
rng = np.random.default_rng(36)  # RD 36/2023 :)


def periodic_noise(sigma: float) -> np.ndarray:
    """Bruit lissé périodique (filtrage gaussien dans le domaine de Fourier), normalisé 0..1."""
    f = np.fft.fft2(rng.standard_normal((N, N)))
    k = np.fft.fftfreq(N)
    kx, ky = np.meshgrid(k, k)
    f *= np.exp(-(kx**2 + ky**2) * (2 * np.pi * sigma) ** 2 / 2)
    n = np.real(np.fft.ifft2(f))
    return (n - n.min()) / (n.max() - n.min())


def fibers(count: int, length: tuple, alpha: tuple) -> np.ndarray:
    """Fibres courtes, raccordées sur les bords (dessinées 9 fois en décalé)."""
    img = Image.new("L", (N, N), 0)
    d = ImageDraw.Draw(img)
    for _ in range(count):
        x, y = rng.uniform(0, N, 2)
        a = rng.uniform(0, np.pi)
        L = rng.uniform(*length)
        dx, dy = np.cos(a) * L, np.sin(a) * L
        v = int(rng.uniform(*alpha))
        for ox in (-N, 0, N):
            for oy in (-N, 0, N):
                d.line([(x + ox, y + oy), (x + dx + ox, y + dy + oy)], fill=v, width=1)
    return np.asarray(img, dtype=np.float32) / 255


def save(arr: np.ndarray, name: str):
    Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).save(OUT / name, optimize=True)
    print("ok", name)


# Grain : base presque blanche, nuages doux + grain fin + fibres claires/foncées
low, fine = periodic_noise(18), periodic_noise(1.2)
fb = fibers(900, (4, 14), (60, 160))
g = 255 - 16 * low - 14 * fine - 22 * fb
save(np.stack([g, g, g], -1), "grain.png")

# Kraft : fibres sombres et claires sur fond presque blanc légèrement chaud, à poser en multiply sur la couleur kraft
low2, fine2 = periodic_noise(24), periodic_noise(1.0)
dark, light = fibers(1400, (5, 18), (80, 200)), fibers(500, (4, 12), (80, 200))
lum = 250 - 14 * low2 - 12 * fine2 - 34 * dark + 6 * light
tint = np.array([1.0, 0.97, 0.92], dtype=np.float32)
save(lum[..., None] * tint[None, None, :], "kraft.png")

# Carton ondulé : cannelures verticales douces (pas de 16 px) + grain
x = np.arange(N)
flute = 0.5 + 0.5 * np.cos(2 * np.pi * x / 16)
c = 255 - 20 * flute[None, :] - 12 * low - 10 * fine - 14 * fb
save(np.stack([c, c, c], -1), "cardboard.png")
