"""Makes web/assets/backdrops from the original Poly Haven files (CC0, polyhaven.com): a smaller panorama, slightly out of focus as
behind something small and near, the light of the place as half floats (128 x 64 RGBA), and the textures of the ground.
    python tools/backdrops/make.py FOLDER     FOLDER has poly_haven_studio.jpg/.hdr, workshop.*, mossy_forest.*, blue_grotto.* and
                                              wood_table_worn_diff/nor/rough.jpg, forrest_ground_01_*, rock_tile_floor_*"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

SRC, OUT = Path(sys.argv[1]), Path(__file__).resolve().parents[2] / 'web/assets/backdrops'
OUT.mkdir(parents=True, exist_ok=True)
PLACES = {'office': 'poly_haven_studio', 'workshop': 'workshop', 'forest': 'mossy_forest', 'fantasy': 'blue_grotto'}
DUSK = np.array([.58, .68, .95])                      # the grotto after sunset


def read_hdr(path):
    b = path.read_bytes()
    i = b.index(b'\n\n') + 2
    j = b.index(b'\n', i)
    _, h, _, w = b[i:j].split()
    h, w, p = int(h), int(w), j + 1
    out = np.zeros((h, w, 4), np.uint8)
    for y in range(h):
        assert b[p] == 2 and b[p + 1] == 2
        p += 4
        for c in range(4):
            x = 0
            while x < w:
                n = b[p]; p += 1
                if n > 128:
                    out[y, x:x + n - 128, c] = b[p]; p += 1; x += n - 128
                else:
                    out[y, x:x + n, c] = np.frombuffer(b, np.uint8, n, p); p += n; x += n
    return out[..., :3] * np.exp2(out[..., 3:].astype(np.float64) - 136)


for name, src in PLACES.items():
    pic = Image.open(SRC / f'{src}.jpg').convert('RGB').resize((6144, 3072), Image.LANCZOS)
    wide = Image.new('RGB', (6144 + 64, 3072))        # the blur goes on over the seam
    wide.paste(pic, (32, 0)); wide.paste(pic.crop((6112, 0, 6144, 3072)), (0, 0)); wide.paste(pic.crop((0, 0, 32, 3072)), (6176, 0))
    pic = wide.filter(ImageFilter.GaussianBlur(2)).crop((32, 0, 6176, 3072))
    if name == 'fantasy':
        a = np.asarray(pic).astype(np.float32) / 255
        a = a * .6 + a.mean(2, keepdims=True) * .4
        a = np.clip((a ** 1.2) * DUSK * 1.05 + np.array([.03, .025, .05]), 0, 1)
        pic = Image.fromarray((a * 255).astype(np.uint8))
    pic.save(OUT / f'{name}-photo.webp', quality=80, method=6)
    light = read_hdr(SRC / f'{src}.hdr')
    h, w, _ = light.shape
    light = light.reshape(64, h // 64, 128, w // 128, 3).mean((1, 3))
    if name == 'fantasy':
        light = light * DUSK
    light = light * .55 + light.mean(2, keepdims=True) * .45        # eyes and cameras get used to the colour of the light
    rows = np.cos((np.arange(64) + .5) / 64 * np.pi - np.pi / 2)[:, None]
    light /= (light.mean(2) * rows).sum() / (rows.sum() * 128)        # every place equally bright on the whole
    rgba = np.ones((64, 128, 4), np.float16); rgba[..., :3] = np.minimum(light, 400)
    (OUT / f'{name}-light.bin').write_bytes(rgba.tobytes())
    k = np.unravel_index((light.mean(2) * rows).argmax(), (64, 128))
    print(name, 'brightest at u %.2f, %d degrees up' % ((k[1] + .5) / 128, 90 - (k[0] + .5) / 64 * 180), 'peak %.0f' % light.max())
for t, name in {'wood_table_worn': 'wood', 'forrest_ground_01': 'earth', 'rock_tile_floor': 'rock'}.items():
    for part, q in (('diff', 80), ('nor', 78), ('rough', 70)):
        Image.open(SRC / f'{t}_{part}.jpg').convert('RGB').resize((1536, 1536), Image.LANCZOS).save(OUT / f'{name}-{part}.webp', quality=q, method=6)
