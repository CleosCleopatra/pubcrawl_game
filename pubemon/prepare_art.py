"""Turns the original drawings into square PNGs with a transparent background, in pubemon/art/.
   python prepare_art.py   (reads the originals from pubemon/art_src/)

Three ways of removing the background, picked per file:
  alpha : the PNG already has a transparent background. Keep it, only clean up faint halo pixels.
  black : pure black background (value 0-1). The outlines are dark but not that dark (4-30),
          so only pixels that are almost exactly black AND connected to the edge are removed.
  white : white background (the JPGs). Everything inside the character's dark outline is kept,
          including white parts; only white outside the outline is removed, with soft edges.
"""
import os, numpy as np
from scipy import ndimage
from collections import deque
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); SRC = os.path.join(HERE, 'art_src'); OUT = os.path.join(HERE, 'art')
SIZE = 256

def flood(passable, seeds_mask=None):
    """Pixels reachable from the image border through `passable` pixels."""
    h, w = passable.shape; seen = np.zeros((h, w), bool); q = deque()
    border = [(y, x) for x in range(w) for y in (0, h - 1)] + [(y, x) for y in range(h) for x in (0, w - 1)]
    for y, x in border:
        if passable[y, x] and not seen[y, x]: seen[y, x] = True; q.append((y, x))
    while q:
        y, x = q.popleft()
        for yy, xx in ((y-1, x), (y+1, x), (y, x-1), (y, x+1)):
            if 0 <= yy < h and 0 <= xx < w and not seen[yy, xx] and passable[yy, xx]: seen[yy, xx] = True; q.append((yy, xx))
    return seen

def enclosed(mask, min_area):
    """Patches of `mask` of at least min_area pixels (anywhere in the picture)."""
    lab, n = ndimage.label(mask)
    if not n: return np.zeros_like(mask)
    sizes = ndimage.sum(mask, lab, range(1, n + 1))
    keep = np.zeros(n + 1, bool); keep[1:] = sizes >= min_area
    return keep[lab]

def halo_holes(mask):
    lab, n = ndimage.label(mask); h, w = mask.shape; out = np.zeros_like(mask)
    for i, sl in enumerate(ndimage.find_objects(lab), 1):
        if sl is None: continue
        hh, ww = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
        if ww >= 3*hh and (sl[0].start + sl[0].stop)/2 < 0.35*h and ww > 0.05*w:
            out |= lab == i
    return out

def dilate(m, k):
    out = m.copy()
    for _ in range(k):
        g = out.copy(); g[1:] |= out[:-1]; g[:-1] |= out[1:]; g[:, 1:] |= out[:, :-1]; g[:, :-1] |= out[:, 1:]; out = g
    return out

def cut_alpha(im):
    a = np.array(im.convert('RGBA')).astype(np.float32)
    al = a[:, :, 3]
    al = np.clip((al - 40) / (230 - 40) * 255, 0, 255)      # faint halo -> gone, the near-opaque body (250-254) -> fully opaque
    a[:, :, 3] = al
    return Image.fromarray(a.astype(np.uint8))

def cut_black(im):
    a = np.array(im.convert('RGBA')).astype(int); lum = a[:, :, :3].max(-1)
    bg = flood(lum <= 3)                                     # only (almost) exactly black, connected to the edge
    bg |= enclosed(lum <= 1, 150)                             # plus pure-black patches inside, like the middle of a halo
    edge = dilate(bg, 1) & ~bg & (lum <= 8)                  # the one-pixel fringe right next to it, if it is nearly black too
    al = np.full(lum.shape, 255.0); al[bg] = 0; al[edge] = 90
    a[:, :, 3] = al.astype(int)
    return Image.fromarray(a.astype(np.uint8))

def cut_white(im):
    a = np.array(im.convert('RGBA')).astype(int); rgb = a[:, :, :3]
    mn, mx = rgb.min(-1), rgb.max(-1)
    whitish = (mn >= 214) & (mx - mn <= 30)                  # near-white, not tinted
    wall = dilate(~whitish, 2)                               # anything else is part of the drawing; thicken a little so JPEG gaps don't leak
    outside = flood(~wall)
    outside |= halo_holes((mn >= 251) & (mx - mn <= 4))      # the pure-white middle of a halo ring (wide, flat, near the top).
                                                             # Other enclosed white (eyes, hat brims) belongs to the drawing.
    outside = dilate(outside, 3) & whitish | outside         # reach back over the thickened band, only over white pixels
    # soft edge: pixels just outside the cut fade by how white they are
    band = dilate(outside, 2) & ~outside
    whiteness = np.clip((mn - 170) / (245 - 170), 0, 1)
    al = np.full(mn.shape, 255.0); al[outside] = 0
    al[band] = 255 * (1 - whiteness[band] * 0.85)
    a[:, :, 3] = al.astype(int)
    return Image.fromarray(a.astype(np.uint8))

