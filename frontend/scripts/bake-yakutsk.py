#!/usr/bin/env python3
"""
Bake an OpenStreetMap Overpass JSON export of Yakutsk into a compact
TypeScript module for the built-in kids map (src/kidsmap/yakutskBaked.ts).

Usage:  python3 scripts/bake-yakutsk.py path/to/interpreter.json

Coordinates are projected exactly like src/kidsmap/geo.ts (local metres
around ORIGIN), simplified (Douglas-Peucker) and rounded to whole metres.
Data © OpenStreetMap contributors, ODbL.
"""
import json
import math
import sys
from collections import defaultdict

ORIGIN = (129.73, 62.031)
M_LAT = 110_540
M_LNG = 111_320 * math.cos(math.radians(ORIGIN[1]))
SOUTH, WEST, NORTH, EAST = 61.955, 129.6, 62.125, 129.9


def proj(lon, lat):
    return ((lon - ORIGIN[0]) * M_LNG, (ORIGIN[1] - lat) * M_LAT)


def dp(points, tol):
    """Douglas-Peucker simplification."""
    if len(points) < 3:
        return points
    keep = [False] * len(points)
    keep[0] = keep[-1] = True
    stack = [(0, len(points) - 1)]
    while stack:
        a, b = stack.pop()
        ax, ay = points[a]
        bx, by = points[b]
        dx, dy = bx - ax, by - ay
        norm = math.hypot(dx, dy)
        best, idx = -1.0, -1
        for i in range(a + 1, b):
            px, py = points[i]
            if norm < 1e-6:  # closed ring: measure from the shared endpoint
                d = math.hypot(px - ax, py - ay)
            else:
                d = abs(dy * px - dx * py + bx * ay - by * ax) / norm
            if d > best:
                best, idx = d, i
        if best > tol and idx > 0:
            keep[idx] = True
            stack.append((a, idx))
            stack.append((idx, b))
    return [p for p, k in zip(points, keep) if k]


def to_path(lines, tol, closed=False, min_len=0.0):
    out = []
    for pts in lines:
        if len(pts) < 2:
            continue
        s = dp(pts, tol)
        r = [(round(x), round(y)) for x, y in s]
        dedup = [r[0]]
        for p in r[1:]:
            if p != dedup[-1]:
                dedup.append(p)
        if len(dedup) < 2:
            continue
        if min_len:
            length = sum(math.dist(dedup[i], dedup[i + 1]) for i in range(len(dedup) - 1))
            if length < min_len:
                continue
        seg = 'M' + 'L'.join(f'{x} {y}' for x, y in dedup)
        if closed:
            seg += 'Z'
        out.append(seg)
    return ''.join(out)


def geom(el):
    return [proj(p['lon'], p['lat']) for p in el.get('geometry', []) if p]


def join_rings(segments):
    """Join open member ways of a multipolygon into closed rings."""
    rings = []
    segs = [list(s) for s in segments if len(s) >= 2]
    while segs:
        ring = segs.pop()
        changed = True
        while changed and ring[0] != ring[-1]:
            changed = False
            for i, s in enumerate(segs):
                if s[0] == ring[-1]:
                    ring += s[1:]
                elif s[-1] == ring[-1]:
                    ring += s[-2::-1]
                elif s[-1] == ring[0]:
                    ring = s[:-1] + ring
                elif s[0] == ring[0]:
                    ring = s[::-1][:-1] + ring
                else:
                    continue
                segs.pop(i)
                changed = True
                break
        rings.append(ring)
    return rings


def relation_rings(el):
    segs = []
    for m in el.get('members', []):
        if m.get('type') == 'way' and m.get('geometry'):
            segs.append([(round(p['lon'], 7), round(p['lat'], 7)) for p in m['geometry'] if p])
    return [[proj(lon, lat) for lon, lat in r] for r in join_rings(segs)]


ROAD_CLASS = {
    'motorway': 'major', 'trunk': 'major', 'primary': 'major',
    'motorway_link': 'major', 'trunk_link': 'major', 'primary_link': 'major',
    'secondary': 'secondary', 'secondary_link': 'secondary',
    'tertiary': 'tertiary', 'tertiary_link': 'tertiary',
    'residential': 'minor', 'unclassified': 'minor', 'living_street': 'minor',
    'road': 'minor', 'pedestrian': 'pedestrian',
    'service': 'service', 'track': 'track',
}
GREEN = {'park', 'garden', 'recreation_ground', 'playground'}
WOOD = {'wood', 'forest', 'scrub'}
MEADOW = {'grass', 'meadow'}
SAND = {'sand', 'beach'}


SHORT = [('проспект ', 'пр. '), ('улица ', 'ул. '), ('переулок ', 'пер. '),
         ('шоссе ', 'ш. '), ('площадь ', 'пл. '), ('тракт', 'тракт')]


def short_name(name):
    for full, short in SHORT:
        if name.lower().startswith(full):
            return short + name[len(full):]
        if name.lower().endswith(' ' + full.strip()):
            return short + name[: -len(full.strip()) - 1]
    return name


