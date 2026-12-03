#!/usr/bin/env python3
"""
Draws the "casual Yakutsk" kids map procedurally (no external data needed)
into src/kidsmap/yakutskBaked.ts, in the same format scripts/bake-yakutsk.py
produces from OpenStreetMap. If real OSM data becomes available, run
bake-yakutsk.py instead and it simply replaces this output.

Usage: python3 scripts/draw-yakutsk.py [--osm overpass.json] [out.ts]

With --osm, real OpenStreetMap streets/water/parks replace the drawing inside
the area the export covers; the drawing is kept only around it.
"""
import importlib.util
import os
import json
import math
import sys

args = sys.argv[1:]
osm_file = None
if '--osm' in args:
    i = args.index('--osm')
    osm_file = args[i + 1]
    args = args[:i] + args[i + 2:]
dst = args[0] if args else 'src/kidsmap/yakutskBaked.ts'

ORIGIN = (129.73, 62.031)
M_LAT = 110_540
M_LNG = 111_320 * math.cos(math.radians(ORIGIN[1]))


def P(lon, lat):
    return ((lon - ORIGIN[0]) * M_LNG, (ORIGIN[1] - lat) * M_LAT)


def PL(pts):
    return [P(*p) for p in pts]


def fmt(v):
    return str(round(v))


def catmull(points, closed=False):
    """Smooth path through points as cubic Béziers."""
    n = len(points)
    if n < 2:
        return ''
    def get(i):
        return points[i % n] if closed else points[max(0, min(n - 1, i))]
    d = f'M{fmt(points[0][0])} {fmt(points[0][1])}'
    segs = n if closed else n - 1
    for i in range(segs):
        p0, p1, p2, p3 = get(i - 1), get(i), get(i + 1), get(i + 2)
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d += f'C{fmt(c1[0])} {fmt(c1[1])} {fmt(c2[0])} {fmt(c2[1])} {fmt(p2[0])} {fmt(p2[1])}'
    return d + ('Z' if closed else '')


def polyline(points):
    out = []
    for p in points:
        q = (round(p[0]), round(p[1]))
        if not out or out[-1] != q:
            out.append(q)
    if len(out) < 2:
        return ''
    return 'M' + 'L'.join(f'{x} {y}' for x, y in out)


def blob(lon, lat, rx, ry, rot=0, wobble=0.1, count=14, seed=1):
    cx, cy = P(lon, lat)
    a = math.radians(rot)
    pts = []
    for i in range(count):
        t = i / count * 2 * math.pi
        k = 1 + wobble * math.sin(i * 2.7 + seed) + wobble * 0.5 * math.cos(i * 1.3 + seed * 2)
        x, y = math.cos(t) * rx * k, math.sin(t) * ry * k
        pts.append((cx + x * math.cos(a) - y * math.sin(a), cy + x * math.sin(a) + y * math.cos(a)))
    return pts


