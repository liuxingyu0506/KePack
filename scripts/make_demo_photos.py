"""Generate original illustrative demo photos used to exercise the upload flow.
These are synthetic illustrations (not real product photos) stored in docs/demo-photos.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops
import numpy as np
import random

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "docs" / "demo-photos"
OUT.mkdir(parents=True, exist_ok=True)
FONTS = Path("C:/Windows/Fonts")


def font(name, size):
    for candidate in (name, "msyh.ttc", "msyhbd.ttc", "simhei.ttf", "arial.ttf"):
        try:
            return ImageFont.truetype(str(FONTS / candidate), size)
        except Exception:
            continue
    return ImageFont.load_default()


def gradient(w, h, c1, c2, diagonal=True):
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    t = (x / max(1, w - 1) * 0.45 + y / max(1, h - 1) * 0.55) if diagonal else (y / max(1, h - 1))
    arr = np.zeros((h, w, 3), dtype=np.float32)
    for i in range(3):
        arr[..., i] = c1[i] + (c2[i] - c1[i]) * np.clip(t, 0, 1)
    return Image.fromarray(np.uint8(arr), "RGB").convert("RGBA")


def rounded_mask(size, radius, box=None):
    m = Image.new("L", size, 0)
    d = ImageDraw.Draw(m)
    d.rounded_rectangle(box or (0, 0, size[0] - 1, size[1] - 1), radius=radius, fill=255)
    return m


def paste_rotated(base, layer, angle, center, shadow=None):
    if shadow:
        alpha = layer.getchannel("A").point(lambda a: int(a * shadow[1]))
        sh = Image.new("RGBA", layer.size, (10, 25, 48, 0))
        sh.putalpha(alpha)
        sh = sh.rotate(angle, resample=Image.BICUBIC, expand=True)
        sh = sh.filter(ImageFilter.GaussianBlur(shadow[2]))
        px = int(center[0] - sh.width / 2 + shadow[0])
        py = int(center[1] - sh.height / 2 + shadow[2] * 0.6)
        base.alpha_composite(sh, (max(0, px), max(0, py)))
    rot = layer.rotate(angle, resample=Image.BICUBIC, expand=True)
    px = int(center[0] - rot.width / 2)
    py = int(center[1] - rot.height / 2)
    base.alpha_composite(rot, (max(0, px), max(0, py)))


# ------------------------------------------------------------------ 高数封面参考图
bg = gradient(1200, 900, (222, 236, 251), (246, 249, 253))
draw = ImageDraw.Draw(bg, "RGBA")
draw.ellipse((-180, -240, 520, 420), fill=(200, 223, 250, 90))
draw.ellipse((820, 600, 1500, 1240), fill=(255, 210, 218, 95))
for i in range(24):
    random.seed(i)
    x, y = random.randint(20, 1180), random.randint(20, 880)
    draw.ellipse((x, y, x + 3, y + 3), fill=(120, 156, 203, 38))

W, H = 660, 850
cover = gradient(W, H, (12, 78, 168), (4, 43, 106), diagonal=False)
cd = ImageDraw.Draw(cover, "RGBA")
# decorative curves / math motifs
for k in range(5):
    cd.ellipse((350 - k * 16, 250 - k * 10, 690 + k * 10, 620 + k * 12), outline=(126, 184, 255, 26 + k * 7), width=2)
cd.line((60, 118, 600, 118), fill=(165, 207, 255, 120), width=2)
cd.line((60, 126, 410, 126), fill=(255, 128, 143, 200), width=4)
title_font = font("msyhbd.ttc", 108)
white = (250, 252, 255, 255)
cd.text((66, 165), "高等数学", font=title_font, fill=white)
cd.text((72, 318), "上册", font=font("msyhbd.ttc", 72), fill=(255, 189, 196, 255))
cd.text((76, 432), "ADVANCED MATHEMATICS", font=font("arial.ttf", 23), fill=(173, 207, 250, 235))
cd.text((76, 474), "同济大学数学系  编", font=font("msyh.ttc", 31), fill=(230, 240, 255, 238))
# red edition badge
cd.ellipse((492, 184, 598, 290), fill=(228, 45, 67, 235))
cd.text((514, 211), "第七版", font=font("msyhbd.ttc", 24), fill=(255, 250, 248, 255))
# stylised integral sign and formula lines
cd.text((88, 560), "∫", font=font("arialbd.ttf", 154), fill=(255, 255, 255, 38))
cd.text((196, 596), "d y / d x  =  f ′(x)", font=font("arial.ttf", 34), fill=(199, 224, 255, 125))
cd.line((76, 742, 586, 742), fill=(166, 205, 252, 110), width=2)
cd.text((76, 764), "高 等 教 育 出 版 社", font=font("msyh.ttc", 28), fill=(212, 230, 252, 220))
# translucent gloss
gloss = Image.new("RGBA", (W, H), (0, 0, 0, 0))
gd = ImageDraw.Draw(gloss)
gd.polygon([(0, 0), (300, 0), (100, H), (0, H)], fill=(255, 255, 255, 14))
cover = Image.alpha_composite(cover, gloss)
cover.putalpha(rounded_mask((W, H), 24))

# warm notebook paper peeking from behind
paper = Image.new("RGBA", (W + 16, H + 14), (0, 0, 0, 0))
pd = ImageDraw.Draw(paper)
pd.rounded_rectangle((0, 0, W + 8, H + 6), radius=30, fill=(255, 244, 222, 255))
pd.rounded_rectangle((10, 8, W + 2, H), radius=26, outline=(224, 193, 145, 255), width=3)
paste_rotated(bg, paper, -3.4, (600, 455))
paste_rotated(bg, cover, -6.2, (596, 452), shadow=(16, 0.42, 20))
# bookmark ribbon
ribbon = Image.new("RGBA", (W, H), (0, 0, 0, 0))
rd = ImageDraw.Draw(ribbon)
rd.polygon([(508, 2), (556, 2), (556, 112), (532, 88), (508, 112)], fill=(235, 48, 68, 255))
ribbon.putalpha(Image.composite(ribbon.getchannel("A"), Image.new("L", (W, H), 0), rounded_mask((W, H), 24)))
paste_rotated(bg, ribbon, -6.2, (596, 452))
# caption chip
d2 = ImageDraw.Draw(bg, "RGBA")
d2.rounded_rectangle((42, 42, 294, 94), radius=26, fill=(255, 255, 255, 214))
d2.text((64, 54), "求购参考 · 同济第七版", font=font("msyhbd.ttc", 21), fill=(9, 55, 120, 255))
bg.convert("RGB").save(OUT / "gaoshu-cover.png", optimize=True)


# ------------------------------------------------------------------ 高数笔记内页参考
bg2 = gradient(1200, 900, (250, 240, 222), (255, 251, 240))
b2 = ImageDraw.Draw(bg2, "RGBA")
b2.ellipse((-140, 520, 420, 1100), fill=(211, 228, 250, 85))
b2.ellipse((900, -160, 1420, 310), fill=(255, 201, 210, 95))
PW, PH = 760, 840
page = Image.new("RGBA", (PW, PH), (0, 0, 0, 0))
pm = rounded_mask((PW, PH), 22)
page_base = gradient(PW, PH, (255, 253, 242), (250, 244, 224), diagonal=False)
page.paste(page_base, (0, 0), pm)
pdr = ImageDraw.Draw(page, "RGBA")
# ruled lines
for y in range(124, 800, 44):
    pdr.line((78, y, PW - 44, y), fill=(126, 169, 215, 78), width=2)
pdr.line((78, 0, 78, PH), fill=(238, 130, 145, 125), width=2)
# binder holes
for y in range(70, 800, 92):
    pdr.ellipse((25, y, 51, y + 26), fill=(238, 228, 205, 255), outline=(201, 185, 155, 255), width=3)
# title + hand-written style formulas (mix fonts to avoid missing glyphs)
pdr.rounded_rectangle((108, 40, 494, 104), radius=18, fill=(224, 47, 69, 232))
pdr.text((128, 52), "高数上册 · 重点笔记", font=font("msyhbd.ttc", 30), fill=(255, 252, 244, 255))
ink = (20, 60, 128, 238)
ink2 = (12, 48, 108, 228)
red = (209, 37, 60, 235)
hand = font("segoepr.ttf", 46)
hand_b = font("segoeprb.ttf", 48)
cn_b = font("msyhbd.ttc", 31)
cn = font("msyh.ttc", 30)
pdr.text((116, 138), "Chapter 1  函数与极限", font=cn_b, fill=ink)
pdr.text((118, 194), "lim f(x) = A", font=hand_b, fill=ink2)
pdr.text((444, 206), "ε-δ 语言：", font=cn_b, fill=red)
pdr.text((118, 272), "对任意 ε > 0，存在 δ > 0，当 0 < |x - x0| < δ", font=cn, fill=ink2)
pdr.text((118, 330), "就有  | f(x) - A | < ε", font=cn_b, fill=ink)
pdr.text((118, 400), "等价无穷小（x → 0）", font=cn_b, fill=ink)
pdr.text((150, 466), "sin x ~ x", font=hand, fill=ink2)
pdr.text((432, 466), "tan x ~ x", font=hand, fill=ink2)
pdr.text((150, 538), "1 - cos x ~ 1/2 x^2", font=hand, fill=ink2)
pdr.text((150, 616), "e^x - 1 ~ x", font=hand, fill=ink2)
pdr.text((432, 616), "ln(1+x) ~ x", font=hand, fill=ink2)
# highlighter swipe and a red revision note
hl = Image.new("RGBA", (PW, PH), (0, 0, 0, 0))
hd = ImageDraw.Draw(hl)
hd.rounded_rectangle((138, 548, 486, 596), radius=12, fill=(255, 216, 87, 118))
page = Image.alpha_composite(page, hl)
pdr = ImageDraw.Draw(page, "RGBA")
pdr.text((118, 716), "期末必考：两个重要极限，先判断类型！", font=font("msyhbd.ttc", 28), fill=red)
page.putalpha(pm)
# colored sticky index tabs on right
tabs = Image.new("RGBA", (PW + 42, PH + 12), (0, 0, 0, 0))
td = ImageDraw.Draw(tabs)
td.rounded_rectangle((PW - 2, 150, PW + 38, 238), radius=10, fill=(220, 42, 64, 242))
td.rounded_rectangle((PW - 2, 332, PW + 38, 420), radius=10, fill=(12, 89, 190, 242))
td.rounded_rectangle((PW - 2, 514, PW + 38, 602), radius=10, fill=(250, 171, 69, 242))
tabs.alpha_composite(page.resize((PW + 42, PH + 12)) if False else Image.new("RGBA", (PW + 42, PH + 12), (0, 0, 0, 0)))
fullpage = Image.new("RGBA", (PW + 42, PH + 12), (0, 0, 0, 0))
fullpage.alpha_composite(page, (0, 0))
fullpage.alpha_composite(tabs)
# draw tabs after page so they are visible on top of right edge
fp = ImageDraw.Draw(fullpage, "RGBA")
for y0, y1, color in [(150, 238, (220, 42, 64, 242)), (332, 420, (12, 89, 190, 242)), (514, 602, (250, 171, 69, 242))]:
    fp.rounded_rectangle((PW - 2, y0, PW + 38, y1), radius=10, fill=color)
paste_rotated(bg2, fullpage, 4.2, (592, 452), shadow=(14, 0.38, 18))
# caption chip top-left
d3 = ImageDraw.Draw(bg2, "RGBA")
d3.rounded_rectangle((42, 42, 506, 94), radius=26, fill=(255, 255, 255, 226))
d3.text((64, 54), "参考图 2 · 想要带重点笔记的版本", font=font("msyhbd.ttc", 21), fill=(125, 41, 53, 255))
bg2.convert("RGB").save(OUT / "gaoshu-notes.png", optimize=True)


# ------------------------------------------------------------------ 台灯实拍风格插画
lamp = gradient(1200, 900, (231, 239, 250), (183, 207, 235))
ld = ImageDraw.Draw(lamp, "RGBA")
# wall panel lines / window light
ld.rectangle((0, 0, 1200, 620), fill=(237, 243, 251, 255))
ld.polygon([(0, 0), (380, 0), (180, 620), (0, 620)], fill=(255, 255, 255, 75))
ld.line((740, 0, 740, 620), fill=(164, 190, 222, 120), width=4)
# desk surface
desk = gradient(1200, 300, (217, 183, 146), (187, 147, 109), diagonal=False)
lamp.paste(desk, (0, 600))
ld.line((0, 600, 1200, 600), fill=(255, 241, 217, 180), width=4)
# warm light pool behind/under lamp
glow = Image.new("RGBA", (1200, 900), (0, 0, 0, 0))
gd = ImageDraw.Draw(glow)
gd.ellipse((230, 210, 880, 820), fill=(255, 213, 136, 95))
gd.ellipse((300, 500, 940, 850), fill=(255, 214, 126, 120))
glow = glow.filter(ImageFilter.GaussianBlur(64))
lamp = Image.alpha_composite(lamp, glow)
ld = ImageDraw.Draw(lamp, "RGBA")
# lamp base
ld.ellipse((436, 716, 768, 804), fill=(11, 40, 82, 190))
ld.ellipse((440, 706, 760, 784), fill=(20, 58, 110, 255))
ld.ellipse((478, 718, 724, 770), fill=(38, 84, 148, 255))
ld.ellipse((508, 726, 690, 760), fill=(24, 67, 128, 255))
# stem
ld.line((600, 732, 600, 336), fill=(30, 69, 123, 255), width=24)
ld.line((600, 732, 600, 336), fill=(85, 132, 199, 255), width=8)
ld.ellipse((576, 318, 624, 372), fill=(28, 72, 132, 255))
# curved neck
ld.arc((594, 248, 782, 408), start=190, end=352, fill=(30, 69, 123, 255), width=22)
# lampshade red USTC accent
shade = Image.new("RGBA", (520, 360), (0, 0, 0, 0))
sd = ImageDraw.Draw(shade)
sd.polygon([(132, 24), (378, 24), (484, 286), (34, 286)], fill=(207, 35, 57, 255))
sd.polygon([(132, 24), (378, 24), (404, 94), (104, 94)], fill=(240, 74, 94, 255))
sd.polygon([(150, 62), (250, 34), (168, 150), (92, 208)], fill=(255, 255, 255, 32))
sd.rounded_rectangle((34, 252, 484, 304), radius=26, fill=(255, 233, 188, 255))
sd.rounded_rectangle((66, 260, 452, 290), radius=16, fill=(255, 250, 226, 255))
shade.putalpha(ImageChops.multiply(shade.getchannel("A"), rounded_mask((520, 360), 34)))
# glow under shade
ld.ellipse((396, 530, 824, 700), fill=(255, 233, 174, 84))
lamp.alpha_composite(shade, (346, 250))
ld = ImageDraw.Draw(lamp, "RGBA")
# little blue notebook and pen on desk for scene
ld.rounded_rectangle((806, 656, 1056, 764), radius=14, fill=(6, 61, 139, 255))
ld.rounded_rectangle((790, 670, 1040, 778), radius=14, fill=(15, 91, 188, 255))
ld.rounded_rectangle((808, 690, 1006, 710), radius=8, fill=(151, 196, 247, 220))
ld.rounded_rectangle((808, 722, 944, 738), radius=7, fill=(129, 176, 235, 185))
ld.rounded_rectangle((250, 706, 482, 768), radius=16, fill=(255, 250, 237, 255))
ld.rounded_rectangle((270, 688, 446, 752), radius=14, fill=(248, 197, 208, 255))
# gentle warm vignette + grain
warm = Image.new("RGBA", (1200, 900), (0, 0, 0, 0))
wd = ImageDraw.Draw(warm)
wd.ellipse((520, 320, 820, 560), fill=(255, 244, 207, 95))
warm = warm.filter(ImageFilter.GaussianBlur(40))
lamp = Image.alpha_composite(lamp, warm)
ld = ImageDraw.Draw(lamp, "RGBA")
ld.rounded_rectangle((40, 40, 284, 92), radius=26, fill=(255, 255, 255, 218))
ld.text((62, 52), "宿舍护眼台灯 · 实拍", font=font("msyhbd.ttc", 21), fill=(11, 56, 124, 255))
out_lamp = lamp.convert("RGB")
out_lamp.save(OUT / "lamp-desk.png", optimize=True)
# close-up detail from same illustration
detail = out_lamp.crop((340, 250, 900, 670)).resize((1200, 900), Image.LANCZOS)
detail.save(OUT / "lamp-detail.png", optimize=True)

print("demo photos written to", OUT)