def load_elements(paths):
    """Read one or more Overpass JSON exports (or zips of them), de-duplicated."""
    import zipfile
    seen, out = set(), []
    def add(data):
        for el in data.get('elements', []):
            key = (el.get('type'), el.get('id'))
            if key in seen:
                continue
            seen.add(key)
            out.append(el)
    for path in paths:
        if zipfile.is_zipfile(path):
            with zipfile.ZipFile(path) as z:
                for name in z.namelist():
                    if name.endswith('/'):
                        continue
                    try:
                        add(json.loads(z.read(name).decode('utf-8')))
                    except (ValueError, UnicodeDecodeError):
                        print('skip', name)
        else:
            add(json.load(open(path, encoding='utf-8')))
    return {'elements': out}


def collect(data):
    """Classify Overpass elements into layers of projected point lists."""
    layers = defaultdict(list)
    road_names = defaultdict(list)

    for el in data.get('elements', []):
        t = el.get('tags', {}) or {}
        if el['type'] == 'relation':
            rings = relation_rings(el)
            if not rings:
                continue
            if t.get('natural') == 'water' or t.get('waterway') == 'riverbank':
                layers['water'] += rings
            elif t.get('natural') in WOOD or t.get('landuse') == 'forest':
                layers['wood'] += rings
            elif t.get('landuse') == 'residential':
                layers['residential'] += rings
            continue
        if el['type'] != 'way':
            continue
        g = geom(el)
        if len(g) < 2:
            continue
        if not t:
            # Member ways of water multipolygons (Lena banks, big lakes).
            layers['water_member'].append(g)
            continue
        if t.get('building'):
            if g[0] == g[-1] and len(g) >= 4:
                layers['building'].append(g)
            continue
        hw = t.get('highway')
        if hw in ROAD_CLASS:
            cls = ROAD_CLASS[hw]
            layers['road_' + cls].append(g)
            name = t.get('name')
            if name and cls in ('major', 'secondary', 'tertiary'):
                road_names[name].append(g)
            if t.get('bridge') == 'yes' and cls in ('major', 'secondary', 'tertiary'):
                layers['bridge'].append(g)
            continue
        if hw in ('footway', 'path', 'cycleway', 'steps'):
            layers['path'].append(g)
            continue
        ww = t.get('waterway')
        if ww == 'riverbank':
            layers['water'].append(g)
            continue
        if ww in ('river', 'canal'):
            layers['river_line'].append(g)
            continue
        if ww in ('stream', 'drain', 'ditch'):
            layers['stream'].append(g)
            continue
        nat, lu, le, ae = t.get('natural'), t.get('landuse'), t.get('leisure'), t.get('aeroway')
        if nat == 'water':
            layers['water'].append(g)
        elif nat in WOOD or lu == 'forest':
            layers['wood'].append(g)
        elif nat in SAND:
            layers['sand'].append(g)
        elif nat == 'wetland':
            layers['wetland'].append(g)
        elif le in GREEN or lu in ('recreation_ground',):
            layers['park'].append(g)
        elif le in ('stadium', 'pitch'):
            layers['pitch'].append(g)
        elif lu in MEADOW:
            layers['meadow'].append(g)
        elif lu == 'cemetery':
            layers['meadow'].append(g)
        elif lu == 'residential':
            layers['residential'].append(g)
        elif lu == 'industrial':
            layers['industrial'].append(g)
        elif ae == 'aerodrome':
            layers['aerodrome'].append(g)
        elif ae in ('runway', 'taxiway'):
            layers['runway' if ae == 'runway' else 'taxiway'].append(g)
        elif t.get('railway') in ('rail',):
            layers['rail'].append(g)
    return layers, road_names


POLYS = {'water', 'wood', 'sand', 'wetland', 'park', 'pitch', 'meadow',
         'residential', 'industrial', 'aerodrome'}
CELL = 800  # building tiles (m) so the app only draws what is on screen


def building_cells(lines):
    cells = defaultdict(list)
    for ring in lines:
        cx = sum(p[0] for p in ring) / len(ring)
        cy = sum(p[1] for p in ring) / len(ring)
        cells[(math.floor(cx / CELL), math.floor(cy / CELL))].append(ring)
    out = []
    for (i, j), rings in sorted(cells.items()):
        d = to_path(rings, 0.8, closed=True)
        if not d:
            continue
        xs = [p[0] for r in rings for p in r]
        ys = [p[1] for r in rings for p in r]
        out.append({'b': [round(min(xs)), round(min(ys)), round(max(xs)), round(max(ys))], 'd': d})
    return out


TOL = {'road_minor': 2.5, 'road_service': 3, 'path': 3, 'road_track': 4,
       'wood': 8, 'residential': 6, 'industrial': 6, 'meadow': 6, 'wetland': 8}
MIN_LEN = {'road_service': 40, 'path': 60, 'road_track': 80}