def inside(poly, x, y):
    c = False
    j = len(poly) - 1
    for i in range(len(poly)):
        xi, yi = poly[i]
        xj, yj = poly[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / ((yj - yi) or 1e-9) + xi:
            c = not c
        j = i
    return c


def hash01(*args):
    h = 2166136261
    for a in args:
        for ch in str(a):
            h = (h ^ ord(ch)) * 16777619 & 0xFFFFFFFF
    return h / 0xFFFFFFFF


# ---------------------------------------------------------------- water
LENA_BANK = [
    (129.705, 61.958), (129.728, 61.968), (129.746, 61.98), (129.756, 61.994),
    (129.763, 62.007), (129.770, 62.018), (129.778, 62.028), (129.787, 62.038),
    (129.795, 62.048), (129.801, 62.058), (129.806, 62.070), (129.810, 62.084),
    (129.815, 62.098), (129.824, 62.113), (129.834, 62.128),
]
lena_ring = PL(LENA_BANK + [(129.95, 62.14), (129.95, 61.94), (129.69, 61.94)])
islands = [
    PL([(129.805, 61.982), (129.818, 62.0), (129.828, 62.022), (129.835, 62.046),
        (129.840, 62.07), (129.848, 62.094), (129.856, 62.104), (129.861, 62.096),
        (129.856, 62.07), (129.849, 62.042), (129.840, 62.016), (129.826, 61.992)]),
    PL([(129.868, 61.97), (129.878, 61.99), (129.886, 62.015), (129.892, 62.04),
        (129.899, 62.04), (129.895, 62.008), (129.884, 61.98)]),
    PL([(129.812, 62.104), (129.82, 62.112), (129.828, 62.11), (129.82, 62.1)]),
]
lakes = [
    blob(129.7045, 62.0438, 720, 330, -18, 0.08, 16, 1),   # Сайсары
    blob(129.7215, 62.0337, 170, 100, 20, 0.08, 12, 2),    # Теплое
    blob(129.6835, 62.0185, 280, 150, 35, 0.1, 12, 3),     # Белое
    blob(129.748, 62.0645, 210, 110, 10, 0.1, 12, 4),
    blob(129.712, 61.9975, 240, 120, -30, 0.1, 12, 5),
    blob(129.690, 62.0055, 160, 90, 10, 0.1, 10, 6),
    blob(129.766, 62.0085, 150, 80, 40, 0.1, 10, 7),
    blob(129.668, 62.047, 200, 110, -20, 0.1, 10, 8),
]

# ---------------------------------------------------------------- land
CITY = PL([
    (129.650, 62.032), (129.655, 62.017), (129.668, 62.003), (129.688, 61.990),
    (129.708, 61.981), (129.728, 61.976), (129.748, 61.980), (129.763, 61.994),
    (129.772, 62.010), (129.778, 62.026), (129.783, 62.040), (129.789, 62.056),
    (129.794, 62.072), (129.798, 62.088), (129.795, 62.104), (129.775, 62.108),
    (129.757, 62.100), (129.744, 62.086), (129.725, 62.076), (129.703, 62.068),
    (129.683, 62.062), (129.664, 62.053), (129.653, 62.043),
])
# keep streets off the riverbank/lakes a little
def in_city(x, y):
    if not inside(CITY, x, y):
        return False
    for lake in lakes:
        if inside(lake, x, y):
            return False
    return not inside(lena_ring, x, y)

parks = [
    blob(129.709, 62.0395, 1050, 560, -18, 0.12, 16, 11),
    blob(129.7265, 62.0215, 380, 230, 25, 0.12, 12, 12),
    blob(129.757, 62.0335, 260, 170, 30, 0.1, 12, 13),
    blob(129.733, 62.077, 520, 300, 15, 0.12, 12, 14),
    blob(129.745, 62.0415, 170, 110, 25, 0.1, 10, 15),
    blob(129.692, 62.026, 220, 140, 10, 0.1, 10, 16),
    blob(129.716, 62.0085, 200, 120, -10, 0.1, 10, 17),
]
pitches = [blob(129.7135, 62.0365, 140, 90, 25, 0.02, 12, 21)]
woods = [
    blob(129.630, 62.000, 2300, 1600, 20, 0.15, 16, 31),
    blob(129.640, 62.095, 2500, 1500, -10, 0.15, 16, 32),
    blob(129.700, 62.120, 1900, 800, 0, 0.15, 14, 33),
    blob(129.690, 61.962, 1600, 700, 10, 0.15, 14, 34),
    blob(129.760, 62.118, 900, 500, 30, 0.15, 12, 35),
]
aerodrome = [blob(129.772, 62.0915, 1300, 500, -35, 0.05, 14, 41)]
runway = [PL([(129.756, 62.0815), (129.788, 62.1015)])]

# ---------------------------------------------------------------- districts
LENINA_DIR = math.degrees(math.atan2(*reversed([a - b for a, b in zip(P(129.768, 62.036), P(129.733, 62.0285))])))
DISTRICTS = [
    # name, centre, grid angle (deg), spacing (m), warp amplitude (m)
    ('center', (129.737, 62.028), LENINA_DIR, 165, 14),
    ('saisary', (129.703, 62.041), LENINA_DIR + 12, 150, 22),
    ('west', (129.677, 62.024), LENINA_DIR - 14, 140, 24),
    ('stroitelny', (129.737, 62.053), LENINA_DIR + 35, 160, 20),
    ('north', (129.765, 62.078), LENINA_DIR + 30, 185, 26),
    ('zalog', (129.715, 61.997), LENINA_DIR - 25, 155, 22),
    ('river', (129.763, 62.021), LENINA_DIR + 5, 150, 16),
    ('northwest', (129.700, 62.060), LENINA_DIR + 20, 170, 26),
]
DC = [(name, P(*c), ang, sp, amp) for name, c, ang, sp, amp in DISTRICTS]


def nearest_district(x, y):
    best, name = 1e18, None
    for n, (cx, cy), *_ in DC:
        d = (x - cx) ** 2 + (y - cy) ** 2
        if d < best:
            best, name = d, n
    return name


minor, tertiary = [], []
STEP = 45
for name, (cx, cy), ang, sp, amp in DC:
    for fam in (0, 1):
        a = math.radians(ang + fam * 90)
        ux, uy = math.cos(a), math.sin(a)
        vx, vy = -uy, ux
        for k in range(-30, 31):
            off = k * sp
            run = []
            pieces = []
            for j in range(-90, 91):
                t = j * STEP
                w = amp * math.sin(t / 520 + k * 0.9 + fam) + amp * 0.5 * math.sin(t / 230 + k * 1.7)
                x = cx + ux * t + vx * (off + w)
                y = cy + uy * t + vy * (off + w)
                ok = in_city(x, y) and nearest_district(x, y) == name
                # occasionally merge two blocks (organic look)
                block = math.floor(t / sp)
                if ok and hash01(name, fam, k, block) < 0.09:
                    ok = False
                if ok:
                    run.append((x, y))
                elif run:
                    pieces.append(run)
                    run = []
            if run:
                pieces.append(run)
            for piece in pieces:
                if len(piece) < 3:
                    continue
                (tertiary if k % 4 == 0 else minor).append(piece)

# ---------------------------------------------------------------- arterials
def road(pts):
    return catmull(PL(pts))

major = [
    # пр. Ленина
    [(129.676, 62.0155), (129.690, 62.0185), (129.712, 62.0235), (129.733, 62.0285), (129.748, 62.0318), (129.768, 62.036), (129.779, 62.0385)],
    # Вилюйский тракт
    [(129.698, 62.044), (129.672, 62.0505), (129.645, 62.0605), (129.600, 62.071)],
    # Покровский тракт
    [(129.705, 62.0105), (129.692, 61.997), (129.668, 61.978), (129.630, 61.957)],
    # Автодорожная → аэропорт
    [(129.748, 62.0318), (129.754, 62.046), (129.760, 62.062), (129.766, 62.078), (129.771, 62.088)],
    # Сергеляхское шоссе
    [(129.675, 62.058), (129.688, 62.078), (129.699, 62.100), (129.710, 62.125)],
]
secondary = [
    # Кирова
    [(129.698, 62.0085), (129.716, 62.0135), (129.735, 62.0185), (129.752, 62.0235), (129.768, 62.028)],
    # Лермонтова
    [(129.672, 62.059), (129.690, 62.049), (129.716, 62.034), (129.737, 62.020), (129.750, 62.004)],
    # Ойунского / Орджоникидзе
    [(129.718, 62.047), (129.726, 62.035), (129.733, 62.0285), (129.742, 62.016), (129.752, 61.997)],
    # Петровского
    [(129.705, 62.0105), (129.712, 62.024), (129.716, 62.034), (129.722, 62.049), (129.73, 62.064)],
    # Кальвица
    [(129.690, 62.0185), (129.684, 62.030), (129.675, 62.040), (129.672, 62.059)],
    # набережная
    [(129.742, 61.982), (129.760, 61.996), (129.770, 62.012), (129.776, 62.028), (129.783, 62.046), (129.789, 62.062)],
]
tertiary_roads = [
    [(129.719, 62.000), (129.726, 62.0105), (129.735, 62.0185)],
    [(129.660, 62.030), (129.676, 62.0155), (129.690, 62.003), (129.705, 61.993)],
    [(129.740, 62.047), (129.755, 62.046), (129.772, 62.044)],
    [(129.700, 62.065), (129.722, 62.068), (129.745, 62.072)],
]

def catmull_points(points, steps=10):
    n = len(points)
    get = lambda i: points[max(0, min(n - 1, i))]
    out = []
    for i in range(n - 1):
        p0, p1, p2, p3 = get(i - 1), get(i), get(i + 1), get(i + 2)
        for k in range(steps):
            t = k / steps
            t2, t3 = t * t, t * t * t
            out.append(tuple(
                0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2
                       + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3) for j in (0, 1)))
    out.append(points[-1])
    return out


