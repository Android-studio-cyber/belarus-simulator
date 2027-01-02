#!/usr/bin/env python3
"""Нарезка текстур из скачанных фото → assets/tex1..7.js + data/credits.json.

Выбор фото фиксируется в tools/photos.json: {texture_key: "File:..."}
или {texture_key: {"title": "File:...", "crop": [x0,y0,x1,y1]}} —
crop задаёт область кадра в долях 0..1 (для фасадов: стена без неба/дороги).
Метаданные авторов/лицензий берутся из tools/photos_meta.json
(его создаёт tools/download_photos.py). Итог — квадрат 160×160,
JPEG (качество подбирается так, чтобы каждый tex-файл был <9 КБ — лимит пуша).
Запуск: python3 tools/crop_textures.py
"""
import base64
import io
import json
import os

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SIZE = 160
MAX_JS = 9000  # байт на tex-файл (лимит пуша, AGENTS.md §4)
ORDER = ['grass', 'asphalt', 'paving', 'facade1', 'facade2', 'foliage', 'granite']


def load(name):
    with open(os.path.join(ROOT, 'tools', name), encoding='utf-8') as f:
        return json.load(f)


def crop_jpeg(path, box=None):
    im = Image.open(path).convert('RGB')
    if box:
        w, h = im.size
        im = im.crop((round(box[0] * w), round(box[1] * h),
                      round(box[2] * w), round(box[3] * h)))
    w, h = im.size
    s = SIZE / min(w, h)
    im = im.resize((max(SIZE, round(w * s)), max(SIZE, round(h * s))), Image.LANCZOS)
    w, h = im.size
    im = im.crop(((w - SIZE) // 2, (h - SIZE) // 2,
                  (w - SIZE) // 2 + SIZE, (h - SIZE) // 2 + SIZE))
    for size in (SIZE, 128):
        small = im if size == SIZE else im.resize((size, size), Image.LANCZOS)
        for q in (78, 72, 66, 60, 54, 48, 42, 36):
            buf = io.BytesIO()
            small.save(buf, 'JPEG', quality=q, optimize=True)
            b64 = base64.b64encode(buf.getvalue()).decode()
            js = f'window.TEXTURES=window.TEXTURES||{{}};window.TEXTURES.%s="data:image/jpeg;base64,{b64}";\n'
            if len(js) <= MAX_JS:
                return js, q
    raise RuntimeError('не удалось ужать текстуру: ' + path)


def main():
    sel, meta = load('photos.json'), load('photos_meta.json')
    photos = []
    for i, key in enumerate(ORDER, 1):
        entry = sel[key]
        title = entry['title'] if isinstance(entry, dict) else entry
        box = entry.get('crop') if isinstance(entry, dict) else None
        m = meta[title]
        js, q = crop_jpeg(os.path.join(ROOT, 'tools', 'photos_raw', m['file']), box)
        out = os.path.join(ROOT, 'assets', f'tex{i}.js')
        with open(out, 'w', encoding='utf-8') as f:
            f.write(js % key)
        print(f'tex{i}.js {key}: {os.path.getsize(out)} Б, q={q}, {title}')
        entry = {'texture': key, 'title': title[5:], 'url': m['url'],
                 'author': m['author'], 'license': m['license']}
        if entry not in photos:
            photos.append(entry)
    credits = {
        'osm': '© OpenStreetMap contributors (ODbL)',
        'engine': 'Three.js r128 (MIT)',
        'photos': photos,
    }
    out = os.path.join(ROOT, 'data', 'credits.json')
    with open(out, 'w', encoding='utf-8') as f:
        json.dump(credits, f, ensure_ascii=False, indent=1)
    print(f'credits.json: {os.path.getsize(out)} Б, {len(photos)} фото')


if __name__ == '__main__':
    main()
