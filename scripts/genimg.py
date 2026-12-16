#!/usr/bin/env python3
"""Generate original editorial plates (no stock, no external assets)."""
import math, os, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'img')
os.makedirs(OUT, exist_ok=True)
SS = 3  # supersample


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def gradient(w, h, top, bottom, horizon=None, floor=None):
    img = Image.new('RGB', (1, h))
    d = ImageDraw.Draw(img)
    for y in range(h):
        d.point((0, y), lerp(top, bottom, y / max(1, h - 1)))
    img = img.resize((w, h))
    if horizon is not None and floor is not None:
        d = ImageDraw.Draw(img)
        y0 = int(h * horizon)
        band = Image.new('RGB', (1, h - y0))
        bd = ImageDraw.Draw(band)
        for y in range(h - y0):
            bd.point((0, y), lerp(floor, lerp(floor, (20, 18, 15), 0.35), y / max(1, h - y0 - 1)))
        img.paste(band.resize((w, h - y0)), (0, y0))
    return img


def grain(img, amount=7):
    arr = np.array(img).astype(np.int16)
    noise = np.random.normal(0, amount, arr.shape[:2])[..., None]
    arr = np.clip(arr + noise, 0, 255).astype(np.uint8)
    return Image.fromarray(arr)


def vignette(img, strength=0.34):
    w, h = img.size
    y, x = np.ogrid[:h, :w]
    cx, cy = w / 2, h * 0.45
    r = np.sqrt(((x - cx) / (w * 0.72)) ** 2 + ((y - cy) / (h * 0.72)) ** 2)
    mask = np.clip(1 - strength * np.clip(r, 0, 1.4) ** 2, 0, 1)
    arr = np.array(img).astype(np.float32) * mask[..., None]
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))


