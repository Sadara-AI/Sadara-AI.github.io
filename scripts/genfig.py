#!/usr/bin/env python3
"""Regenerate model + look plates with corrected figure geometry."""
import os, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'img')
SS = 3


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def gradient(w, h, top, bottom, horizon, floor):
    img = Image.new('RGB', (1, h))
    d = ImageDraw.Draw(img)
    for y in range(h):
        d.point((0, y), lerp(top, bottom, y / max(1, h - 1)))
    img = img.resize((w, h))
    y0 = int(h * horizon)
    band = Image.new('RGB', (1, h - y0))
    bd = ImageDraw.Draw(band)
    deep = lerp(floor, (20, 18, 15), 0.28)
    for y in range(h - y0):
        bd.point((0, y), lerp(floor, deep, y / max(1, h - y0 - 1)))
    img.paste(band.resize((w, h - y0)), (0, y0))
    return img


def grain(img, amount=6):
    arr = np.array(img).astype(np.int16)
    noise = np.random.normal(0, amount, arr.shape[:2])[..., None]
    return Image.fromarray(np.clip(arr + noise, 0, 255).astype(np.uint8))


def vignette(img, strength=0.30):
    w, h = img.size
    y, x = np.ogrid[:h, :w]
    r = np.sqrt(((x - w / 2) / (w * 0.75)) ** 2 + ((y - h * 0.45) / (h * 0.75)) ** 2)
    mask = np.clip(1 - strength * np.clip(r, 0, 1.5) ** 2, 0, 1)
    arr = np.array(img).astype(np.float32) * mask[..., None]
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))


def fig_layer(size, cx, top, H, skin, garment, hair, kind, arm):
    """Return RGBA layer with a stylised standing figure. All geometry in fractions of H."""
    L = Image.new('RGBA', size, (0, 0, 0, 0))
    d = ImageDraw.Draw(L)

    def X(f):
        return cx + f * H

    def Y(f):
        return top + f * H

    shoulder, waist, hip = 0.165, 0.395, 0.475
    sw = 0.108 if kind != 'abaya' else 0.098
    ww, hw = 0.076, 0.100
    sleeve_long = kind in ('dress', 'abaya', 'coat')

    # legs
    leg_col = garment if kind in ('trouser', 'set') else skin
    for side in (-1, 1):
        x_h = X(side * 0.040)
        x_a = X(side * 0.050)
        d.line([(x_h, Y(hip - 0.03)), (x_a, Y(0.945))], fill=leg_col, width=int(0.058 * H))
        d.ellipse([x_a - 0.030 * H, Y(0.940), x_a + 0.030 * H, Y(0.972)], fill=leg_col)

    # arms
    out = {'relaxed': 0.026, 'tight': 0.006, 'hip': 0.046, 'wide': 0.066}[arm]
    arm_col = garment if sleeve_long else skin
    for side in (-1, 1):
        sx, sy = X(side * (sw - 0.022)), Y(shoulder + 0.028)
        ex, ey = X(side * (sw + out)), Y(0.40)
        wx, wy = X(side * (sw + out * 0.62)), Y(0.545)
        d.line([(sx, sy), (ex, ey)], fill=arm_col, width=int(0.038 * H))
        d.line([(ex, ey), (wx, wy)], fill=skin if not sleeve_long else garment, width=int(0.032 * H))
        d.ellipse([wx - 0.018 * H, wy - 0.018 * H, wx + 0.018 * H, wy + 0.018 * H],
                  fill=skin if not sleeve_long else garment)

    # garment body
    if kind in ('dress', 'abaya'):
        hem_y, hem_w = (0.815, 0.168) if kind == 'dress' else (0.875, 0.150)
        d.polygon([(X(-sw), Y(shoulder)), (X(sw), Y(shoulder)), (X(ww), Y(waist)),
                   (X(hw), Y(hip)), (X(hem_w), Y(hem_y)), (X(-hem_w), Y(hem_y)),
                   (X(-hw), Y(hip)), (X(-ww), Y(waist))], fill=garment)
    else:
        bottom = {'tee': 0.445, 'set': 0.465, 'trouser': 0.445, 'coat': 0.615}[kind]
        w2 = {'tee': 0.106, 'set': 0.104, 'trouser': 0.100, 'coat': 0.118}[kind]
        d.polygon([(X(-sw), Y(shoulder)), (X(sw), Y(shoulder)), (X(ww + 0.004), Y(waist)),
                   (X(w2), Y(bottom)), (X(-w2), Y(bottom)), (X(-ww - 0.004), Y(waist))], fill=garment)
        if kind in ('tee', 'set'):
            for side in (-1, 1):
                d.polygon([(X(side * (sw - 0.02)), Y(shoulder)), (X(side * (sw + 0.045)), Y(shoulder + 0.02)),
                           (X(side * (sw + 0.052)), Y(shoulder + 0.115)), (X(side * (sw - 0.025)), Y(shoulder + 0.10))],
                          fill=garment)
        if kind in ('trouser', 'set'):
            for side in (-1, 1):
                d.line([(X(side * 0.048), Y(bottom - 0.02)), (X(side * 0.062), Y(0.965))],
                       fill=garment, width=int(0.070 * H))

    # neck + head
    d.polygon([(X(-0.023), Y(0.088)), X(0.023) and (X(0.023), Y(0.088)), (X(0.027), Y(0.145)), (X(-0.027), Y(0.145))], fill=skin)
    d.ellipse([X(-0.063), Y(0.048), X(0.063), Y(0.195)], fill=hair)          # hair mass behind
    d.ellipse([X(-0.045), Y(0.002), X(0.045), Y(0.115)], fill=skin)          # head
    d.ellipse([X(-0.049), Y(-0.006), X(0.049), Y(0.048)], fill=hair)         # hair on top
    for side in (-1, 1):                                                      # side locks
        d.ellipse([X(side * 0.040) - 0.016 * H, Y(0.010), X(side * 0.040) + 0.016 * H, Y(0.115)], fill=hair)
    return L.filter(ImageFilter.GaussianBlur(0.5 * SS))


