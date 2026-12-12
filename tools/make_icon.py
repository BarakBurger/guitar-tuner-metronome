#!/usr/bin/env python3
"""One geometry, every icon both stores and both platforms need.

The mark is a tuning fork. It beats a musical note for this app because a note says "music"
and a fork says "tuning", and it survives being 48 pixels wide, which a metronome drawing
does not. Everything is drawn at 4x and resampled down, because the alternative is jagged
diagonals on the U bend.

    /usr/bin/python3 tools/make_icon.py
"""
import os
from PIL import Image, ImageDraw

BG_DARK = (10, 10, 11)       # --bg
BG_LIFT = (26, 26, 31)       # a touch lighter in the middle, so 1024 is not a flat slab
AMBER = (245, 165, 36)       # --accent

SS = 4                        # supersample factor
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def fork(draw, size, scale, colour):
    """Draw the tuning fork centred on a `size` canvas, `scale` of it wide.

    Built from a rounded rectangle per prong, a real arc for the U and one for the stem,
    rather than one polyline. A polyline with a thick stroke leaves visible seams where the
    segments of a tight curve meet, which showed up as a sunburst around the bend.
    """
    c = size / 2
    unit = size * scale / 2
    w = unit * 0.40
    r = unit * 0.52            # the U's radius, which is also half the gap between the prongs
    top = c - unit * 1.05
    bend = c + unit * 0.25     # centre of the U
    foot = c + unit * 1.30

    # Square at the bottom so each prong runs into the arc with no seam, round only on top.
    for x in (c - r, c + r):
        draw.rectangle([x - w / 2, top, x + w / 2, bend], fill=colour)
        draw.ellipse([x - w / 2, top - w / 2, x + w / 2, top + w / 2], fill=colour)

    # PIL measures arc angles from 3 o'clock, clockwise, so 0 to 180 is the lower half.
    draw.arc([c - r - w / 2, bend - r - w / 2, c + r + w / 2, bend + r + w / 2],
             start=0, end=180, fill=colour, width=int(round(w)))

    draw.rectangle([c - w / 2, bend + r - w / 2, c + w / 2, foot], fill=colour)
    draw.ellipse([c - w / 2, foot - w / 2, c + w / 2, foot + w / 2], fill=colour)


def background(size, rounded=None, circle=False):
    img = Image.new('RGB', (size, size), BG_DARK)
    d = ImageDraw.Draw(img)
    # a soft centre lift, drawn as concentric circles because a real gradient is not worth a dependency
    rings = 48
    for i in range(rings, 0, -1):
        f = i / rings
        colour = tuple(int(BG_DARK[k] + (BG_LIFT[k] - BG_DARK[k]) * (1 - f) ** 2) for k in range(3))
        rad = size * 0.78 * f
        d.ellipse([size / 2 - rad, size / 2 - rad, size / 2 + rad, size / 2 + rad], fill=colour)
    if circle or rounded is not None:
        mask = Image.new('L', (size, size), 0)
        md = ImageDraw.Draw(mask)
        if circle:
            md.ellipse([0, 0, size - 1, size - 1], fill=255)
        else:
            md.rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * rounded), fill=255)
        out = Image.new('RGBA', (size, size), (0, 0, 0, 0))
        out.paste(img, mask=mask)
        return out
    return img.convert('RGBA')


def composed(size, scale=0.52, rounded=None, circle=False, opaque=False):
    big = size * SS
    img = background(big, rounded=rounded, circle=circle)
    fork(ImageDraw.Draw(img), big, scale, AMBER)
    img = img.resize((size, size), Image.LANCZOS)
    if opaque:
        flat = Image.new('RGB', (size, size), BG_DARK)
        flat.paste(img, mask=img.split()[3])
        return flat
    return img


def foreground_only(size, scale=0.42):
    """Adaptive icon foreground: transparent, and small enough to survive the mask."""
    big = size * SS
    img = Image.new('RGBA', (big, big), (0, 0, 0, 0))
    fork(ImageDraw.Draw(img), big, scale, AMBER)
    return img.resize((size, size), Image.LANCZOS)


def save(img, path):
    full = os.path.join(REPO, path)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    img.save(full)
    print(f"  {path}  {img.size[0]}x{img.size[1]}")


print("iOS")
# App Store and the home screen. Opaque and square: Apple masks the corners itself and
# rejects an icon with an alpha channel.
save(composed(1024, opaque=True), 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png')

print("Android launcher")
DENSITIES = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}
for name, px in DENSITIES.items():
    save(composed(px, rounded=0.21), f'android/app/src/main/res/mipmap-{name}/ic_launcher.png')
    save(composed(px, circle=True), f'android/app/src/main/res/mipmap-{name}/ic_launcher_round.png')
    # the adaptive foreground canvas is 108dp against the launcher's 48dp
    save(foreground_only(round(px * 108 / 48)), f'android/app/src/main/res/mipmap-{name}/ic_launcher_foreground.png')

print("store listings")
save(composed(512, opaque=True), 'store/play-icon-512.png')
save(composed(1024, opaque=True), 'store/app-store-icon-1024.png')
print("done")