def figure(img, cx, top, H, skin, garment, hair, kind='dress', arm='relaxed', shadow=True):
    """Draw a stylised standing figure. Coordinates in supersampled pixels."""
    layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    hw = H * 0.5

    def P(dx, dy):
        return (cx + dx * H, top + dy * H)

    # ---- legs (skin) ----
    leg_w = 0.048 * H
    spread = 0.028 * H if arm != 'tight' else 0.018 * H
    if kind in ('trouser', 'set'):
        leg_col = garment
    else:
        leg_col = skin
    for side in (-1, 1):
        x0 = cx + side * 0.045 * H
        d.polygon([(x0 - leg_w * 0.5, top + 0.47 * H), (x0 + leg_w * 0.5, top + 0.47 * H),
                   (x0 + side * spread + leg_w * 0.32, top + 0.965 * H),
                   (x0 + side * spread - leg_w * 0.36, top + 0.965 * H)], fill=leg_col)
    # ---- arms ----
    arm_w = 0.036 * H
    for side in (-1, 1):
        sx = cx + side * 0.098 * H
        out = {'relaxed': 0.052, 'tight': 0.020, 'hip': 0.070, 'wide': 0.085}[arm]
        d.polygon([(sx - arm_w * 0.5, top + 0.155 * H),
                   (sx + arm_w * 0.5, top + 0.155 * H),
                   (sx + side * out * H + arm_w * 0.42, top + 0.52 * H),
                   (sx + side * out * H - arm_w * 0.42, top + 0.52 * H)], fill=garment if kind != 'sleeveless' else skin)

    # ---- garment / torso ----
    sw = 0.105 * H   # shoulder half width
    ww = 0.072 * H   # waist
    hip = 0.095 * H
    if kind in ('dress', 'abaya'):
        hem = 0.150 * H if kind == 'dress' else 0.135 * H
        hem_y = 0.80 if kind == 'dress' else 0.84
        d.polygon([P(-sw, 0.150), P(sw, 0.150), P(ww + 0.012, 0.40), P(hip, 0.47),
                   P(hem, hem_y), P(-hem, hem_y), P(-hip, 0.47), P(-ww - 0.012, 0.40)], fill=garment)
    elif kind in ('tee', 'set', 'trouser', 'coat'):
        bottom = {'tee': 0.44, 'set': 0.46, 'trouser': 0.44, 'coat': 0.60}[kind]
        w2 = {'tee': 0.098, 'set': 0.100, 'trouser': 0.096, 'coat': 0.112}[kind]
        d.polygon([P(-sw, 0.150), P(sw, 0.150), P(ww + 0.014, 0.40), P(w2, bottom),
                   P(-w2, bottom), P(-ww - 0.014, 0.40)], fill=garment)
        if kind == 'trouser':
            for side in (-1, 1):
                x0 = cx + side * 0.045 * H
                d.polygon([(x0 - 0.055 * H, top + 0.44 * H), (x0 + 0.055 * H, top + 0.44 * H),
                           (x0 + side * spread + 0.042 * H, top + 0.965 * H),
                           (x0 + side * spread - 0.044 * H, top + 0.965 * H)], fill=garment)

    # ---- neck & head ----
    d.polygon([P(-0.022, 0.108), P(0.022, 0.108), P(0.024, 0.150), P(-0.024, 0.150)], fill=skin)
    hr = 0.050 * H
    d.ellipse([cx - hr, top + 0.052 * H - hr * 0.1, cx + hr, top + 0.052 * H + hr * 1.9], fill=skin)
    # hair
    d.ellipse([cx - hr * 1.16, top + 0.052 * H - hr * 0.5, cx + hr * 1.16, top + 0.052 * H + hr * 2.5], fill=hair)
    d.ellipse([cx - hr * 0.86, top + 0.048 * H, cx + hr * 0.86, top + 0.052 * H + hr * 1.5], fill=skin)

    layer = layer.filter(ImageFilter.GaussianBlur(0.6 * SS))
    if shadow:
        sh = Image.new('RGBA', img.size, (0, 0, 0, 0))
        sd = ImageDraw.Draw(sh)
        sd.ellipse([cx - 0.20 * H, top + 0.955 * H, cx + 0.20 * H, top + 0.985 * H], fill=(30, 26, 22, 70))
        sh = sh.filter(ImageFilter.GaussianBlur(9 * SS))
        img.alpha_composite(sh) if img.mode == 'RGBA' else img.paste(sh, (0, 0), sh)
    if img.mode == 'RGBA':
        img.alpha_composite(layer)
    else:
        img.paste(layer, (0, 0), layer)
    return img


def plate(w, h, top, bottom, horizon, floor, figargs, grain_amt=6, vig=0.3):
    W, H = w * SS, h * SS
    bg = gradient(W, H, top, bottom, horizon, floor).convert('RGBA')
    img = figure(bg, W * 0.5, H * 0.115, H * 0.78, **figargs)
    img = img.convert('RGB')
    img = vignette(img, vig)
    img = grain(img, grain_amt)
    return img.resize((w, h), Image.LANCZOS)


def save(img, name, q=84):
    img.save(os.path.join(OUT, name), 'JPEG', quality=q, optimize=True, progressive=True)
    print('wrote', name, img.size)


SKIN = [(196, 156, 122), (168, 128, 96), (142, 104, 74), (214, 176, 142)]
HAIR = [(38, 30, 24), (24, 20, 18), (72, 52, 38), (18, 16, 15)]

BACKDROPS = [
    ((232, 229, 223), (206, 201, 192), 0.865, (188, 183, 174)),
    ((222, 210, 192), (196, 181, 160), 0.87, (176, 161, 140)),
    ((214, 220, 217), (184, 194, 190), 0.86, (166, 176, 172)),
    ((232, 220, 200), (208, 192, 168), 0.87, (188, 172, 148)),
    ((250, 248, 244), (232, 226, 216), 0.87, (216, 210, 199)),
    ((44, 40, 35), (24, 21, 18), 0.86, (36, 32, 28)),
    ((236, 224, 206), (214, 198, 174), 0.87, (194, 178, 154)),
    ((220, 200, 194), (194, 170, 164), 0.86, (174, 150, 144)),
]