def plate(w, h, top, bot, hz, fl, figargs, vig=0.30):
    W, H = w * SS, h * SS
    bg = gradient(W, H, top, bot, hz, fl).convert('RGBA')
    sh = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(sh)
    sd.ellipse([W * 0.32, H * 0.845, W * 0.68, H * 0.885], fill=(28, 24, 20, 80))
    sh = sh.filter(ImageFilter.GaussianBlur(10 * SS))
    bg.alpha_composite(sh)
    fig = fig_layer((W, H), W * 0.5, H * 0.105, H * 0.79, **figargs)
    # directional light: multiply horizontal gradient inside the figure only
    arr = np.array(fig).astype(np.float32)
    ramp = np.linspace(0.80, 1.10, W).reshape(1, W, 1)
    arr[..., :3] = np.clip(arr[..., :3] * ramp, 0, 255)
    bg.alpha_composite(Image.fromarray(arr.astype(np.uint8)))
    img = bg.convert('RGB')
    img = vignette(img, vig)
    img = grain(img, 6)
    return img.resize((w, h), Image.LANCZOS)


def save(img, name, q=84):
    img.save(os.path.join(OUT, name), 'JPEG', quality=q, optimize=True, progressive=True)


SKIN = [(198, 158, 124), (170, 130, 98), (144, 106, 76), (216, 178, 144)]
HAIR = [(42, 32, 26), (26, 21, 19), (76, 55, 40), (20, 17, 16)]
BACKDROPS = [
    ((234, 231, 225), (208, 203, 194), 0.875, (190, 185, 176)),
    ((224, 212, 194), (198, 183, 162), 0.878, (178, 163, 142)),
    ((216, 222, 219), (186, 196, 192), 0.872, (168, 178, 174)),
    ((234, 222, 202), (210, 194, 170), 0.878, (190, 174, 150)),
    ((250, 248, 244), (234, 228, 218), 0.878, (218, 212, 201)),
    ((46, 42, 37), (26, 23, 20), 0.870, (38, 34, 30)),
    ((238, 226, 208), (216, 200, 176), 0.878, (196, 180, 156)),
    ((222, 202, 196), (196, 172, 166), 0.872, (176, 152, 146)),
]

MODELS = [
    ('model-01', 0, (30, 28, 26), 'abaya', 'relaxed'),
    ('model-02', 6, (200, 180, 154), 'abaya', 'hip'),
    ('model-03', 4, (190, 178, 166), 'dress', 'relaxed'),
    ('model-04', 3, (210, 196, 174), 'dress', 'wide'),
    ('model-05', 2, (88, 94, 98), 'set', 'hip'),
    ('model-06', 1, (178, 170, 160), 'abaya', 'tight'),
    ('model-07', 0, (60, 64, 72), 'trouser', 'relaxed'),
    ('model-08', 5, (224, 216, 202), 'tee', 'hip'),
    ('model-09', 1, (72, 76, 80), 'coat', 'relaxed'),
    ('model-10', 6, (242, 240, 234), 'dress', 'tight'),
    ('model-11', 3, (130, 124, 114), 'set', 'wide'),
    ('model-12', 4, (152, 170, 178), 'tee', 'hip'),
    ('model-13', 7, (208, 178, 170), 'dress', 'relaxed'),
    ('model-14', 2, (98, 112, 102), 'set', 'relaxed'),
    ('model-15', 5, (122, 42, 46), 'dress', 'wide'),
    ('model-16', 0, (48, 52, 58), 'coat', 'tight'),
]
LOOKS = [
    ('look-01', 0, (30, 28, 26), 'abaya', 'relaxed'),
    ('look-02', 1, (234, 226, 210), 'dress', 'hip'),
    ('look-03', 2, (76, 98, 124), 'coat', 'relaxed'),
    ('look-04', 3, (198, 178, 146), 'set', 'wide'),
    ('look-05', 4, (248, 246, 242), 'tee', 'hip'),
    ('look-06', 5, (110, 38, 42), 'dress', 'tight'),
    ('look-07', 6, (94, 106, 86), 'tee', 'relaxed'),
    ('look-08', 7, (208, 178, 170), 'tee', 'wide'),
    ('look-09', 2, (62, 68, 74), 'set', 'hip'),
    ('look-10', 6, (246, 244, 238), 'dress', 'relaxed'),
    ('look-11', 1, (216, 198, 170), 'abaya', 'tight'),
    ('look-12', 7, (170, 118, 98), 'set', 'wide'),
]

for i, (name, bdi, gcol, kind, arm) in enumerate(MODELS):
    top, bot, hz, fl = BACKDROPS[bdi]
    save(plate(760, 1000, top, bot, hz, fl,
               dict(skin=SKIN[i % 4], garment=gcol, hair=HAIR[i % 4], kind=kind, arm=arm)), f'{name}.jpg')
    print('model', name)

for i, (name, bdi, gcol, kind, arm) in enumerate(LOOKS):
    top, bot, hz, fl = BACKDROPS[bdi]
    save(plate(760, 1000, top, bot, hz, fl,
               dict(skin=SKIN[(i + 2) % 4], garment=gcol, hair=HAIR[(i + 1) % 4], kind=kind, arm=arm)), f'{name}.jpg')
    print('look', name)
print('done')
