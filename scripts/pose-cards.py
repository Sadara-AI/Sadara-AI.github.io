#!/usr/bin/env python3
"""Draw the phone pose cards for the wizard's pose picker as SVG, then render them to 360x480 JPGs.

The six original cards are flat illustrations: a faceless figure in a clay tunic and trousers on a warm off-white
ground. These three follow that look. Run it from the repo root:

    python scripts/pose-cards.py

It writes pose-selfie-cover.jpg, pose-selfie-side.jpg and pose-outfit-check.jpg to the repo root (place-media.mjs
copies them into public/img on build). Rendering uses headless Chrome; set CHROME if it is not at the usual path.
"""
import os
import subprocess
import tempfile

from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
CHROME = os.environ.get('CHROME', r'C:\Program Files\Google\Chrome\Application\chrome.exe')

BG = '#f3f1ec'
INK = '#2b2622'
SKIN = '#e9cfb4'
HAIR = '#1f1c1a'
CLAY = '#c4492c'
CLAY_D = '#a93e25'
SANDAL = '#eadbc6'
# the iPhone 18 Pro Max in burgundy, the one colour the generate function asks for (body, camera plateau)
BURGUNDY = ('#5e1f2b', '#6b2733')
LENS = '#141317'


def arm(points, width=16):
    """A sleeve along a polyline: dark outline under a clay stroke, round ends."""
    d = 'M ' + ' L '.join(f'{x},{y}' for x, y in points)
    return (f'<path d="{d}" fill="none" stroke="{INK}" stroke-width="{width + 3}" stroke-linecap="round" stroke-linejoin="round"/>'
            f'<path d="{d}" fill="none" stroke="{CLAY}" stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round"/>')


def hand(x, y, r=7):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{SKIN}" stroke="{INK}" stroke-width="1.3"/>'


def head(cx=180, cy=70, tilt=0):
    """Faceless head with hair and a low bun, as on the original cards."""
    return (f'<g transform="rotate({tilt} {cx} {cy + 30})">'
            f'<rect x="{cx - 7}" y="{cy + 18}" width="14" height="26" fill="{SKIN}" stroke="{INK}" stroke-width="1.3"/>'  # neck
            f'<ellipse cx="{cx - 19}" cy="{cy + 8}" rx="10" ry="9" fill="{HAIR}"/>'  # bun
            f'<ellipse cx="{cx}" cy="{cy}" rx="19" ry="24" fill="{SKIN}" stroke="{INK}" stroke-width="1.4"/>'
            f'<path d="M {cx - 20} {cy + 4} C {cx - 22} {cy - 30}, {cx + 20} {cy - 34}, {cx + 20} {cy - 2} '
            f'C {cx + 10} {cy - 15}, {cx - 6} {cy - 18}, {cx - 20} {cy + 4} Z" fill="{HAIR}"/>'
            '</g>')


def body():
    """Trousers, sandals and a long tunic, standing, facing the viewer."""
    return (
        f'<path d="M 156 290 L 150 430 L 176 430 L 180 320 L 184 430 L 210 430 L 204 290 Z" fill="{CLAY}" stroke="{INK}" stroke-width="1.5" stroke-linejoin="round"/>'
        f'<ellipse cx="162" cy="438" rx="15" ry="5" fill="{SANDAL}" stroke="{INK}" stroke-width="1.3"/>'
        f'<ellipse cx="198" cy="438" rx="15" ry="5" fill="{SANDAL}" stroke="{INK}" stroke-width="1.3"/>'
        f'<path d="M 153 430 L 172 430 L 171 437 L 154 437 Z" fill="{SKIN}" stroke="{INK}" stroke-width="1.1"/>'
        f'<path d="M 188 430 L 207 430 L 206 437 L 189 437 Z" fill="{SKIN}" stroke="{INK}" stroke-width="1.1"/>'
    )


