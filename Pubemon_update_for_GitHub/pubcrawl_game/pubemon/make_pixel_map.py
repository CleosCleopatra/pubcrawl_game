"""Turns the campus map into a pixel-art overworld (pubemon/pixel_map.png).
   python make_pixel_map.py map.jpg   (map.jpg = the map embedded in index.html)"""
import sys, numpy as np, random
from PIL import Image, ImageFilter
random.seed(4)
SRC = sys.argv[1] if len(sys.argv) > 1 else '/tmp/map.jpg'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'pixel_map.png'
S = 3                                     # output pixels per art pixel
im = Image.open(SRC).convert('RGB')
W0, H0 = im.size
w, h = W0 // S, H0 // S
small = np.array(im.filter(ImageFilter.MedianFilter(5)).resize((w, h), Image.BOX)).astype(int)
REF = {'grass': (160,216,203), 'road': (255,255,255), 'red': (234,108,94), 'red2': (200,84,72), 'grey': (218,218,218),
       'grey2': (176,176,176), 'water': (198,232,246), 'ink': (40,40,40), 'pale': (238,248,246)}
names = list(REF); ref = np.array([REF[n] for n in names])
d = ((small[:, :, None, :] - ref[None, None]) ** 2).sum(-1)
cls = np.array(names)[d.argmin(-1)]
cls[cls == 'red2'] = 'red'; cls[cls == 'grey2'] = 'grey'; cls[cls == 'pale'] = 'road'
# text and markers: take the most common neighbour class
ink = cls == 'ink'
for _ in range(6):
    ys, xs = np.where(ink)
    if not len(ys): break
    for y, x in zip(ys, xs):
        nb = [cls[yy, xx] for yy, xx in ((y-1,x),(y+1,x),(y,x-1),(y,x+1)) if 0 <= yy < h and 0 <= xx < w and cls[yy, xx] != 'ink']
        if nb: cls[y, x] = max(set(nb), key=nb.count)
    ink = cls == 'ink'
