#!/usr/bin/env python3
"""
Asha Garment Factory — T-shirt designer photo builder

Turns front-facing colourway photos into what /customize-your-tshirt/ needs:

  Images/mockups/<style>-<colour>.webp      the photo
  Images/mockups/<style>-<colour>-map.webp  R = fabric shading, G = fabric mask
                                            (where print may go), B = softened
                                            brightness (bends print over folds)
  js/tshirt-mockups.js                      styles, colours, chest position and
                                            pixels-per-cm for every photo

Source photos: the S/S 2027 menswear catalogue PDF. Extract its images with
  pdfimages -j -p "MENS  2027 CATALOGUE AGF.pdf" <folder>/img
then run
  python3 _tools/mockups/build_mockups.py <folder>

Needs Pillow and numpy. Check the preview sheets it writes to <folder>/_check/
(masks in pink; red box = 22 cm centre-chest print, blue = left chest).
If a mask leaks or has gaps, tune that photo in mask-overrides.json; if a print
sits off-centre or at the wrong size, fix it in calib-overrides.json.

Sharper photos: replace a photo by putting a file named <style>-<colour>.png
(e.g. box-navy.png) in <folder>/replace/ — it is used instead of the
catalogue crop. Front-facing, plain background, arms not covering the chest.
"""

import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))

# style key, name, catalogue code, fabric note, chest-print top (cm below collar),
# visible torso width (cm, for scale), seed point for the mask (fraction of photo),
# crop box inside the polaroid frame (None = whole image), colours → catalogue image
STYLES = [
    ('regular', 'Regular Fit T-Shirt', 'SFA/MEN/001', '100% cotton single jersey, 180 GSM · straight regular fit',
     7, 50, (0.5, 0.42), (35, 62, 317, 458),
     [('Black', '009-000'), ('Coconut White', '009-002'), ('Navy', '009-008'), ('Dark Grey', '009-010'),
      ('Forest Green', '009-016'), ('Sage Green', '009-004'), ('Powder Blue', '009-006'), ('Pink', '009-012'),
      ('Burgundy', '009-014'), ('Burnt Orange', '009-018')]),
    ('box', 'Box Fit T-Shirt', 'SFA/MEN/008', '100% cotton French terry, 220 GSM · oversized box fit, dropped shoulders',
     8, 58, (0.5, 0.45), (35, 62, 317, 458),
     [('Black', '022-000'), ('Coconut White', '022-002'), ('Navy', '022-008'), ('Dark Grey', '022-010'),
      ('Forest Green', '022-016'), ('Sage Green', '022-004'), ('Powder Blue', '022-006'), ('Pink', '022-012'),
      ('Beet Red', '022-014'), ('Burnt Orange', '022-018')]),
    ('raglan', 'Raglan Sleeve T-Shirt', 'SFA/MEN/003', '100% cotton single jersey, 180 GSM · contrast raglan sleeves',
     7, 46, (0.5, 0.55), (50, 88, 453, 656),
     [('White + Terracotta', '013-000'), ('White + Forest Green', '013-002'), ('White + Brown', '013-004')]),
    ('ringer', 'Ringer T-Shirt', 'SFA/MEN/004', '100% cotton single jersey, 180 GSM · contrast ribbed collar and cuffs',
     7, 50, (0.5, 0.42), None,
     [('White + Powder Blue', '015-000'), ('White + Navy', '015-001'), ('White + Hibiscus Red', '015-002')]),
    ('henley', 'Henley T-Shirt', 'SFA/MEN/005', '100% cotton single jersey, 180 GSM · buttoned Henley neckline',
     15, 54, (0.40, 0.52), None,
     [('Grey', '017-000'), ('Black', '017-001'), ('Brown', '017-002')]),
]

# Second colour for two-tone swatches (sleeves / trims)
SECOND = {'raglan-white-terracotta': '#b5614b', 'raglan-white-forest-green': '#22392c',
          'raglan-white-brown': '#583222', 'ringer-white-powder-blue': '#8fb3d9',
          'ringer-white-navy': '#1c2238', 'ringer-white-hibiscus-red': '#d8283a'}