# ---------- models ----------
MODEL_SPECS = [
    ('model-01', 0, (232, 226, 214), 'abaya', 'relaxed'),
    ('model-02', 6, (198, 178, 152), 'abaya', 'hip'),
    ('model-03', 4, (188, 176, 164), 'dress', 'relaxed'),
    ('model-04', 3, (208, 194, 172), 'dress', 'wide'),
    ('model-05', 2, (86, 92, 96), 'set', 'hip'),
    ('model-06', 1, (176, 168, 158), 'abaya', 'tight'),
    ('model-07', 0, (58, 62, 70), 'trouser', 'relaxed'),
    ('model-08', 5, (222, 214, 200), 'tee', 'hip'),
    ('model-09', 1, (70, 74, 78), 'coat', 'relaxed'),
    ('model-10', 6, (240, 238, 232), 'dress', 'tight'),
    ('model-11', 3, (128, 122, 112), 'set', 'wide'),
    ('model-12', 4, (150, 168, 176), 'tee', 'hip'),
    ('model-13', 7, (206, 176, 168), 'dress', 'relaxed'),
    ('model-14', 2, (96, 110, 100), 'set', 'relaxed'),
    ('model-15', 5, (120, 40, 44), 'dress', 'wide'),
    ('model-16', 0, (46, 50, 56), 'coat', 'tight'),
]

for i, (name, bdi, gcol, kind, arm) in enumerate(MODEL_SPECS):
    top, bot, hz, fl = BACKDROPS[bdi]
    skin = SKIN[i % len(SKIN)]
    hair = HAIR[i % len(HAIR)]
    img = plate(760, 1000, top, bot, hz, fl,
                dict(skin=skin, garment=gcol, hair=hair, kind=kind, arm=arm))
    save(img, f'{name}.jpg')

# ---------- looks ----------
LOOK_SPECS = [
    ('look-01', 0, (28, 26, 24), 'abaya', 'relaxed'),
    ('look-02', 1, (232, 224, 208), 'dress', 'hip'),
    ('look-03', 2, (74, 96, 122), 'coat', 'relaxed'),
    ('look-04', 3, (196, 176, 144), 'set', 'wide'),
    ('look-05', 4, (246, 244, 240), 'tee', 'hip'),
    ('look-06', 5, (108, 36, 40), 'dress', 'tight'),
    ('look-07', 6, (92, 104, 84), 'tee', 'relaxed'),
    ('look-08', 7, (206, 176, 168), 'tee', 'wide'),
    ('look-09', 2, (60, 66, 72), 'set', 'hip'),
    ('look-10', 6, (244, 242, 236), 'dress', 'relaxed'),
    ('look-11', 1, (214, 196, 168), 'abaya', 'tight'),
    ('look-12', 7, (168, 116, 96), 'set', 'wide'),
]
for i, (name, bdi, gcol, kind, arm) in enumerate(LOOK_SPECS):
    top, bot, hz, fl = BACKDROPS[bdi]
    skin = SKIN[(i + 2) % len(SKIN)]
    hair = HAIR[(i + 1) % len(HAIR)]
    img = plate(760, 1000, top, bot, hz, fl,
                dict(skin=skin, garment=gcol, hair=hair, kind=kind, arm=arm))
    save(img, f'{name}.jpg')