def square(im, pad=0.04):
    a = np.array(im); bb = Image.fromarray((a[:, :, 3] > 20).astype(np.uint8) * 255).getbbox() or (0, 0, im.width, im.height)
    im = im.crop(bb)
    s = int(max(im.size) * (1 + 2 * pad)); c = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    c.paste(im, ((s - im.width) // 2, s - im.height - int(s * pad)), im)   # stand on the bottom edge
    return c.resize((SIZE, SIZE), Image.LANCZOS)

def cut_checker(im):
    """A light background with a grey checkerboard or noise painted into it (fake transparency).
    Everything light and grey that is connected to the edge goes; the dark outline stops the fill.
    Then loose specks that are not part of the drawing are dropped."""
    a = np.array(im).astype(int); rgb = a[:, :, :3]; mn, mx = rgb.min(2), rgb.max(2)
    bg = flood((mn >= 150) & (mx - mn <= 22))
    bg = dilate(bg, 1) & (mn >= 140) & (mx - mn <= 30) | bg
    keep = ~bg
    lab, n = ndimage.label(keep)
    if n:
        sizes = ndimage.sum(keep, lab, range(1, n + 1)); big = sizes.max()
        ok = np.zeros(n + 1, bool); ok[1:] = sizes >= 0.02 * big; keep = ok[lab]
    a[:, :, 3] = np.where(keep, 255, 0)
    return Image.fromarray(a.astype(np.uint8), 'RGBA')

CUT = {'alpha': cut_alpha, 'black': cut_black, 'white': cut_white, 'checker': cut_checker}
JOBS = {  # name: (source file, crop box as fractions or None, method)
  'helgon_GS': ('c01cd6f0-image.png', None, 'alpha'), 'helgon_IT': ('8b69c258-image.jpg', None, 'white'),
  'helgon_K': ('f0dd0a8b-image.jpg', None, 'white'), 'helgon_M': ('cbb02766-image.jpg', None, 'white'),
  'helgon_H': ('0caed49f-image.jpg', None, 'white'), 'helgon_TD': ('adca3aac-image.jpg', None, 'white'),
  'helgon_Z': ('705986e9-image.jpg', None, 'white'), 'helgon_I': ('e56c552b-image.png', None, 'black'),
  'helgon_F': ('9618b825-image.png', None, 'black'), 'helgon_D': ('ee0c9a71-image.png', None, 'black'),
  'helgon_A': ('afab9ef0-image.png', None, 'alpha'), 'helgon_V': ('fae1e912-image.png', None, 'alpha'),
  'rival': ('c37d9e79-image.png', None, 'alpha'), 'prof': ('189809d3-image.png', None, 'alpha'),
  'kristna': ('ad009088-image.png', None, 'alpha'), 'elektro': ('6acedcbf-image.png', None, 'alpha'),
  'xp': ('1487ebf8-image.png', None, 'alpha'), 'tofsen': ('0a5fac14-image.png', None, 'alpha'),
  'candy': ('2bcfc44b-image.png', None, 'black'), 'lindholmen': ('6fb9c868-image.png', None, 'alpha'),
  'dare': ('ca6455ee-image.png', None, 'alpha'), 'lillanton': ('eafca8e4-image.png', None, 'black'),
  'balloon': ('e870952d-image.png', None, 'alpha'),
  'alliance': ('a59d4f71-image.png', (0, 0, .5, 1), 'alpha'), 'phadder': ('a59d4f71-image.png', (.5, 0, 1, 1), 'alpha'),
  'hopplix': ('328625b5-image.png', (0, 0, .5, .5), 'alpha'), 'smitlo': ('328625b5-image.png', (.5, 0, 1, .5), 'alpha'),
  'slappoth': ('328625b5-image.png', (0, .5, .5, 1), 'alpha'), 'hypeacock': ('328625b5-image.png', (.5, .5, 1, 1), 'alpha'),
  'loyalisk': ('79bae2e4-image.png', (0, 0, .34, 1), 'alpha'),
  'ghost': ('f93a318a-image.png', None, 'checker'), 'parcrew': ('9869b6fe-image.png', None, 'alpha'),
  'cubsec': ('12538eea-image.png', None, 'black'), 'cat': ('496eb621-image.png', None, 'black'),
  'barstopp': ('8df649af-image.png', None, 'alpha'), 'ta': ('3b4c06a6-image.png', None, 'checker'),
  'voi': ('2e6ace78-image.png', None, 'alpha'), 'delivery': ('718101c1-image.png', None, 'alpha'),
}
if __name__ == '__main__':
    only = set(os.sys.argv[1:])
    for name, (f, box, method) in JOBS.items():
        if only and name not in only: continue
        im = Image.open(os.path.join(SRC, f)).convert('RGBA')
        if box: W, Hh = im.size; im = im.crop((int(box[0]*W), int(box[1]*Hh), int(box[2]*W), int(box[3]*Hh)))
        square(CUT[method](im)).save(os.path.join(OUT, name + '.png'), optimize=True)
    print('saved', len(JOBS), 'drawings')