def key_for(style, colour):
    return f"{style}-{colour.lower().replace(' + ', '-').replace(' ', '-')}"


def grow(sim, seed=None, start=None):
    """Region-grow inside `sim` from a seed pixel (or a start mask)."""
    if start is None:
        m = np.zeros_like(sim)
        m[seed[1], seed[0]] = True
    else:
        m = start & sim
    for _ in range(3000):
        n = m.copy()
        n[1:] |= m[:-1]; n[:-1] |= m[1:]; n[:, 1:] |= m[:, :-1]; n[:, :-1] |= m[:, 1:]
        n &= sim
        if (n == m).all():
            break
        m = n
    return m


def fabric_mask(im, seed_frac, o):
    w, h = im.size
    ycc = np.asarray(im.filter(ImageFilter.GaussianBlur(1.2)).convert('YCbCr')).astype(float)
    sx, sy = o.get('seed', seed_frac)
    seed = (int(sx * w), int(sy * h))
    y0, cb0, cr0 = np.median(ycc[seed[1] - 6:seed[1] + 7, seed[0] - 6:seed[0] + 7].reshape(-1, 3), 0)
    Y, Cb, Cr = ycc[..., 0], ycc[..., 1], ycc[..., 2]
    tc = o.get('tc', 9)
    if 'dl' in o:
        ok = (Y > y0 - o['dl'][0]) & (Y < y0 + o['dl'][1])
    else:
        ok = (Y > y0 * o.get('lo', 0.5)) & (Y < min(255, y0 * o.get('hi', 1.25) + 12))
    sim = ok & (abs(Cb - cb0) < o.get('tcb', tc)) & (abs(Cr - cr0) < o.get('tcr', tc))
    if 'ymax' in o:
        sim[int(o['ymax'] * h):] = False
    m = grow(sim, seed)

    mi = Image.fromarray((m * 255).astype('uint8'))
    cl = o.get('close', 5)
    for _ in range(o.get('passes', 1)):
        mi = mi.filter(ImageFilter.MaxFilter(cl)).filter(ImageFilter.MinFilter(cl))
    m = np.asarray(mi) > 127
    if o.get('fill'):   # fill holes fully enclosed by the shirt
        comp = ~m
        border = np.zeros_like(m)
        border[0] = border[-1] = True; border[:, 0] = border[:, -1] = True
        m = m | (comp & ~grow(comp, start=border))
    if o.get('hull'):   # light shirts: fill each row/column between the shirt's edges
        hm, hc = m.copy(), m.copy()
        for r in range(h):
            xs = np.nonzero(m[r])[0]
            if len(xs) > 5: hm[r, xs.min():xs.max() + 1] = True
        for c in range(w):
            ys = np.nonzero(m[:, c])[0]
            if len(ys) > 5: hc[ys.min():ys.max() + 1, c] = True
        m = hm & hc if o['hull'] == 2 else hm | hc
    return Image.fromarray((m * 255).astype('uint8')).filter(ImageFilter.MinFilter(3))


def calibrate(mask, width_cm, o):
    m = np.asarray(mask) > 127
    h, w = m.shape
    rows = [r for r in range(h) if m[r].sum() > w * 0.08]
    top, bot = rows[0], rows[-1]
    band = range(top + int((bot - top) * 0.30), top + int((bot - top) * 0.45))
    cx = np.median([(np.nonzero(m[r])[0].min() + np.nonzero(m[r])[0].max()) / 2 for r in band])
    ys = np.nonzero(m[:, int(cx)])[0]
    collar = ys[ys > top - 5].min() if len(ys) else top
    spans = [np.ptp(np.nonzero(m[r])[0]) for r in range(top + int((bot - top) * 0.5), top + int((bot - top) * 0.7))
             if m[r].any()]
    width = o.get('width', float(np.median(spans)))
    return {'cx': round(float(o.get('cx', cx)), 1), 'collar': int(o.get('collar', collar)),
            'pxcm': round(width / width_cm, 3)}


