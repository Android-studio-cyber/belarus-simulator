# DEVLOG — Журнал разработки «Симулятор Беларусь»

> ОБЯЗАТЕЛЬНЫЙ журнал: каждый шаг, баг, исправление, обновление. Правила ведения — в `AGENTS.md`, раздел 5.
> Новые записи добавляются сверху. Архивы: `DEVLOG-2027-01-01.md`, `DEVLOG-2027-01-02-a.md`, `DEVLOG-2027-01-02-b.md` (перенос при росте журнала, лимит пуша).

## 2027-01-02 — ПЛАН (сессия 6): добить текстуры и credits, задеплоить
- **Тип:** план
- **План / что собираюсь сделать:** сессия 5 прервалась сразу после записи плана — работа не выполнена. В репо по-прежнему нет assets/tex6.js (foliage), assets/tex7.js (granite), data/credits.json, tools/download_photos.py, tools/crop_textures.py — игра не загружается (index.html ссылается на tex6/tex7, main.js ждёт credits.json). РЕШЕНИЕ: точные источники фото для уже запушенных tex1..5 нигде не зафиксированы (локальные файлы прошлых сессий потеряны), а лицензии CC BY/BY-SA требуют атрибуции — поэтому пересобираю ВСЕ 7 текстур из заново скачанных фото Commons с полными метаданными (автор/лицензия через imageinfo extmetadata), tex1..5 заменяются. Выбор фото фиксируется в tools/photos.json для воспроизведения. Шаги: (1) этот ПЛАН + CHATLOG; (2) tools/download_photos.py — категории/commons geosearch (обход занятого поиска, архив -b), миниатюры 320px + метаданные; (3) визуальный выбор 7 фото, tools/crop_textures.py (PIL, 160×160 JPEG как в текущих tex) → tex1..7.js (каждый <9 КБ) + data/credits.json; (4) node --check + локальный HTTP-смоук всех ресурсов; (5) пуш небольшими коммитами в main; (6) проверка workflow Pages + живой страницы по HTTP (200 + актуальный контент); (7) ФАКТ в DEVLOG, CHATLOG, обновление AGENTS.md §2–3 (там описана старая структура: textures.js/osm.json, нет props.js и tex1..7).
- **Затронутые файлы:** assets/tex1..7.js, data/credits.json, tools/download_photos.py, tools/crop_textures.py, tools/photos.json, DEVLOG.md, CHATLOG.md, AGENTS.md.
- **Проверка (план):** node --check для JS, локальный HTTP-смоук, затем workflow + HTTP живой страницы.
