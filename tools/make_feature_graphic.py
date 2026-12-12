#!/usr/bin/env python3
"""The 1024x500 feature graphic for Play, from the same geometry as the icon.

Play crops this differently on different surfaces and sometimes lays its own text over the
left side, so the mark sits left of centre with the words beside it and nothing important
near the edges.

    /usr/bin/python3 tools/make_feature_graphic.py
"""
import os
from PIL import Image, ImageDraw, ImageFont

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ns = {'__file__': os.path.join(REPO, 'tools/make_icon.py')}
exec(open(os.path.join(REPO, 'tools/make_icon.py')).read().split('print("iOS")')[0], ns)
fork, BG_DARK, BG_LIFT, AMBER = ns['fork'], ns['BG_DARK'], ns['BG_LIFT'], ns['AMBER']

W, H, SS = 1024, 500, 4
TEXT = (244, 244, 245)
DIM = (168, 168, 179)


def font(size):
    for path in ('/System/Library/Fonts/Supplemental/Futura.ttc',
                 '/System/Library/Fonts/Avenir Next.ttc',
                 '/System/Library/Fonts/Helvetica.ttc'):
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size)
            except OSError:
                continue
    return ImageFont.load_default()


img = Image.new('RGB', (W * SS, H * SS), BG_DARK)
d = ImageDraw.Draw(img)

# the same centre lift as the icon, stretched wide
for i in range(60, 0, -1):
    f = i / 60
    colour = tuple(int(BG_DARK[k] + (BG_LIFT[k] - BG_DARK[k]) * (1 - f) ** 2) for k in range(3))
    rx, ry = W * SS * 0.62 * f, H * SS * 1.05 * f
    cx, cy = W * SS * 0.26, H * SS / 2
    d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=colour)

# the mark, on a square canvas of its own so the geometry is identical to the icon
mark = Image.new('RGBA', (H * SS, H * SS), (0, 0, 0, 0))
fork(ImageDraw.Draw(mark), H * SS, 0.46, AMBER)
img.paste(mark, (int(W * SS * 0.055), 0), mark)

x = int(W * SS * 0.46)
d.text((x, int(H * SS * 0.30)), 'Guitar Tuner', font=font(76 * SS), fill=TEXT)
d.text((x, int(H * SS * 0.45)), '& Metronome', font=font(76 * SS), fill=AMBER)
d.text((x, int(H * SS * 0.64)), 'Tuner, metronome, chords, riff timing.', font=font(30 * SS), fill=DIM)
d.text((x, int(H * SS * 0.72)), 'No ads. No account. Works offline.', font=font(30 * SS), fill=DIM)

out = os.path.join(REPO, 'store/play-feature-graphic-1024x500.png')
img.resize((W, H), Image.LANCZOS).save(out)
print('wrote', out)