cls[ink] = 'grass'
# map decorations (compass, logo, area label, a stray marker) -> grass   (boxes in image pixels)
for x0, y0, x1, y1 in [(930, 820, 1080, 990), (955, 680, 1035, 800), (70, 890, 125, 1150), (740, 645, 800, 700)]:
    sub = cls[y0//S:y1//S, x0//S:x1//S]; sub[(sub == 'road') | (sub == 'grey')] = 'grass'
# shaded sides of red buildings come out grey: grey next to red becomes red
for _ in range(4):
    g = np.where(cls == 'grey')
    ch = []
    for y, x in zip(*g):
        nb = cls[max(0,y-2):y+3, max(0,x-2):x+3]
        if (nb == 'red').sum() >= 3: ch.append((y, x))
    for y, x in ch: cls[y, x] = 'red'
# small specks of "water" are anti-aliasing at edges, not water
from collections import deque
seen = np.zeros(cls.shape, bool)
for y0 in range(h):
    for x0 in range(w):
        if cls[y0, x0] != 'water' or seen[y0, x0]: continue
        comp = []; q = deque([(y0, x0)]); seen[y0, x0] = True
        while q:
            y, x = q.popleft(); comp.append((y, x))
            for yy, xx in ((y-1,x),(y+1,x),(y,x-1),(y,x+1)):
                if 0 <= yy < h and 0 <= xx < w and not seen[yy, xx] and cls[yy, xx] == 'water': seen[yy, xx] = True; q.append((yy, xx))
        ys_, xs_ = zip(*comp)
        if len(comp) < 60 or max(ys_) - min(ys_) < 8 or max(xs_) - min(xs_) < 8:
            for y, x in comp: cls[y, x] = 'grass'
# outside the printed map frame
land = (cls != 'road')
out_mask = np.zeros_like(land)
rows = np.where(land.any(1))[0]; top = rows.min()
for y in range(h):
    xs = np.where(land[y])[0]
    if y < top + 2 or not len(xs): out_mask[y] = True; continue
    out_mask[y, :xs.min()] = True; out_mask[y, xs.max()+1:] = True
cls[out_mask] = 'out'
# clean single-pixel noise
for _ in range(2):
    c2 = cls.copy()
    for y in range(1, h-1):
        for x in range(1, w-1):
            nb = [cls[y-1,x], cls[y+1,x], cls[y,x-1], cls[y,x+1]]
            if nb.count(cls[y, x]) == 0: c2[y, x] = max(set(nb), key=nb.count)
    cls = c2
# outside the map frame (white page margins at the edges) -> grass
P = {'grass': (120,200,96), 'grass2': (96,176,80), 'path': (236,220,168), 'path2': (214,196,140), 'edge': (64,120,56),
     'roof': (226,84,64), 'roof2': (186,58,48), 'roofl': (246,128,96), 'wall': (244,232,208), 'wall2': (200,184,160), 'win': (88,136,200),
     'groof': (112,136,176), 'groof2': (84,104,144), 'groofl': (148,170,206), 'water': (72,144,232), 'water2': (152,200,248),
     'tg': (48,152,72), 'tg2': (24,112,48), 'trunk': (120,80,40), 'leaf': (40,136,64), 'leaf2': (24,96,48), 'leafl': (96,184,96), 'line': (40,40,56)}
out = np.zeros((h, w, 3), np.uint8)
isb = lambda c: c in ('red', 'grey')
for y in range(h):
    for x in range(w):
        c = cls[y, x]
        if c == 'out':
            col = P['tg2'] if (x + y*3) % 5 == 0 or (x*3 + y) % 7 == 0 else P['edge']
        elif c == 'grass':
            col = P['grass2'] if (x*7 + y*13) % 23 == 0 or ((x+y) % 11 == 0 and y % 3 == 0) else P['grass']
        elif c == 'road':
            col = P['path2'] if (x*5 + y*3) % 17 == 0 else P['path']
            if any(0 <= yy < h and 0 <= xx < w and cls[yy, xx] in ('grass', 'out') for yy, xx in ((y-1,x),(y+1,x),(y,x-1),(y,x+1))): col = P['path2']
        elif c == 'water':
            col = P['water2'] if (y % 6 == 0 and (x + y//6*3) % 8 < 3) else P['water']
        else:
            g = 'g' if c == 'grey' else ''
            below = [cls[y+k, x] if y+k < h else 'grass' for k in range(1, 6)]
            depth = next((k for k, b in enumerate(below, 1) if not isb(b)), 9)   # distance to the building's bottom edge
            above = cls[y-1, x] if y > 0 else 'grass'
            left = cls[y, x-1] if x > 0 else 'grass'; right = cls[y, x+1] if x < w-1 else 'grass'
            if depth <= 4:     # front wall with windows
                col = P['wall2'] if depth == 1 else (P['win'] if depth in (2, 3) and x % 4 in (1, 2) and isb(left) and isb(right) else P['wall'])
            elif not isb(above) or not isb(left) or not isb(right):
                col = P[g + 'roof2'] if g else P['roof2']
            else:
                col = P[(g or '') + ('roofl' if y % 4 == 0 else 'roof')] if not g else P['groofl' if y % 4 == 0 else 'groof']
        out[y, x] = col
# dark outline where buildings meet ground
for y in range(h):
    for x in range(w):
        if isb(cls[y, x]) and any(not (0 <= yy < h and 0 <= xx < w) or not isb(cls[yy, xx]) for yy, xx in ((y-1,x),(y+1,x),(y,x-1),(y,x+1))):
            out[y, x] = P['line']
# trees on big grass areas, tall grass patches where the D:are lives
def blockgrass(x, y, r):
    return all(0 <= y+dy < h and 0 <= x+dx < w and cls[y+dy, x+dx] == 'grass' for dy in range(-r, r+1) for dx in range(-r, r+1))
TREE = ["..LLLL..", ".LlLLLL.", "LlLLLLDL", "LLLLLLDL", "LLLLLDDL", ".DLLDDD.", "...TT...", "..DTTD.."]
def put(spr, x0, y0, pal):
    for yy, row in enumerate(spr):
        for xx, ch in enumerate(row):
            if ch != '.' and 0 <= y0+yy < h and 0 <= x0+xx < w: out[y0+yy, x0+xx] = pal[ch]
tp = {'L': P['leaf'], 'l': P['leafl'], 'D': P['leaf2'], 'T': P['trunk']}
# map coordinates in the game are half the image size; art pixel = 3 image px
tooclose = lambda x, y, pts, r: any((x - px)**2 + (y - py)**2 < r*r for px, py in pts)
POS = [tuple(map(float, l.split())) for l in sys.stdin] if not sys.stdin.isatty() else []
pubs = [(px*2/S, py*2/S) for px, py in POS]
GRASS = [(112,362,24), (62,322,26), (395,420,60), (118,285,22)]
TG = "TtTt.TtT"
for gx, gy, gr in GRASS:
    cx, cy, rr = gx*2/S, gy*2/S, gr*2/S*0.8
    for y in range(int(cy-rr), int(cy+rr)):
        for x in range(int(cx-rr), int(cx+rr)):
            if 0 <= y < h and 0 <= x < w and cls[y, x] == 'grass' and (x-cx)**2 + (y-cy)**2 < rr*rr:
                out[y, x] = P['tg2'] if (y % 3 == 2) else (P['tg'] if (x + (y//3)) % 2 else P['tg2'] if y % 3 == 1 else P['tg'])
trees = []
for _ in range(9000):
    x, y = random.randrange(4, w-4), random.randrange(4, h-6)
    if blockgrass(x+4, y+4, 5) and not tooclose(x+4, y+4, trees, 9) and not tooclose(x+4, y+4, pubs, 14) and \
       not any((x+4 - gx*2/S)**2 + (y+4 - gy*2/S)**2 < (gr*2/S + 6)**2 for gx, gy, gr in GRASS):
        trees.append((x+4, y+4))
trees.sort(key=lambda t: t[1])
for x, y in trees: put(TREE, x-4, y-4, tp)
Image.fromarray(out).resize((w*S, h*S), Image.NEAREST).save(OUT)
print('trees', len(trees), 'size', w*S, h*S)
