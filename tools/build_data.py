#!/usr/bin/env python3
"""Сборка геоданных площади Победы (Минск) из Overpass → data/osm_p*.json.

Проекция (локальные метры, округление до целых):
  x = (lon - LON0) * 111320 * cos(lat0),  z = (LAT0 - lat) * 111320
Запуск: python3 tools/build_data.py [--all]
  по умолчанию пишет только p5 (зоны) и p6 (мемориалы) и сверяет проекцию
  со зданиями из уже запушенных p1/p2; --all перезаписывает все 6 частей.
Данные © OpenStreetMap contributors, ODbL.
"""
import json
import math
import os
import sys
import urllib.parse
import urllib.request

LAT0, LON0 = 53.9086, 27.5749
R = 420  # радиус выборки, м (клип зон ±420)
KX = 111320 * math.cos(math.radians(LAT0))
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OVERPASS = 'https://overpass-api.de/api/interpreter'

ZONE_KIND = {('landuse', 'grass'): 'grass', ('landuse', 'meadow'): 'grass',
             ('leisure', 'park'): 'park', ('leisure', 'garden'): 'garden',
             ('landuse', 'flowerbed'): 'flowerbed'}
ROAD_W = {'primary': 14, 'primary_link': 8, 'secondary': 10, 'tertiary': 8,
          'residential': 7, 'service': 4, 'living_street': 5,
          'pedestrian': 8, 'footway': 2.5, 'path': 2, 'steps': 2,
          'cycleway': 2.5, 'track': 3}
SKIP_MEMORIAL = {'plaque', 'blue_plaque', 'stolperstein', 'ghost_sign'}


def px(lon, lat):
    return ((lon - LON0) * KX, (LAT0 - lat) * 111320)


def fetch():
    cache = os.path.join(ROOT, 'tools', '.overpass_cache.json')
    if os.path.exists(cache):
        with open(cache, encoding='utf-8') as f:
            return json.load(f)
    q = f'''[out:json][timeout:90];(
way["building"](around:{R},{LAT0},{LON0});
way["highway"](around:{R},{LAT0},{LON0});
way["landuse"~"grass|meadow|flowerbed"](around:{R},{LAT0},{LON0});
way["leisure"~"park|garden"](around:{R},{LAT0},{LON0});
node["historic"~"memorial|monument"](around:{R},{LAT0},{LON0});
way["historic"~"memorial|monument"](around:{R},{LAT0},{LON0});
);out geom;'''
    body = urllib.parse.urlencode({'data': q}).encode()
    req = urllib.request.Request(OVERPASS, data=body,
                                 headers={'User-Agent': 'belarus-sim-build/1.0'})
    with urllib.request.urlopen(req, timeout=120) as r:
        els = json.load(r)['elements']
    with open(cache, 'w', encoding='utf-8') as f:
        json.dump(els, f, ensure_ascii=False)
    return els


def simplify(pts, eps=0.8):
    """Ramer–Douglas–Peucker, eps в метрах."""
    if len(pts) < 3:
        return pts
    ax, az = pts[0]
    bx, bz = pts[-1]
    dx, dz = bx - ax, bz - az
    L2 = dx * dx + dz * dz or 1e-9
    worst, idx = 0, 0
    for i in range(1, len(pts) - 1):
        t = max(0, min(1, ((pts[i][0] - ax) * dx + (pts[i][1] - az) * dz) / L2))
        d = math.hypot(pts[i][0] - ax - t * dx, pts[i][1] - az - t * dz)
        if d > worst:
            worst, idx = d, i
    if worst <= eps:
        return [pts[0], pts[-1]]
    return simplify(pts[:idx + 1], eps)[:-1] + simplify(pts[idx:], eps)


def clip_box(pts, lim=R):
    """Sutherland–Hodgman по квадрату ±lim."""
    for axis, sign, limv in ((0, 1, lim), (0, -1, lim), (1, 1, lim), (1, -1, lim)):
        out = []
        for i in range(len(pts)):
            a, b = pts[i - 1], pts[i]
            ain, bin_ = sign * a[axis] <= limv, sign * b[axis] <= limv
            if ain != bin_:
                t = (limv - sign * a[axis]) / (sign * (b[axis] - a[axis]))
                out.append((a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])))
            if bin_:
                out.append(b)
        pts = out
        if not pts:
            break
    return pts