# ---------- flat-lay products ----------
def flatlay(w, h, shape, color, accent=None):
    W, H = w * SS, h * SS
    img = Image.new('RGB', (W, H), (250, 249, 246))
    d = ImageDraw.Draw(img)
    cx, cy = W * 0.5, H * 0.5
    s = min(W, H) * 0.62
    # soft shadow
    sh = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(sh)
    sd.ellipse([cx - s * 0.5, cy + s * 0.28, cx + s * 0.5, cy + s * 0.46], fill=(40, 34, 28, 46))
    sh = sh.filter(ImageFilter.GaussianBlur(16 * SS))
    img.paste(sh, (0, 0), sh)
    d = ImageDraw.Draw(img)
    if shape == 'tee':
        d.polygon([(cx - s * 0.30, cy - s * 0.36), (cx - s * 0.46, cy - s * 0.20),
                   (cx - s * 0.34, cy - s * 0.08), (cx - s * 0.26, cy - s * 0.18),
                   (cx - s * 0.26, cy + s * 0.38), (cx + s * 0.26, cy + s * 0.38),
                   (cx + s * 0.26, cy - s * 0.18), (cx + s * 0.34, cy - s * 0.08),
                   (cx + s * 0.46, cy - s * 0.20), (cx + s * 0.30, cy - s * 0.36)], fill=color)
        d.ellipse([cx - s * 0.09, cy - s * 0.42, cx + s * 0.09, cy - s * 0.30], fill=(250, 249, 246))
    elif shape == 'dress':
        d.polygon([(cx - s * 0.22, cy - s * 0.40), (cx + s * 0.22, cy - s * 0.40),
                   (cx + s * 0.12, cy - s * 0.10), (cx + s * 0.34, cy + s * 0.42),
                   (cx - s * 0.34, cy + s * 0.42), (cx - s * 0.12, cy - s * 0.10)], fill=color)
    elif shape == 'abaya':
        d.polygon([(cx - s * 0.24, cy - s * 0.42), (cx + s * 0.24, cy - s * 0.42),
                   (cx + s * 0.20, cy - s * 0.10), (cx + s * 0.36, cy + s * 0.44),
                   (cx - s * 0.36, cy + s * 0.44), (cx - s * 0.20, cy - s * 0.10)], fill=color)
    elif shape == 'trouser':
        d.polygon([(cx - s * 0.26, cy - s * 0.40), (cx + s * 0.26, cy - s * 0.40),
                   (cx + s * 0.24, cy + s * 0.42), (cx + s * 0.03, cy + s * 0.42),
                   (cx, cy - s * 0.06), (cx - s * 0.03, cy + s * 0.42),
                   (cx - s * 0.24, cy + s * 0.42)], fill=color)
    else:  # shirt / polo
        d.polygon([(cx - s * 0.26, cy - s * 0.34), (cx - s * 0.40, cy - s * 0.18),
                   (cx - s * 0.28, cy - s * 0.06), (cx - s * 0.22, cy - s * 0.14),
                   (cx - s * 0.22, cy + s * 0.38), (cx + s * 0.22, cy + s * 0.38),
                   (cx + s * 0.22, cy - s * 0.14), (cx + s * 0.28, cy - s * 0.06),
                   (cx + s * 0.40, cy - s * 0.18), (cx + s * 0.26, cy - s * 0.34)], fill=color)
    # folds
    fold = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    fd = ImageDraw.Draw(fold)
    rng = random.Random(hash(shape) % 1000)
    for k in range(5):
        y = cy - s * 0.2 + k * s * 0.12
        fd.line([(cx - s * 0.18 + rng.randint(-6, 6), y), (cx + s * 0.16 + rng.randint(-6, 6), y + s * 0.04)],
                fill=(0, 0, 0, 26), width=int(1.6 * SS))
    fold = fold.filter(ImageFilter.GaussianBlur(1.4 * SS))
    img.paste(fold, (0, 0), fold)
    img = grain(img, 3)
    return img.resize((w, h), Image.LANCZOS)


PROD_SPECS = [
    ('product-01', 'abaya', (30, 28, 26)),
    ('product-02', 'dress', (226, 214, 194)),
    ('product-03', 'shirt', (236, 233, 226)),
    ('product-04', 'shirt', (86, 100, 88)),
    ('product-05', 'shirt', (70, 96, 128)),
    ('product-06', 'trouser', (198, 182, 152)),
    ('product-07', 'abaya', (244, 242, 236)),
    ('product-08', 'tee', (176, 132, 108)),
]
for name, shape, col in PROD_SPECS:
    save(flatlay(700, 700, shape, col), f'{name}.jpg')

print('done')
