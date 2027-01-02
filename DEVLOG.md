# DEVLOG — Журнал разработки «Симулятор Беларусь»

> ОБЯЗАТЕЛЬНЫЙ журнал: каждый шаг, баг, исправление, обновление. Правила ведения — в `AGENTS.md`, раздел 5.
> Новые записи добавляются сверху. Архивы: `DEVLOG-2027-01-01.md`, `DEVLOG-2027-01-02-a.md`, `DEVLOG-2027-01-02-b.md` (перенос при росте журнала, лимит пуша).

## 2027-01-02 — Commons: urllib 403 → скачивание через curl
- **Тип:** баг + исправление
- **Что случилось:** tools/download_photos.py на urllib получил `HTTP Error 403: Too Many Reqs` при list=categorymembers (воспроизведение: любой запрос к commons API через urllib). Тот же запрос через curl с явным User-Agent проходит (200 + JSON). Поиск generator=search по-прежнему занят (обход сессии 3, архив -b).
- **Решение:** все запросы API и скачивание миниатюр переведены на curl (subprocess, UA `belarus-sim-build/1.0 (+URL репо)`). Кандидаты без поискового индекса: categorymembers (grass/asphalt/paving/foliage/granite, по 12) + geosearch 53.9086|27.5749 r=600 (30 фото площади Победы для фасадов). Миниатюры 640px, автор/лицензия через iiprop=url|extmetadata|mime, фильтр PD/CC0/CC BY/CC BY-SA (NC/ND исключены — кроп является производной).
- **Затронутые файлы:** tools/download_photos.py.
- **Проверка:** curl-тест categorymembers — 200; скачивание запущено, миниатюры пишутся в tools/photos_raw/ (локально, в репо не пушится).

## 2027-01-02 — Документация: откуда и через что скачивать (запрос владельца)
- **Тип:** обновление
- **Что сделано:** владелец попросил записать в документацию, через что скачивать и откуда. Создан `tools/README.md`: источники (Overpass API; Commons API — категории текстур + geosearch вокруг площади Победы), способ (curl с явным UA — urllib получает 403; build_data.py — urllib POST), пайплайн download_photos.py → выбор в photos.json → crop_textures.py → tex1..7.js + credits.json, фильтр лицензий и обязательная атрибуция.
- **Затронутые файлы:** tools/README.md, CHATLOG.md; AGENTS.md §7 получит ссылку на README при итоговом обновлении §2–3.
- **Коммит:** 81937e3 (tools/README.md).
- **Проверка:** файл запушен (3.7 КБ), содержимое сверено с реальным пайплайном скриптов.

## 2027-01-02 — ПЛАН (сессия 6): добить текстуры и credits, задеплоить
- **Тип:** план
- **План / что собираюсь сделать:** сессия 5 прервалась сразу после записи плана — работа не выполнена. В репо по-прежнему нет assets/tex6.js (foliage), assets/tex7.js (granite), data/credits.json, tools/download_photos.py, tools/crop_textures.py — игра не загружается (index.html ссылается на tex6/tex7, main.js ждёт credits.json). РЕШЕНИЕ: точные источники фото для уже запушенных tex1..5 нигде не зафиксированы (локальные файлы прошлых сессий потеряны), а лицензии CC BY/BY-SA требуют атрибуции — поэтому пересобираю ВСЕ 7 текстур из заново скачанных фото Commons с полными метаданными (автор/лицензия через imageinfo extmetadata), tex1..5 заменяются. Выбор фото фиксируется в tools/photos.json для воспроизведения. Шаги: (1) этот ПЛАН + CHATLOG; (2) tools/download_photos.py — категории/commons geosearch (обход занятого поиска, архив -b), миниатюры 320px + метаданные; (3) визуальный выбор 7 фото, tools/crop_textures.py (PIL, 160×160 JPEG как в текущих tex) → tex1..7.js (каждый <9 КБ) + data/credits.json; (4) node --check + локальный HTTP-смоук всех ресурсов; (5) пуш небольшими коммитами в main; (6) проверка workflow Pages + живой страницы по HTTP (200 + актуальный контент); (7) ФАКТ в DEVLOG, CHATLOG, обновление AGENTS.md §2–3 (там описана старая структура: textures.js/osm.json, нет props.js и tex1..7).
- **Затронутые файлы:** assets/tex1..7.js, data/credits.json, tools/download_photos.py, tools/crop_textures.py, tools/photos.json, DEVLOG.md, CHATLOG.md, AGENTS.md.
- **Проверка (план):** node --check для JS, локальный HTTP-смоук, затем workflow + HTTP живой страницы.
- **Уточнение по ходу:** миниатюры качаются в 640px (не 320px) — лучше качество кропа 160×160; добавлен tools/README.md (запрос владельца).

## 2027-01-02 — ПЛАН (сессия 5): добить текстуры и credits, задеплоить
- **Тип:** план
- **План / что собираюсь сделать:** проверил репо: сессия 4 прервалась после пуша tex5. На месте: data/osm_p1..6.json, js/* (фиксы world.js/props.js запушены), tools/build_data.py, assets/tex1..5.js. Отсутствуют (игра не загружается): assets/tex6.js (foliage), assets/tex7.js (granite), data/credits.json, tools/download_photos.py, tools/crop_textures.py; AGENTS.md §2–3 описывает старую структуру (textures.js, osm.json, нет props.js). Шаги: (1) архив журнала → DEVLOG-2027-01-02-b.md, этот ПЛАН, CHATLOG; (2) фото листвы и гранита с Commons (categorymembers/geosearch — поиск может быть занят, обход в архиве -a), нарезка PIL → tex6/tex7 (каждый <9 КБ); (3) data/credits.json — авторы/лицензии всех 7 фото (метаданные через Commons API imageinfo); (4) tools/download_photos.py + tools/crop_textures.py для воспроизведения; (5) node --check + локальный HTTP-смоук всех ресурсов; (6) пуш небольшими коммитами в main; (7) проверка workflow Pages + живой страницы по HTTP (200 + актуальный контент); (8) ФАКТ в DEVLOG, CHATLOG, обновление AGENTS.md §2–3.
- **Затронутые файлы:** assets/tex6.js, assets/tex7.js, data/credits.json, tools/download_photos.py, tools/crop_textures.py, DEVLOG.md, DEVLOG-2027-01-02-b.md, CHATLOG.md, AGENTS.md.
- **Проверка (план):** node --check для JS, локальный HTTP-смоук, затем workflow + HTTP живой страницы.
- **Итог:** сессия прервана сразу после записи плана; работу продолжила сессия 6 (см. запись выше).