def ring(el):
    pts = [px(g['lon'], g['lat']) for g in el.get('geometry', [])]
    if len(pts) > 2 and pts[0] == pts[-1]:
        pts = pts[:-1]
    return pts


def build(els):
    buildings, roads, zones, memorials = [], [], [], []
    seen_zone = set()
    for el in els:
        t = el.get('tags', {})
        if el['type'] == 'way' and 'building' in t:
            p = [[round(x), round(z)] for x, z in ring(el)]
            if len(p) >= 3:
                h = float(t.get('height', 0) or 0) or \
                    float(t.get('building:levels', 0) or 0) * 3 or 9
                buildings.append({'p': p, 'h': round(h, 1)})
        elif el['type'] == 'way' and 'highway' in t:
            k = t['highway']
            if k not in ROAD_W:
                continue
            p = [[round(x), round(z)] for x, z in simplify(ring(el), 0.5)]
            if len(p) >= 2:
                roads.append({'p': p, 'w': ROAD_W[k], 'k': k})
        elif el['type'] == 'way':
            kind = next((v for kk, v in ZONE_KIND.items()
                         if t.get(kk[0]) == kk[1]), None)
            if kind and 'highway' not in t and 'building' not in t:
                p = clip_box(ring(el))
                p = [[round(x), round(z)] for x, z in simplify(p, 0.8)]
                key = tuple(map(tuple, p))
                if len(p) >= 3 and key not in seen_zone:
                    seen_zone.add(key)
                    zones.append({'p': p, 'k': kind})
        if 'historic' in t and t.get('memorial') not in SKIP_MEMORIAL:
            name = t.get('name:ru') or t.get('name')
            if not name:
                continue
            if el['type'] == 'node':
                x, z = px(el['lon'], el['lat'])
            else:
                pts = ring(el)
                x = sum(p[0] for p in pts) / len(pts)
                z = sum(p[1] for p in pts) / len(pts)
            # один объект может быть размечен и узлом, и контуром
            if any(m['name'] == name and math.hypot(m['x'] - x, m['z'] - z) < 5
                   for m in memorials):
                continue
            memorials.append({'x': round(x, 1), 'z': round(z, 1),
                              'name': name})
    return buildings, roads, zones, memorials


def verify_projection(buildings):
    """Сверка округлённых вершин со зданиями из запушенных p1/p2."""
    known = set()
    for part in ('osm_p1.json', 'osm_p2.json'):
        with open(os.path.join(ROOT, 'data', part), encoding='utf-8') as f:
            for b in json.load(f).get('buildings', []):
                known.update(map(tuple, b['p']))
    hits = sum(1 for b in buildings for p in b['p'] if tuple(p) in known)
    total = sum(len(b['p']) for b in buildings)
    print(f'проекция: {hits}/{total} вершин совпадают с p1/p2')
    return hits


def dump(name, obj):
    path = os.path.join(ROOT, 'data', name)
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))
    print(name, os.path.getsize(path), 'Б')


def main():
    els = fetch()
    print('Overpass элементов:', len(els))
    buildings, roads, zones, memorials = build(els)
    print(f'зданий {len(buildings)}, дорог {len(roads)}, '
          f'зон {len(zones)}, мемориалов {len(memorials)}')
    if not verify_projection(buildings):
        sys.exit('ОШИБКА: проекция не совпала с p1/p2 — не перезаписываю')
    dump('osm_p5.json', {'zones': zones})
    dump('osm_p6.json', {'memorials': memorials})
    if '--all' in sys.argv:
        nb = len(buildings) * 4 // 5
        dump('osm_p1.json', {'center': [LAT0, LON0],
                             'buildings': buildings[:nb]})
        nr = len(roads) // 3
        dump('osm_p2.json', {'buildings': buildings[nb:],
                             'roads': roads[:nr]})
        dump('osm_p3.json', {'roads': roads[nr:2 * nr]})
        dump('osm_p4.json', {'roads': roads[2 * nr:]})


if __name__ == '__main__':
    main()