labels = []
if osm_file:
    spec = importlib.util.spec_from_file_location(
        'bake_yakutsk', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'bake-yakutsk.py'))
    bake = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(bake)
    osm_layers, osm_names = bake.collect(json.load(open(osm_file, encoding='utf-8')))
    # Area fully covered by the export (query bbox): drawing is removed here.
    x0, y0 = P(129.67, 62.06)
    x1, y1 = P(129.79, 62.005)
    in_cover = lambda pt: x0 <= pt[0] <= x1 and y0 <= pt[1] <= y1

    def cut(lines):
        out = []
        for line in lines:
            run = []
            for pt in line:
                if in_cover(pt):
                    if len(run) >= 2:
                        out.append(run)
                    run = []
                else:
                    run.append(pt)
            if len(run) >= 2:
                out.append(run)
        return out

    center = lambda ring: (sum(p[0] for p in ring) / len(ring), sum(p[1] for p in ring) / len(ring))
    hand_parks = [r for r in parks if not in_cover(center(r))]
    curve = lambda pts: catmull_points(PL(pts))
    layers = {
        'water': ''.join(catmull(r, True) for r in [lena_ring] + islands),
        'sand': ''.join(catmull(r, True) for r in islands),
        'wood': ''.join(catmull(r, True) for r in woods),
        'park': ''.join(catmull(r, True) for r in hand_parks),
        # Outside the export only the main roads are drawn (no invented streets).
        'road_major': ''.join(polyline(p) for p in cut([curve(r) for r in major])),
    }
    for name, lines in osm_layers.items():
        layers[name] = layers.get(name, '') + bake.layer_path(name, lines)
    labels = bake.street_labels(osm_names)
