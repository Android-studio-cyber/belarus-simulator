#!/usr/bin/env python3
"""Скачивание фото-кандидатов для текстур с Wikimedia Commons.

Поиск Commons (generator=search) часто отдаёт cirrussearch-too-busy-error,
поэтому обходимся без поискового индекса (обход сессии 3, архив DEVLOG -b):
  - list=categorymembers по тематическим категориям текстур;
  - list=geosearch вокруг площади Победы (фасады).
Запросы — через curl: urllib в этой среде получает 403 Too Many Reqs
(баг сессии 6, см. DEVLOG), curl с явным User-Agent работает.
Метаданные автора/лицензии — prop=imageinfo, iiprop=url|extmetadata.
Миниатюры 640px кладутся в tools/photos_raw/, метаданные — tools/photos_meta.json.
Запуск: python3 tools/download_photos.py
Фото и метаданные © авторы, лицензии Wikimedia Commons (PD/CC0/CC BY/CC BY-SA).
"""
import hashlib
import html
import json
import os
import re
import subprocess
import time
import urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, 'tools', 'photos_raw')
API = 'https://commons.wikimedia.org/w/api.php'
UA = 'belarus-sim-build/1.0 (https://github.com/Android-studio-cyber/belarus-simulator)'
LAT0, LON0 = 53.9086, 27.5749

CATEGORIES = {
    'grass': ['Category:Grass textures', 'Category:Lawns'],
    'asphalt': ['Category:Asphalt textures', 'Category:Asphalt concrete'],
    'paving': ['Category:Pavement textures', 'Category:Paving stones'],
    'foliage': ['Category:Green leaves', 'Category:Foliage'],
    'granite': ['Category:Granite textures', 'Category:Polished granite'],
}
OK_LICENSE = re.compile(r'^(Public domain|PD|CC0|CC BY|CC BY-SA|CC-BY)', re.I)


def curl(url, binary=False):
    for attempt in range(4):
        p = subprocess.run(['curl', '-sS', '-m', '60', '-A', UA, url],
                           capture_output=True)
        if p.returncode == 0 and p.stdout:
            return p.stdout if binary else json.loads(p.stdout)
        print('retry', attempt, p.stderr.decode()[:120])
        time.sleep(3 * (attempt + 1))
    raise RuntimeError('не скачалось: ' + url)


def api(params):
    params = dict(params, action='query', format='json')
    return curl(API + '?' + urllib.parse.urlencode(params))


def candidates():
    """Возвращает {texture_key: [File:..., ...]} без поискового индекса."""
    out = {}
    for key, cats in CATEGORIES.items():
        titles = []
        for cat in cats:
            d = api({'list': 'categorymembers', 'cmtitle': cat,
                     'cmtype': 'file', 'cmlimit': 12})
            titles += [m['title'] for m in d.get('query', {}).get('categorymembers', [])]
            time.sleep(0.5)
        out[key] = titles[:12]
    d = api({'list': 'geosearch', 'gscoord': f'{LAT0}|{LON0}', 'gsradius': 600,
             'gsnamespace': 6, 'gslimit': 30})
    out['facade'] = [m['title'] for m in d.get('query', {}).get('geosearch', [])]
    return out


def strip_html(s):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', s or ''))).strip()


def meta_and_download(cands):
    os.makedirs(RAW, exist_ok=True)
    meta = {}
    all_titles = sorted({t for ts in cands.values() for t in ts})
    for i in range(0, len(all_titles), 20):
        batch = all_titles[i:i + 20]
        d = api({'prop': 'imageinfo', 'titles': '|'.join(batch),
                 'iiprop': 'url|extmetadata|mime', 'iiurlwidth': 640})
        for p in d.get('query', {}).get('pages', {}).values():
            ii = (p.get('imageinfo') or [None])[0]
            if not ii or ii.get('mime') != 'image/jpeg':
                continue
            em = ii.get('extmetadata', {})
            lic = strip_html(em.get('LicenseShortName', {}).get('value', ''))
            if not OK_LICENSE.match(lic):
                continue
            title = p['title']
            # хвост-хэш обязателен: кириллические имена иначе схлопываются
            # в одинаковые '_jpg.jpg' и затирают друг друга (баг сессии 6)
            tag = hashlib.sha1(title.encode()).hexdigest()[:8]
            fname = re.sub(r'[^A-Za-z0-9]+', '_', title[5:])[:50] + '_' + tag + '.jpg'
            path = os.path.join(RAW, fname)
            if not os.path.exists(path):
                with open(path, 'wb') as f:
                    f.write(curl(ii['thumburl'], binary=True))
                time.sleep(0.4)
            meta[title] = {
                'file': fname,
                'url': ii.get('descriptionurl', ''),
                'author': strip_html(em.get('Artist', {}).get('value', '')) or 'не указан',
                'license': lic,
                'license_url': strip_html(em.get('LicenseUrl', {}).get('value', '')),
            }
        time.sleep(0.5)
    return meta


def main():
    cands = candidates()
    # выбор из photos.json скачивается всегда: состав категорий «плывёт»,
    # пересборка tex1..7 по зафиксированному выбору должна быть детерминированной
    sel_path = os.path.join(ROOT, 'tools', 'photos.json')
    if os.path.exists(sel_path):
        with open(sel_path, encoding='utf-8') as f:
            sel = json.load(f)
        cands['selected'] = [e['title'] if isinstance(e, dict) else e
                             for e in sel.values()]
    with open(os.path.join(ROOT, 'tools', 'photos_candidates.json'), 'w', encoding='utf-8') as f:
        json.dump(cands, f, ensure_ascii=False, indent=1)
    meta = meta_and_download(cands)
    with open(os.path.join(ROOT, 'tools', 'photos_meta.json'), 'w', encoding='utf-8') as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)
    for key, titles in cands.items():
        ok = [t for t in titles if t in meta]
        print(f'{key}: {len(ok)} пригодных')
        for t in ok:
            print('  ', meta[t]['file'], '|', meta[t]['license'], '|', meta[t]['author'][:60])


if __name__ == '__main__':
    main()
