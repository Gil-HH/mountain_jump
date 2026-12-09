#!/usr/bin/env python3
"""Prepare game sprites from generated art (e.g. Nano Banana).

Input : art-src/<key>.webp|png|jpg   one object on a flat magenta (#FF00FF) background
Output: public/assets/<key>.webp      transparent, trimmed, sized to 4x the sprite box
        public/assets/bg_<zone>.webp  full-screen scene per height zone (art-src/bg_<zone>.*, 9:16, opaque)
        public/assets/sprite-meta.js  which images exist + measurements the game uses
        public/icons/apple-touch-icon.png   (when strawberry.* is present)
        public/index.html             <link rel="preload"> lines between the sprite-preload markers

Keys and sprite boxes (world units) must match SPRITES in public/js/sprites.js.
This is a one-off asset tool: the game itself has no build step.

Requires Python 3 with Pillow and numpy:   pip install pillow numpy
Run from anywhere:                         python3 tools/prepare_sprites.py
"""

import argparse
import json
import re
import sys
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SCALE = 4  # output pixels per world unit

# key: (width, height, mode)   mode 'fit' keeps the aspect ratio, 'fill' stretches to the box
# (platforms: the top edge must be exactly the landing surface and the width the hitbox).
SPRITES = {
    'strawberry': (44, 52, 'fit'),
    'strawberry_hurt': (44, 52, 'fit'),
    'rock0': (76, 24, 'fill'),
    'rock1': (76, 24, 'fill'),
    'rock2': (76, 24, 'fill'),
    'rock_cracked': (76, 24, 'fill'),
    'husky_sleep': (76, 48, 'fit'),
    'husky_awake': (76, 48, 'fit'),
    'tiramisu': (40, 36, 'fit'),
    'mosque': (120, 116, 'fit'),
    'village_sign': (56, 48, 'fit'),
    'deli': (100, 88, 'fit'),
    # scenery
    'olive': (64, 60, 'fit'),
    'oak': (72, 74, 'fit'),
    'bush': (46, 26, 'fit'),
    'boulder': (48, 30, 'fit'),
    'cloud': (140, 56, 'fit'),
    'cloud_small': (84, 34, 'fit'),
    'ground': (360, 150, 'fill'),  # top rows = flowers; IMAGE_META.ground.surface = the grass line
}

# Full-screen scene backgrounds, one per height zone (opaque, no background removal).
# Only bg_valley is preloaded; the game loads the others after it starts.
BACKDROPS = ['bg_valley', 'bg_oak', 'bg_rocky', 'bg_clouds', 'bg_night']
BACKDROP_WIDTH = 900
EXTS = ('.webp', '.png', '.jpg', '.jpeg')
MAGENTA = np.array([255.0, 0.0, 255.0])


# ── background removal ──────────────────────────────────────────────────────────────
def key_out_magenta(rgb):
    """rgb: float array (H, W, 3) 0..255 → rgba float array with magenta removed.

    "Magenta-ness" m = (min(R, B) - G) / 255 is ~1 on the background and ~0 on the art.
    Alpha ramps between them; edge colours are un-mixed from the magenta so no pink fringe
    is left (lossy WebP smears colour around edges)."""
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    m = np.clip((np.minimum(r, b) - g) / 255.0, 0.0, 1.0)
    alpha = np.clip((0.85 - m) / (0.85 - 0.30), 0.0, 1.0)
    # un-mix partially transparent pixels: P = a·F + (1 - a)·M  →  F = (P - (1 - a)·M) / a
    a = alpha[..., None]
    safe = np.maximum(a, 1e-3)
    fg = np.where(a < 0.999, (rgb - (1.0 - a) * MAGENTA) / safe, rgb)
    fg = np.clip(fg, 0.0, 255.0)
    return np.dstack([fg, alpha * 255.0])


def components(mask):
    """4-connected components of a small boolean mask → (labels, sizes)."""
    h, w = mask.shape
    labels = np.zeros((h, w), dtype=np.int32)
    sizes = [0]
    current = 0
    for y0 in range(h):
        row = mask[y0]
        for x0 in range(w):
            if not row[x0] or labels[y0, x0]:
                continue
            current += 1
            labels[y0, x0] = current
            q = deque([(y0, x0)])
            n = 0
            while q:
                y, x = q.popleft()
                n += 1
                for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                    if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not labels[ny, nx]:
                        labels[ny, nx] = current
                        q.append((ny, nx))
            sizes.append(n)
    return labels, sizes


