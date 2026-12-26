"""Makes web/assets/table-wood.webp, the editor's table top: long, straight, even oak boards.

The picture repeats without a seam. It covers 60 x 60 bench units.   python tools/make_wood.py
"""
from pathlib import Path

import numpy as np
from PIL import Image

N, BOARDS = 2048, 4
H = N // BOARDS
rng = np.random.default_rng(11)


def noise(along, across):
    """Smooth noise that wraps round; the sizes are the length and width of its streaks, in pixels."""
    f = np.fft.rfft2(rng.standard_normal((N, N)))
    fy, fx = np.fft.fftfreq(N)[:, None], np.fft.rfftfreq(N)[None]
    n = np.fft.irfft2(f * np.exp(-2 * np.pi ** 2 * ((fx * along) ** 2 + (fy * across) ** 2)), (N, N))
    return (n - n.mean()) / n.std()


fibre = noise(170, .8) * .4 + noise(90, 1.8) * .3 + noise(300, 5) * .4
drift, pores = noise(320, 60), noise(24, .6)
y = np.arange(H)[:, None]
grain = np.empty((N, N))
for b in range(BOARDS):
    s = slice(b * H, b * H + H)
    turns = (y + drift[s] * 9) / H * 2 * np.pi
    rings = np.sin(turns * (15 + b) + b) * .5 + np.sin(turns * (6 + b % 3) + 2 * b) * .3      # the year rings, nearly straight
    grain[s] = fibre[s] * .6 + rings * .5 - np.clip(pores[s] - 1.4, 0, 2) * .7 + (-.16, .14, -.05, .1)[b]

colour = np.array([196, 160, 117.]) + np.clip(grain, -3, 3)[..., None] * np.array([8, 8.4, 8.4])
edge = np.minimum(np.arange(N) % H, H - 1 - np.arange(N) % H)
colour *= (1 - .34 * np.exp(-(edge / 1.6) ** 2))[:, None, None]
out = Path(__file__).resolve().parent.parent / "web" / "assets" / "table-wood.webp"
Image.fromarray(np.clip(colour, 0, 255).astype("uint8")).save(out, quality=82, method=6)
print(out, out.stat().st_size)
