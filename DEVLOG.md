# DEVLOG — Журнал разработки «Симулятор Беларусь»

> ОБЯЗАТЕЛЬНЫЙ журнал: каждый шаг, баг, исправление, обновление. Правила ведения — в `AGENTS.md`, раздел 5.
> Новые записи добавляются сверху. Архивы: `DEVLOG-2027-01-01.md`, `DEVLOG-2027-01-02-a.md`, `DEVLOG-2027-01-02-b.md` (перенос при росте журнала, лимит пуша).

## 2027-01-02 — ПЛАН (сессия 5): добить текстуры и credits, задеплоить
- **Тип:** план
- **План / что собираюсь сделать:** проверил репо: сессия 4 прервалась после пуша tex5. На месте: data/osm_p1..6.json, js/* (фиксы world.js/props.js запушены), tools/build_data.py, assets/tex1..5.js. Отсутствуют (игра не загружается): assets/tex6.js (foliage), assets/tex7.js (granite), data/credits.json, tools/download_photos.py, tools/crop_textures.py; AGENTS.md §2–3 описывает старую структуру (textures.js, osm.json, нет props.js). Шаги: (1) архив журнала → DEVLOG-2027-01-02-b.md, этот ПЛАН, CHATLOG; (2) фото листвы и гранита с Commons (categorymembers/geosearch — поиск может быть занят, обход в архиве -a), нарезка PIL → tex6/tex7 (каждый <9 КБ); (3) data/credits.json — авторы/лицензии всех 7 фото (метаданные через Commons API imageinfo); (4) tools/download_photos.py + tools/crop_textures.py для воспроизведения; (5) node --check + локальный HTTP-смоук всех ресурсов; (6) пуш небольшими коммитами в main; (7) проверка workflow Pages + живой страницы по HTTP (200 + актуальный контент); (8) ФАКТ в DEVLOG, CHATLOG, обновление AGENTS.md §2–3.
- **Затронутые файлы:** assets/tex6.js, assets/tex7.js, data/credits.json, tools/download_photos.py, tools/crop_textures.py, DEVLOG.md, DEVLOG-2027-01-02-b.md, CHATLOG.md, AGENTS.md.
- **Проверка (план):** node --check для JS, локальный HTTP-смоук, затем workflow + HTTP живой страницы.