def tunic():
    return (
        f'<path d="M 158 114 C 168 109, 192 109, 202 114 L 213 122 C 217 180, 221 240, 228 298 '
        f'C 204 308, 156 308, 132 298 C 139 240, 143 180, 147 122 Z" fill="{CLAY}" stroke="{INK}" stroke-width="1.5" stroke-linejoin="round"/>'
        f'<path d="M 168 112 C 173 119, 187 119, 192 112" fill="none" stroke="{INK}" stroke-width="1.2"/>'
        f'<path d="M 180 118 L 180 170" stroke="{CLAY_D}" stroke-width="1.5"/>'
        f'<path d="M 146 246 C 154 262, 154 288, 150 302" fill="none" stroke="{CLAY_D}" stroke-width="1.1"/>'
        f'<path d="M 214 246 C 206 262, 206 288, 210 302" fill="none" stroke="{CLAY_D}" stroke-width="1.1"/>'
    )


def phone(cx, cy, w=38, h=76, rot=0, finish=BURGUNDY):
    """An iPhone 18 Pro Max from the back: a camera plateau across almost the full width near the top, in the body
    colour, three lenses on the left (two stacked, one between them) and a flash over a dark sensor on the right."""
    body, plateau = finish
    x, y = cx - w / 2, cy - h / 2
    px, py, pw, ph = x + 2.5, y + 3, w - 5, 23
    lx, ly = px + 3, py + 2.5
    return (f'<g transform="rotate({rot} {cx} {cy})">'
            f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="8" fill="{body}" stroke="{INK}" stroke-width="1.4"/>'
            f'<rect x="{px}" y="{py}" width="{pw}" height="{ph}" rx="6" fill="{plateau}" stroke="{INK}" stroke-width=".6" stroke-opacity=".5"/>'
            f'<circle cx="{lx + 5}" cy="{ly + 5}" r="3.6" fill="{LENS}"/>'
            f'<circle cx="{lx + 5}" cy="{ly + 14}" r="3.6" fill="{LENS}"/>'
            f'<circle cx="{lx + 13.5}" cy="{ly + 9.5}" r="3.6" fill="{LENS}"/>'
            f'<circle cx="{px + pw - 5}" cy="{py + 6}" r="1.8" fill="#f1e6c8" stroke="{INK}" stroke-width=".4"/>'
            f'<circle cx="{px + pw - 5}" cy="{py + 15}" r="2.2" fill="{LENS}"/>'
            '</g>')


def svg(inner):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="360" height="480" viewBox="0 0 360 480">'
            f'<rect width="360" height="480" fill="{BG}"/>{inner}</svg>')


# the hanging arm sits behind the tunic so its shoulder end is hidden; a raised arm is drawn in front of it
LEFT_DOWN = arm([(148, 128), (132, 204), (131, 266)]) + hand(131, 274)

CARDS = {
    # the phone is raised in front of the face, its back to the viewer: the classic face-hidden selfie
    'pose-selfie-cover': svg(
        body() + LEFT_DOWN + head() + tunic()
        + arm([(206, 128), (234, 112), (204, 78)])
        + phone(182, 70, rot=-6) + hand(202, 80)
    ),
    # the phone held up beside the face, the face itself in view
    'pose-selfie-side': svg(
        body() + LEFT_DOWN + head(tilt=4) + tunic()
        + arm([(206, 128), (228, 188), (226, 114)])
        + phone(228, 82, rot=8) + hand(225, 110)
    ),
    # the phone at chest height, head lowered to the screen: photographing her own outfit
    'pose-outfit-check': svg(
        body() + LEFT_DOWN + head(cx=179, cy=73, tilt=-10) + tunic()
        + arm([(206, 128), (224, 192), (198, 182)])
        + phone(186, 172, w=34, h=66, rot=-14) + hand(199, 183)
    ),
}


def render(name, markup, tmp):
    src = os.path.join(tmp, name + '.svg')
    png = os.path.join(tmp, name + '.png')
    with open(src, 'w', encoding='utf-8') as f:
        f.write(markup)
    subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--window-size=360,480',
                    f'--screenshot={png}', 'file:///' + src.replace('\\', '/')], check=True, capture_output=True)
    out = os.path.join(ROOT, name + '.jpg')
    Image.open(png).convert('RGB').crop((0, 0, 360, 480)).save(out, 'JPEG', quality=88, optimize=True)
    print('wrote', os.path.relpath(out, ROOT))


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as tmp:
        for n, m in CARDS.items():
            render(n, m, tmp)
