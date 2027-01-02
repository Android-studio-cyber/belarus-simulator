# tools/ — откуда и через что скачиваются данные и текстуры

> Памятка для любой нейросети/разработчика. Дополняет AGENTS.md §7.
> Правило владельца (2027-01-02): в документации должно быть записано,
> ЧЕРЕЗ ЧТО скачивать и ОТКУДА.

## 1. Геоданные (data/osm_p1..6.json)

- **Откуда:** Overpass API, `https://overpass-api.de/api/interpreter`
  (запрос вокруг площади Победы: 53.9086, 27.5749, радиус 420 м:
  здания, дороги, зоны grass/park/garden/flowerbed, мемориалы).
- **Через что:** `python3 tools/build_data.py` (urllib + POST, User-Agent
  `belarus-sim-build/1.0`). Ответ кэшируется в `tools/.overpass_cache.json`.
- Лицензия данных: © OpenStreetMap contributors, ODbL.

## 2. Фото текстур (assets/tex1..7.js)

- **Откуда:** Wikimedia Commons API,
  `https://commons.wikimedia.org/w/api.php`. Поисковый индекс
  (`generator=search`) часто занят (`cirrussearch-too-busy-error`),
  поэтому кандидаты берутся БЕЗ поиска:
  - `list=categorymembers` (cmtype=file) по категориям:
    grass — `Grass textures`, `Lawns`;
    asphalt — `Asphalt textures`, `Asphalt concrete`;
    paving — `Pavement textures`, `Paving stones`;
    foliage — `Green leaves`, `Foliage`;
    granite — `Granite textures`, `Polished granite`;
  - `list=geosearch` (gscoord=53.9086|27.5749, gsradius=600,
    gsnamespace=6) — реальные фото площади Победы для фасадов;
  - плюс ВСЕГДА 7 фото, зафиксированных в `tools/photos.json`
    (состав категорий «плывёт», пересборка должна быть детерминированной).
- **Через что:** `python3 tools/download_photos.py`. ВАЖНО: запросы
  выполняются через **curl с явным User-Agent** — urllib в нашей среде
  получает `403 Too Many Reqs` (проверено 2027-01-02, сессия 6).
  UA: `belarus-sim-build/1.0 (https://github.com/Android-studio-cyber/belarus-simulator)`.
  Миниатюры 640px (`iiurlwidth=640`) → `tools/photos_raw/`,
  автор/лицензия (`iiprop=url|extmetadata|mime`) → `tools/photos_meta.json`,
  список кандидатов → `tools/photos_candidates.json`.
  Имена файлов — с хвостом-хэшем заголовка: кириллические имена иначе
  схлопываются в одинаковые и затирают друг друга (баг сессии 6).
- **Лицензии:** допускаются только Public domain / CC0 / CC BY / CC BY-SA
  (фильтр `OK_LICENSE` в скрипте; NC/ND нельзя — кроп это производная).
  Атрибуция обязательна → `data/credits.json` и оверлей «Авторы» в игре.

## 3. Нарезка и упаковка

1. Выбрать 7 фото (grass, asphalt, paving, facade1, facade2, foliage,
   granite) и зафиксировать выбор в `tools/photos.json`
   (`{texture_key: "File:..."}`) — это делает сборку воспроизводимой.
2. `python3 tools/crop_textures.py` (PIL): центральный кроп 160×160,
   JPEG с подбором качества → `assets/tex1..7.js`
   (`window.TEXTURES.<key>="data:image/jpeg;base64,..."`, каждый <9 КБ —
   лимит пуша, AGENTS.md §4) + `data/credits.json`.
3. Проверки: `node --check` для js, локальный HTTP-смоук, пуш небольшими
   коммитами, затем workflow Pages + HTTP живой страницы.

`tools/photos_raw/`, `photos_candidates.json`, `photos_meta.json`,
`.overpass_cache.json` в репозиторий НЕ пушатся (бинарники/объём);
в репо живут только скрипты, `photos.json` (выбор) и этот README.
