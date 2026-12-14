"""
Sleighproof // post-processing for the court-core renders (PIL + numpy).

Adds bloom, a left-side darkening gradient, horizon haze, vignette and film grain to the
raw Blender renders, then composites the wordmark / tagline / HUD frame.

Usage (from app/, after running court_core.py for hero, social and core):
  python3 docs/blender/post.py

Inputs : docs/blender/out/{hero,social,core}_raw.png
Outputs: docs/hero.png, docs/social-preview.png, docs/hero-banner.png, public/core.png
"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.abspath(os.path.join(HERE, "..", ".."))
OUT = os.path.join(HERE, "out")

CYAN = (61, 245, 255)
MAGENTA = (255, 43, 214)
AMBER = (255, 181, 71)
GREEN = (57, 255, 156)
WHITE = (240, 254, 255)

FONT_BOLD = [
    "/System/Library/Fonts/Supplemental/Arial Black.ttf",
    "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
    "/System/Library/Fonts/Helvetica.ttc",
]
FONT_REG = ["/System/Library/Fonts/Helvetica.ttc", "/System/Library/Fonts/Supplemental/Arial.ttf"]
FONT_MONO = ["/System/Library/Fonts/Menlo.ttc", "/System/Library/Fonts/SFNSMono.ttf",
             "/System/Library/Fonts/Supplemental/Courier New Bold.ttf"]


def font(cands, size):
    for c in cands:
        if os.path.exists(c):
            try:
                return ImageFont.truetype(c, size)
            except OSError:
                pass
    return ImageFont.load_default()


def bloom(rgb, scale):
    """rgb float32 0..1 HxWx3 -> rgb with multi-radius bloom of the bright parts."""
    img = Image.fromarray((np.clip(rgb, 0, 1) * 255).astype(np.uint8))
    lum = rgb.max(axis=2, keepdims=True)
    bright = np.clip((lum - 0.35) / 0.65, 0, 1) * rgb
    bimg = Image.fromarray((bright * 255).astype(np.uint8))
    acc = np.zeros_like(rgb)
    for r, w in ((4, 0.55), (12, 0.45), (32, 0.35), (80, 0.25)):
        acc += np.asarray(bimg.filter(ImageFilter.GaussianBlur(r * scale)), np.float32) / 255 * w
    del img
    out = rgb + acc
    # soft-clip highlights so the core does not blow out to flat white
    return 1 - np.exp(-out * 1.25)


def grade(raw_path, left_dark=True):
    im = Image.open(raw_path).convert("RGB")
    w, h = im.size
    s = w / 1280
    rgb = np.asarray(im, np.float32) / 255
    rgb = bloom(rgb, s)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    nx, ny = xx / w, yy / h
    # horizon haze (cyan-teal band where the grid fades out)
    haze = np.exp(-((ny - 0.66) / 0.06) ** 2)[..., None] * np.array([0.02, 0.09, 0.11])
    rgb = rgb + haze
    # left-side darkening for copy
    if left_dark:
        k = np.clip((nx - 0.08) / 0.5, 0, 1) ** 1.6
        rgb = rgb * (0.22 + 0.78 * k)[..., None]
    # vignette
    v = 1 - 0.55 * (((nx - 0.6) / 0.75) ** 2 + ((ny - 0.5) / 0.8) ** 2)
    rgb = rgb * np.clip(v, 0.25, 1)[..., None]
    # void tint + grain
    rgb = rgb + np.array([0.008, 0.016, 0.039]) * 0.6
    rng = np.random.default_rng(1213)
    rgb = rgb + rng.normal(0, 0.012, (h, w, 1))
    return Image.fromarray((np.clip(rgb, 0, 1) * 255).astype(np.uint8))


def gradient_text(base, xy, text, fnt, tracking, c0, c1, glow=True):
    """Draw wide-tracked text with a left->right gradient fill and a soft glow."""
    w, h = base.size
    mask = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(mask)
    x, y = xy
    for ch in text:
        d.text((x, y), ch, font=fnt, fill=255)
        x += d.textlength(ch, font=fnt) + tracking
    x_end = x - tracking
    bbox = mask.getbbox() or (0, 0, w, h)
    grad = np.zeros((h, w, 3), np.float32)
    t = np.clip((np.arange(w) - bbox[0]) / max(1, bbox[2] - bbox[0]), 0, 1)
    for i in range(3):
        grad[:, :, i] = (c0[i] * (1 - t) + c1[i] * t)[None, :]
    fill = Image.fromarray(grad.astype(np.uint8))
    if glow:
        g = mask.filter(ImageFilter.GaussianBlur(max(6, fnt.size // 5)))
        glow_layer = Image.new("RGB", (w, h), CYAN)
        base.paste(glow_layer, (0, 0), g.point(lambda v: int(v * 0.55)))
    base.paste(fill, (0, 0), mask)
    return x_end


def tracked_width(d, text, fnt, tracking):
    return sum(d.textlength(ch, font=fnt) for ch in text) + tracking * (len(text) - 1)


def wordmark(im, hud=False):
    w, h = im.size
    s = w / 1280
    d = ImageDraw.Draw(im)
    x0 = int(84 * s)
    # kicker
    kick = font(FONT_MONO, int(15 * s))
    d.text((x0, int(212 * s)), "NORTH POLE ORBITAL COURT", font=kick, fill=CYAN + (255,))
    d.line((x0, int(240 * s), x0 + int(46 * s), int(240 * s)), fill=MAGENTA, width=max(2, int(2 * s)))
    # wordmark
    big = font(FONT_BOLD, int(64 * s))
    gradient_text(im, (x0 - int(4 * s), int(252 * s)), "SLEIGHPROOF", big, int(8 * s), CYAN, WHITE)
    # tagline
    tag = font(FONT_REG, int(25 * s))
    d.text((x0, int(358 * s)), "No patch ships until it", font=tag, fill=(214, 236, 242))
    d.text((x0, int(392 * s)), "survives the trial.", font=tag, fill=(214, 236, 242))
    # chips
    chip = font(FONT_MONO, int(13 * s))
    cx = x0
    for label, col in (("DROID WRITES", CYAN), ("COURT TRIES", MAGENTA), ("GATE DECIDES", AMBER)):
        tw = d.textlength(label, font=chip)
        pad = int(10 * s)
        y = int(452 * s)
        d.rectangle((cx, y, cx + tw + 2 * pad, y + int(28 * s)), outline=col, width=max(1, int(1 * s)))
        d.text((cx + pad, y + int(7 * s)), label, font=chip, fill=col)
        cx += tw + 2 * pad + int(10 * s)
    if hud:
        hud_frame(im)
    return im


def hud_frame(im):
    w, h = im.size
    s = w / 1280
    over = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(over)
    m = int(22 * s)
    L = int(40 * s)
    lw = max(2, int(2 * s))
    c = CYAN + (230,)
    for (x, y, dx, dy) in ((m, m, 1, 1), (w - m, m, -1, 1), (m, h - m, 1, -1), (w - m, h - m, -1, -1)):
        d.line((x, y, x + dx * L, y), fill=c, width=lw)
        d.line((x, y, x, y + dy * L), fill=c, width=lw)
    thin = CYAN + (70,)
    d.line((m + L + int(12 * s), m, w - m - L - int(12 * s), m), fill=thin, width=1)
    d.line((m + L + int(12 * s), h - m, w - m - L - int(12 * s), h - m), fill=thin, width=1)
    # tick marks along the bottom rail
    for i in range(0, 41):
        x = int(w * 0.3) + i * int(14 * s)
        tl = int(8 * s) if i % 5 == 0 else int(4 * s)
        d.line((x, h - m, x, h - m - tl), fill=CYAN + (120,), width=1)
    mono = font(FONT_MONO, int(12 * s))
    d.text((m + int(8 * s), m + int(10 * s)), "NPOC // COURT CORE ONLINE", font=mono, fill=CYAN + (220,))
    d.ellipse((m + int(8 * s), m + int(30 * s), m + int(16 * s), m + int(38 * s)), fill=GREEN + (255,))
    d.text((m + int(22 * s), m + int(27 * s)), "GATE: DETERMINISTIC", font=mono, fill=GREEN + (220,))
    rt = "LAT 90.0000 N  //  SECTOR 12-13"
    d.text((w - m - int(8 * s) - d.textlength(rt, font=mono), m + int(10 * s)), rt, font=mono, fill=CYAN + (200,))
    rt2 = "TRIAL 0042  NICE 93/100"
    d.text((w - m - int(8 * s) - d.textlength(rt2, font=mono), m + int(27 * s)), rt2, font=mono,
           fill=AMBER + (220,))
    bl = "SLEIGH THE BACKLOG // SF 2026.12.13"
    d.text((m + int(8 * s), h - m - int(24 * s)), bl, font=mono, fill=CYAN + (170,))
    br = "PROSECUTOR  DEFENDER  JUDGE"
    d.text((w - m - int(8 * s) - d.textlength(br, font=mono), h - m - int(24 * s)), br, font=mono,
           fill=MAGENTA + (200,))
    # reticle around the core
    cx, cy, r = int(w * 0.70), int(h * 0.62), int(150 * s)
    d.arc((cx - r, cy - r, cx + r, cy + r), 200, 250, fill=CYAN + (110,), width=1)
    d.arc((cx - r, cy - r, cx + r, cy + r), 20, 70, fill=CYAN + (110,), width=1)
    base = im.convert("RGBA")
    base.alpha_composite(over)
    im.paste(base.convert("RGB"))


def core_png(raw_path, dst):
    im = Image.open(raw_path).convert("RGBA")
    a = np.asarray(im, np.float32) / 255
    rgb, alpha = a[..., :3], a[..., 3:]
    prem = rgb * alpha
    lum = prem.max(axis=2, keepdims=True)
    bright = Image.fromarray((np.clip((lum - 0.3) / 0.7, 0, 1) * prem * 255).astype(np.uint8))
    glow = np.zeros_like(prem)
    for r, w in ((4, 0.6), (14, 0.5), (40, 0.35)):
        glow += np.asarray(bright.filter(ImageFilter.GaussianBlur(r)), np.float32) / 255 * w
    out_prem = prem + glow
    out_prem = 1 - np.exp(-out_prem * 1.3)
    out_a = np.clip(np.maximum(alpha, out_prem.max(axis=2, keepdims=True)), 0, 1)
    out_rgb = np.where(out_a > 1e-4, out_prem / np.maximum(out_a, 1e-4), 0)
    res = np.concatenate([np.clip(out_rgb, 0, 1), out_a], axis=2)
    Image.fromarray((res * 255).astype(np.uint8), "RGBA").save(dst, optimize=True)


def main():
    hero = grade(os.path.join(OUT, "hero_raw.png"))
    hero.save(os.path.join(APP, "docs", "hero.png"), optimize=True)

    social = grade(os.path.join(OUT, "social_raw.png"))
    wordmark(social.copy()).save(os.path.join(APP, "docs", "social-preview.png"), optimize=True)
    wordmark(social.copy(), hud=True).save(os.path.join(APP, "docs", "hero-banner.png"), optimize=True)

    core_png(os.path.join(OUT, "core_raw.png"), os.path.join(APP, "public", "core.png"))
    print("done")


if __name__ == "__main__":
    main()