else:
    layers = {
        'water': ''.join(catmull(r, True) for r in [lena_ring] + islands + lakes),
        'sand': ''.join(catmull(r, True) for r in islands),
        'wood': ''.join(catmull(r, True) for r in woods),
        'residential': catmull(CITY, True),
        'aerodrome': ''.join(catmull(r, True) for r in aerodrome),
        'park': ''.join(catmull(r, True) for r in parks),
        'pitch': ''.join(catmull(r, True) for r in pitches),
        'runway': ''.join(polyline(r) for r in runway),
        'road_minor': ''.join(polyline(p) for p in minor),
        'road_tertiary': ''.join(polyline(p) for p in tertiary) + ''.join(road(r) for r in tertiary_roads),
        'road_secondary': ''.join(road(r) for r in secondary),
        'road_major': ''.join(road(r) for r in major),
    }
    lx, ly = P(129.7225, 62.0262)
    labels = [{'text': 'пр. Ленина', 'x': round(lx), 'y': round(ly), 'len': 6000}]

with open(dst, 'w', encoding='utf-8') as f:
    f.write('/* eslint-disable */\n')
    f.write('// Generated by scripts/draw-yakutsk.py — do not edit by hand.\n')
    if osm_file:
        f.write('// Centre: map data © OpenStreetMap contributors, ODbL 1.0.\n')
    f.write('// Hand-drawn "casual Yakutsk"; run scripts/bake-yakutsk.py on an\n')
    f.write('// OpenStreetMap export to replace it with exact streets.\n')
    f.write("import type { BakedMap } from './bakedTypes'\n\n")
    f.write('export const BAKED: BakedMap | null = ')
    json.dump({'layers': layers, 'labels': labels}, f, ensure_ascii=False, separators=(',', ':'))
    f.write('\n')
print({k: len(v) for k, v in layers.items()}, 'minor pieces', len(minor))