def remove_specks(rgba):
    """Drops tiny islands (compression noise) but keeps real separate parts (z letters, '!')."""
    alpha = rgba[..., 3]
    h, w = alpha.shape
    f = max(1, int(np.ceil(max(h, w) / 320)))  # label on a downscaled mask for speed
    small = alpha[: h - h % f, : w - w % f].reshape(h // f, f, w // f, f).max(axis=(1, 3)) > 128
    labels, sizes = components(small)
    if len(sizes) <= 1:
        return rgba
    biggest = max(sizes[1:])
    keep_ids = [i for i, n in enumerate(sizes) if i > 0 and n >= max(4, biggest * 0.002)]
    keep_small = np.isin(labels, keep_ids)
    keep = np.kron(keep_small, np.ones((f, f), dtype=bool))
    keep = np.pad(keep, ((0, h - keep.shape[0]), (0, w - keep.shape[1])))
    keep_img = Image.fromarray((keep * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(2 * f + 1))
    rgba = rgba.copy()
    rgba[..., 3] *= np.asarray(keep_img) > 0
    return rgba


# Buildings often come with a thin ground line drawn wider than the building itself;
# it would make the trimmed image wider and so shrink the building in the game.
GROUND_LINE_KEYS = {'mosque', 'deli'}


def strip_ground_line(rgba):
    """Clears what sticks out sideways in the bottom 4% of the object (a ground line)."""
    solid = rgba[..., 3] > 128
    rows = np.nonzero(solid.any(axis=1))[0]
    if len(rows) == 0:
        return rgba
    top, bottom = rows.min(), rows.max()
    band = max(4, int((bottom - top) * 0.04))
    ref = [np.nonzero(solid[y])[0] for y in range(bottom - 3 * band, bottom - band) if solid[y].any()]
    if not ref:
        return rgba
    x0, x1 = min(r.min() for r in ref), max(r.max() for r in ref)
    pad = max(2, rgba.shape[1] // 300)
    out = rgba.copy()
    out[bottom - band: bottom + 1, : max(0, x0 - pad), 3] = 0
    out[bottom - band: bottom + 1, x1 + pad + 1:, 3] = 0
    return out


def trim(rgba):
    ys, xs = np.nonzero(rgba[..., 3] > 8)
    if len(xs) == 0:
        raise ValueError('nothing left after removing the background (is it magenta #FF00FF?)')
    return rgba[ys.min(): ys.max() + 1, xs.min(): xs.max() + 1]


def to_image(rgba):
    return Image.fromarray(np.round(rgba).astype(np.uint8), 'RGBA')


def resize(img, size):
    # Resize in premultiplied alpha so edges don't pick up dark or coloured halos.
    return img.convert('RGBa').resize(size, Image.LANCZOS).convert('RGBA')


# ── measurements ────────────────────────────────────────────────────────────────────
def board_rect(img, colour):
    """Largest wide flat region of the board colour → [x0, y0, x1, y1] as fractions."""
    a = np.asarray(img).astype(np.float32)
    r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    if colour == 'green':
        mask = (g > r + 25) & (g > b + 5) & (al > 230)
    else:  # red
        mask = (r > 140) & (r > g + 70) & (r > b + 50) & (al > 230)
    labels, sizes = components(mask)
    best, best_n = None, 0
    for i in range(1, len(sizes)):
        ys, xs = np.nonzero(labels == i)
        bw, bh = xs.max() - xs.min() + 1, ys.max() - ys.min() + 1
        if bw >= 1.8 * bh and sizes[i] > best_n:
            best, best_n = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1), sizes[i]
    if not best:
        return None
    w, h = img.size
    return [round(best[0] / w, 4), round(best[1] / h, 4), round(best[2] / w, 4), round(best[3] / h, 4)]


def crack_split(img):
    """x position (fraction of width) of the main vertical crack in the middle of the rock."""
    a = np.asarray(img).astype(np.float32)
    lum = 0.299 * a[..., 0] + 0.587 * a[..., 1] + 0.114 * a[..., 2]
    opaque = a[..., 3] > 200
    ref = np.percentile(lum[opaque], 60) if opaque.any() else 128
    dark = (lum < ref * 0.55) & opaque
    w = img.size[0]
    counts = dark.sum(axis=0).astype(np.float32)
    counts = np.convolve(counts, np.ones(5) / 5, mode='same')
    lo, hi = int(w * 0.3), int(w * 0.7)
    x = lo + int(np.argmax(counts[lo:hi]))
    return round(x / w, 4)


def ground_surface(img):
    """Fraction of the height where the solid grass starts (rows almost fully covered)."""
    a = np.asarray(img)[..., 3] > 128
    cover = a.mean(axis=1)
    rows = np.nonzero(cover > 0.97)[0]
    return round(float(rows[0]) / img.size[1], 4) if len(rows) else 0.0


def husky_back(img):
    """Height (world units, above the sprite's bottom) of the dog's back."""
    a = np.asarray(img)[..., 3] > 128
    h, w = a.shape
    labels, sizes = components(a)
    dog = labels == (1 + int(np.argmax(sizes[1:])))
    tops = []
    for x in range(int(w * 0.4), int(w * 0.85)):
        ys = np.nonzero(dog[:, x])[0]
        if len(ys):
            tops.append(ys.min())
    top = float(np.median(tops)) if tops else 0.0
    return round((h - top) / SCALE, 1)


# ── outputs ─────────────────────────────────────────────────────────────────────────
def apple_touch_icon(strawberry, path):
    size = 180
    icon = Image.new('RGBA', (size, size))
    d = ImageDraw.Draw(icon)
    top, bottom = np.array([0x7E, 0xC8, 0xF2]), np.array([0xDF, 0xF3, 0xFF])
    for y in range(size):
        c = top + (bottom - top) * y / (size - 1)
        d.line([(0, y), (size, y)], fill=tuple(int(v) for v in c))
    hills = [(x, 140 - 12 * np.sin(x * 0.04 + 1)) for x in range(0, size + 6, 6)]
    d.polygon([(0, size)] + hills + [(size, size)], fill=(0x86, 0xB3, 0x91))
    k = min(150 / strawberry.width, 150 / strawberry.height)
    s = resize(strawberry, (round(strawberry.width * k), round(strawberry.height * k)))
    icon.alpha_composite(s, ((size - s.width) // 2, (size - s.height) // 2 - 2))
    icon.convert('RGB').save(path, 'PNG', optimize=True)


def write_meta(path, files, meta, backdrops):
    body = (
        '// Generated by tools/prepare_sprites.py. Do not edit by hand: re-run the tool.\n'
        '// ASSET_FILES: sprite images found in art-src/ and processed into public/assets/.\n'
        '// IMAGE_META: measurements taken from those images (fractions of the image size,\n'
        '// husky "back" in world units above the sprite bottom).\n'
        f'export const ASSET_FILES = {json.dumps(files, indent=2)};\n\n'
        f'export const IMAGE_META = {json.dumps(meta, indent=2)};\n\n'
        '// BACKDROP_FILES: full-screen scene backgrounds per height zone (key bg_<zone id>).\n'
        f'export const BACKDROP_FILES = {json.dumps(backdrops, indent=2)};\n'
    )
    path.write_text(body, encoding='utf-8')


def write_preloads(index_path, files):
    html = index_path.read_text(encoding='utf-8')
    pattern = re.compile(r'(<!-- sprite-preload:start -->)(.*?)(\s*<!-- sprite-preload:end -->)', re.S)
    if not pattern.search(html):
        print('  ! index.html has no sprite-preload markers; preload links not written')
        return
    links = ''.join(f'\n  <link rel="preload" as="image" type="image/webp" href="{src}">' for src in files.values())
    index_path.write_text(pattern.sub(lambda m: m.group(1) + links + m.group(3), html), encoding='utf-8')


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--src', default=ROOT / 'art-src', type=Path)
    ap.add_argument('--out', default=ROOT / 'public' / 'assets', type=Path)
    ap.add_argument('--index', default=ROOT / 'public' / 'index.html', type=Path)
    ap.add_argument('--icon', default=ROOT / 'public' / 'icons' / 'apple-touch-icon.png', type=Path)
    ap.add_argument('--quality', default=90, type=int)
    args = ap.parse_args()

    args.out.mkdir(parents=True, exist_ok=True)
    files, meta, warnings = {}, {}, []
    processed = {}
    for key, (bw, bh, mode) in SPRITES.items():
        src = next((args.src / f'{key}{ext}' for ext in EXTS if (args.src / f'{key}{ext}').exists()), None)
        if not src:
            continue
        rgb = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
        corners = np.concatenate([rgb[:8, :8].reshape(-1, 3), rgb[:8, -8:].reshape(-1, 3)])  # top corners
        if np.abs(corners.mean(axis=0) - MAGENTA).max() > 60:
            warnings.append(f'{key}: the background does not look magenta (corners ≈ {corners.mean(axis=0).round()})')
        rgba = remove_specks(key_out_magenta(rgb))
        if key in GROUND_LINE_KEYS:
            rgba = strip_ground_line(rgba)
        img = to_image(trim(rgba))
        tw, th = bw * SCALE, bh * SCALE
        if mode == 'fill':
            distortion = (img.width / img.height) / (bw / bh) - 1
            if abs(distortion) > 0.2:
                warnings.append(f'{key}: proportions are {img.width / img.height:.2f}:1, the platform needs '
                                f'{bw / bh:.2f}:1, so it is stretched {distortion * -100:+.0f}% (consider regenerating)')
            size = (tw, th)
        else:
            k = min(tw / img.width, th / img.height)
            size = (max(1, round(img.width * k)), max(1, round(img.height * k)))
        out_img = resize(img, size)
        out_path = args.out / f'{key}.webp'
        out_img.save(out_path, 'WEBP', quality=args.quality, method=6)
        files[key] = f'assets/{key}.webp'
        processed[key] = out_img
        kb = out_path.stat().st_size / 1024
        print(f'  {key:16} {src.name:22} → {out_path.name:20} {out_img.width}×{out_img.height}px  {kb:5.1f} KB')

        if key in ('village_sign', 'deli'):
            rect = board_rect(out_img, 'green' if key == 'village_sign' else 'red')
            if rect:
                meta[key] = {'board': rect}
            else:
                warnings.append(f'{key}: could not find the blank sign board; the sign text will not be drawn')
        elif key == 'rock_cracked':
            meta[key] = {'split': crack_split(out_img)}
        elif key == 'husky_sleep':
            meta[key] = {'back': husky_back(out_img)}
        elif key == 'ground':
            meta[key] = {'surface': ground_surface(out_img)}

    backdrops = {}
    for key in BACKDROPS:
        src = next((args.src / f'{key}{ext}' for ext in EXTS if (args.src / f'{key}{ext}').exists()), None)
        if not src:
            continue
        img = Image.open(src).convert('RGB')
        if abs(img.width / img.height - 9 / 16) > 0.05:
            warnings.append(f'{key}: {img.width}x{img.height} is not 9:16; it will be cropped to fill the screen')
        h = round(img.height * BACKDROP_WIDTH / img.width)
        out_path = args.out / f'{key}.webp'
        img.resize((BACKDROP_WIDTH, h), Image.LANCZOS).save(out_path, 'WEBP', quality=82, method=6)
        backdrops[key] = f'assets/{key}.webp'
        print(f'  {key:16} {src.name:22} → {out_path.name:20} {BACKDROP_WIDTH}×{h}px  {out_path.stat().st_size / 1024:5.1f} KB')

    # Remove processed files whose source is gone.
    for old in args.out.glob('*.webp'):
        if (old.stem in SPRITES and old.stem not in files) or (old.stem in BACKDROPS and old.stem not in backdrops):
            old.unlink()
            print(f'  removed {old.name} (no source in {args.src.name}/)')

    write_meta(args.out / 'sprite-meta.js', files, meta, backdrops)
    preload = dict(files)
    if 'bg_valley' in backdrops:
        preload['bg_valley'] = backdrops['bg_valley']
    write_preloads(args.index, preload)
    if 'strawberry' in processed:
        apple_touch_icon(processed['strawberry'], args.icon)
        print(f'  apple-touch-icon.png regenerated from the strawberry')

    print(f'\n{len(files)} sprite(s) prepared; measurements: {json.dumps(meta)}')
    if 'husky_sleep' in meta:
        print(f'  husky back is {meta["husky_sleep"]["back"] - 4:.1f} units above the rock top '
              f'(PLATFORM.huskyTop in public/js/config.js is the landing line)')
    for w in warnings:
        print('  ! ' + w)
    return 0


if __name__ == '__main__':
    sys.exit(main())