def layer_path(name, lines):
    return to_path(lines, TOL.get(name, 2), closed=name in POLYS,
                   min_len=MIN_LEN.get(name, 0))


def street_labels(road_names, limit=60):
    labels = []
    for nm, pieces in road_names.items():
        best = max(pieces, key=lambda p: sum(math.dist(p[i], p[i + 1]) for i in range(len(p) - 1)))
        total = sum(math.dist(best[i], best[i + 1]) for i in range(len(best) - 1))
        if total < 500:
            continue
        half, acc = total / 2, 0.0
        for i in range(len(best) - 1):
            seg = math.dist(best[i], best[i + 1])
            if acc + seg >= half:
                k = (half - acc) / (seg or 1)
                x = best[i][0] + (best[i + 1][0] - best[i][0]) * k
                y = best[i][1] + (best[i + 1][1] - best[i][1]) * k
                labels.append({'text': short_name(nm), 'x': round(x), 'y': round(y), 'len': round(total)})
                break
            acc += seg
    labels.sort(key=lambda l: -l['len'])
    return labels[:limit]


BUILT_CELL = 60


def built_up(layers):
    """Cream "town" area: cells near houses and residential streets, so
    everything else (no data) stays green on the kids map."""
    cells = set()
    def mark(x, y, r=1):
        i, j = math.floor(x / BUILT_CELL), math.floor(y / BUILT_CELL)
        for di in range(-r, r + 1):
            for dj in range(-r, r + 1):
                cells.add((i + di, j + dj))
    for ring in layers.get('building', []):
        cx = sum(p[0] for p in ring) / len(ring)
        cy = sum(p[1] for p in ring) / len(ring)
        mark(cx, cy, 1)
    for name in ('road_minor', 'road_pedestrian'):
        for line in layers.get(name, []):
            for a, b in zip(line, line[1:]):
                n = max(1, int(math.dist(a, b) / (BUILT_CELL / 2)))
                for k in range(n + 1):
                    mark(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, 1)
    # close small holes (inner yards) with one dilate+erode pass
    grown = set()
    for i, j in cells:
        for di in (-1, 0, 1):
            for dj in (-1, 0, 1):
                grown.add((i + di, j + dj))
    closed = {c for c in grown if all((c[0] + di, c[1] + dj) in grown for di in (-1, 0, 1) for dj in (-1, 0, 1))}
    cells = closed | cells
    rows = defaultdict(list)
    for i, j in cells:
        rows[j].append(i)
    parts = []
    for j, xs in rows.items():
        xs.sort()
        start = prev = xs[0]
        for x in xs[1:] + [None]:
            if x is not None and x == prev + 1:
                prev = x
                continue
            x0, x1 = start * BUILT_CELL, (prev + 1) * BUILT_CELL
            y0, y1 = j * BUILT_CELL, (j + 1) * BUILT_CELL
            parts.append(f'M{x0} {y0}H{x1}V{y1}H{x0}Z')
            if x is not None:
                start = prev = x
    return ''.join(parts)


def main(paths, dst):
    data = load_elements(paths)
    layers, road_names = collect(data)
    members = layers.pop('water_member', [])
    rings = join_rings([[(round(x, 2), round(y, 2)) for x, y in g] for g in members])
    closed = [r for r in rings if len(r) > 3 and math.dist(r[0], r[-1]) < 1]
    open_chains = [r for r in rings if not (len(r) > 3 and math.dist(r[0], r[-1]) < 1)]
    layers['water'] = layers.get('water', []) + closed
    print('water members:', len(members), 'closed rings:', len(closed), 'open chains:', len(open_chains))
    built = built_up(layers)
    buildings = layers.pop('building', [])
    out = {name: layer_path(name, lines) for name, lines in layers.items()}
    out['built'] = built
    if open_chains:
        out['water_edge'] = to_path(open_chains, 3)
    labels = street_labels(road_names)

    with open(dst, 'w', encoding='utf-8') as f:
        f.write('/* eslint-disable */\n')
        f.write('// Generated by scripts/bake-yakutsk.py — do not edit by hand.\n')
        f.write('// Map data © OpenStreetMap contributors, ODbL 1.0.\n')
        f.write("import type { BakedMap } from './bakedTypes'\n\n")
        f.write('export const BAKED: BakedMap | null = ')
        json.dump({'layers': out, 'labels': labels, 'buildings': building_cells(buildings)},
                  f, ensure_ascii=False, separators=(',', ':'))
        f.write('\n')
    print('layers:', json.dumps({k: len(v) for k, v in out.items()}, ensure_ascii=False))
    print('buildings:', len(buildings), 'labels:', len(labels))


if __name__ == '__main__':
    args = sys.argv[1:]
    out_path = 'src/kidsmap/yakutskBaked.ts'
    if '-o' in args:
        i = args.index('-o')
        out_path = args[i + 1]
        args = args[:i] + args[i + 2:]
    main(args, out_path)