def main(folder):
    mask_ovr = json.load(open(os.path.join(HERE, 'mask-overrides.json')))
    cal_ovr = json.load(open(os.path.join(HERE, 'calib-overrides.json')))
    out_img = os.path.join(ROOT, 'Images', 'mockups')
    check = os.path.join(folder, '_check')
    os.makedirs(out_img, exist_ok=True)
    os.makedirs(check, exist_ok=True)

    data, previews = {}, []
    for key, name, code, fabric, chest_top, width_cm, seed, crop, colours in STYLES:
        entries = []
        for colour, src in colours:
            k = key_for(key, colour)
            replacement = os.path.join(folder, 'replace', k + '.png')
            if os.path.exists(replacement):
                im = Image.open(replacement).convert('RGB')
            else:
                im = Image.open(os.path.join(folder, f'img-{src}.jpg')).convert('RGB')
                if crop:
                    im = im.crop(crop)
            mask = fabric_mask(im, seed, mask_ovr.get(k, {}))
            cal = calibrate(mask, width_cm, cal_ovr.get(k, {}))

            # Map: shading relative to the shirt's median brightness, mask, softened brightness
            m = np.asarray(mask.filter(ImageFilter.GaussianBlur(0.8))).astype(float) / 255
            Y = np.asarray(im.convert('L')).astype(float)
            shade = np.clip(Y / max(np.median(Y[m > 0.5]), 1), 0.35, 1.5)
            soft = np.asarray(im.convert('L').filter(ImageFilter.GaussianBlur(1.5))).astype(float)
            mp = np.dstack([np.clip(shade * 170, 0, 255), m * 255, soft]).astype('uint8')
            im.save(os.path.join(out_img, k + '.webp'), 'WEBP', quality=90, method=6)
            Image.fromarray(mp).save(os.path.join(out_img, k + '-map.webp'), 'WEBP', lossless=True, method=6)

            px = np.asarray(im).reshape(-1, 3)[np.asarray(mask).reshape(-1) > 127]
            sw = '#%02x%02x%02x' % tuple(np.median(px, 0).astype(int))
            entries.append({'name': colour, 'file': k, 'swatch': sw, 'second': SECOND.get(k),
                            'w': im.width, 'h': im.height, **cal})

            # Preview for checking: mask in pink, print boxes
            pv = Image.composite(Image.blend(im, Image.new('RGB', im.size, (255, 0, 200)), 0.5), im, mask)
            d = ImageDraw.Draw(pv)
            p, top = cal['pxcm'], cal['collar'] + chest_top * cal['pxcm']
            d.rectangle([cal['cx'] - 11 * p, top, cal['cx'] + 11 * p, top + 15 * p], outline=(255, 0, 0), width=2)
            lx = cal['cx'] + 9.5 * p
            d.rectangle([lx - 4.5 * p, top + 1 * p, lx + 4.5 * p, top + 6 * p], outline=(0, 160, 255), width=2)
            previews.append((k, pv))
            print(f'  {k}: {cal}')
        data[key] = {'name': name, 'code': code, 'fabric': fabric, 'chestTop': chest_top, 'colours': entries}

    js = ('/* Generated by _tools/mockups/build_mockups.py from the S/S 2027 menswear catalogue photos.\n'
          '   cx/collar are in photo pixels; pxcm = photo pixels per centimetre on the garment. */\n'
          'window.AGF_MOCKUPS = ' + json.dumps(data, indent=1) + ';\n')
    open(os.path.join(ROOT, 'js', 'tshirt-mockups.js'), 'w').write(js)

    W, H = 200, 290
    sheet = Image.new('RGB', (W * 8, (H + 14) * ((len(previews) + 7) // 8)), 'white')
    d = ImageDraw.Draw(sheet)
    for i, (k, pv) in enumerate(previews):
        pv.thumbnail((W, H))
        x, y = (i % 8) * W, (i // 8) * (H + 14)
        sheet.paste(pv, (x, y))
        d.text((x, y + H), k[:32], fill='black')
    sheet.save(os.path.join(check, 'mockups-check.png'))
    print(f'Done. Check {os.path.join(check, "mockups-check.png")}')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    main(sys.argv[1])
