"""
Generate USTC-inspired PWA icons for 科小包.

The mark is an ORIGINAL stylised emblem that references the motifs of the USTC emblem:
a five-petal plum blossom outline, an upward rocket with a red flame, and an open book,
on the university's deep-blue (#004098 family) tile. It is not the official emblem artwork.
"""
from pathlib import Path
from PIL import Image, ImageDraw
import numpy as np

OUT = Path(__file__).resolve().parent.parent / "public" / "icons"
OUT.mkdir(parents=True, exist_ok=True)


def gradient(size, c1=(20, 100, 208), c2=(0, 34, 88)):
    y, x = np.mgrid[0:size, 0:size].astype(np.float32) / max(1, size - 1)
    t = np.clip(x * 0.47 + y * 0.56, 0, 1)
    arr = np.zeros((size, size, 3), dtype=np.float32)
    for i in range(3):
        arr[..., i] = c1[i] + (c2[i] - c1[i]) * t
    return Image.fromarray(np.uint8(np.clip(arr, 0, 255)), "RGB").convert("RGBA")


def render(size, name, rounded=True, symbol_scale=1.0, radius_ratio=0.265):
    ss = 3 if size <= 192 else 2
    S = size * ss

    def P(x, y):
        cx, cy = 32.0, 32.0
        return ((cx + (x - cx) * symbol_scale) * S / 64.0, (cy + (y - cy) * symbol_scale) * S / 64.0)

    base = gradient(S)

    # Soft gloss in top-left, clipped by mask later
    gloss = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    gd = ImageDraw.Draw(gloss)
    cx, cy = P(10, 6)
    rr = 23 * symbol_scale * S / 64.0
    gd.ellipse((cx - rr, cy - rr, cx + rr, cy + rr), fill=(255, 255, 255, 19))
    base = Image.alpha_composite(base, gloss)

    # Five plum-blossom petal outlines around centre (32, 30)
    petal_color = (180, 211, 255, 150)
    line_w = max(1, round(1.08 * symbol_scale * S / 64.0))
    for angle in (0, 72, 144, 216, 288):
        layer = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        cx0, cy0 = P(32, 15.5)
        rx = 8.1 * symbol_scale * S / 64.0
        ry = 11.0 * symbol_scale * S / 64.0
        d.ellipse((cx0 - rx, cy0 - ry, cx0 + rx, cy0 + ry), outline=petal_color, width=line_w)
        if angle:
            rc = (P(32, 30)[0], P(32, 30)[1])
            layer = layer.rotate(-angle, resample=Image.BICUBIC, center=rc)
        base = Image.alpha_composite(base, layer)

    draw = ImageDraw.Draw(base)

    def polygon(points, fill):
        draw.polygon([P(x, y) for x, y in points], fill=fill)

    # Red flame (a bright coral-to-crimson layered shape) launching from the book
    petal_red = (224, 36, 58, 255)
    polygon([(32, 46.4), (35.15, 41.0), (34.7, 38.3), (33.0, 35.2), (32, 33.8), (31.0, 35.2), (29.3, 38.3), (28.85, 41.0)], (255, 139, 150, 255))
    polygon([(32, 46.2), (34.2, 44), (35.1, 41.4), (34.7, 38.6), (33.1, 36.2), (32, 35.0), (30.9, 36.2), (29.3, 38.6), (28.9, 41.4), (29.8, 44)], (235, 52, 74, 255))

    # Red fins
    fin = (255, 99, 114, 255)
    polygon([(26.5, 28.5), (23.4, 30.4), (22.0, 33.4), (21.5, 37.4), (27.1, 34.6)], fin)
    polygon([(37.5, 28.5), (40.6, 30.4), (42.0, 33.4), (42.5, 37.4), (36.9, 34.6)], fin)

    # White rocket body — cubic-like silhouette from polygons/lines approximated with smooth ellipse + polygon
    cream = (255, 253, 246, 255)
    body = [(32, 11.6), (33.5, 12.9), (35.0, 14.6), (36.3, 16.8), (37.3, 19.4), (37.9, 22.3), (38.1, 25.4), (38.0, 28.4), (37.6, 31.2), (37.0, 33.5), (36.1, 36.0), (27.9, 36.0), (27.0, 33.5), (26.4, 31.2), (26.0, 28.4), (25.9, 25.4), (26.1, 22.3), (26.7, 19.4), (27.7, 16.8), (29.0, 14.6), (30.5, 12.9)]
    polygon(body, cream)

    # Porthole window
    cx, cy = P(32, 23.2)
    r = 2.65 * symbol_scale * S / 64.0
    draw.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(10, 63, 141, 255))
    r2 = 1.22 * symbol_scale * S / 64.0
    draw.ellipse((cx - r2, cy - r2, cx + r2, cy + r2), fill=(143, 196, 255, 255))

    # Open book beneath the rocket
    page = (244, 248, 255, 250)
    polygon([(12, 45.6), (18.8, 43.9), (25.6, 44.8), (32, 48.1), (32, 54.4), (25.4, 51.3), (18.8, 50.2), (12, 51.8)], page)
    polygon([(52, 45.6), (45.2, 43.9), (38.4, 44.8), (32, 48.1), (32, 54.4), (38.6, 51.3), (45.2, 50.2), (52, 51.8)], page)
    # Book spine
    x0, y0 = P(32, 48.1)
    x1, y1 = P(32, 54.4)
    draw.line([(x0, y0), (x1, y1)], fill=(10, 63, 141, 120), width=max(1, round(0.9 * symbol_scale * S / 64.0)))

    # Rounded outer mask (transparent corners) or full square for maskable/apple
    mask = Image.new("L", (S, S), 0)
    md = ImageDraw.Draw(mask)
    if rounded:
        md.rounded_rectangle((0, 0, S - 1, S - 1), radius=int(S * radius_ratio), fill=255)
    else:
        md.rectangle((0, 0, S, S), fill=255)
    mask = mask.resize((size, size), Image.LANCZOS)
    out = base.resize((size, size), Image.LANCZOS)
    out.putalpha(mask)
    out.save(OUT / name, optimize=True)


render(192, "icon-192.png", rounded=True, symbol_scale=0.99)
render(512, "icon-512.png", rounded=True, symbol_scale=0.99)
render(512, "icon-maskable-512.png", rounded=False, symbol_scale=0.78)
render(180, "apple-touch-icon.png", rounded=False, symbol_scale=0.86)
print("USTC-inspired icons written to", OUT)
