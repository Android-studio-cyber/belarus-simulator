/* Симулятор Беларусь — загрузка данных и запуск. */
(function () {
  const BS = window.BS;
  const $ = id => document.getElementById(id);
  const PARTS = 6; /* data/osm_p1..6.json — см. tools/build_data.py */

  function fillAuthors(cr) {
    const box = $('creditsList');
    let html = '<p><b>Карта:</b> ' + cr.osm +
      ' — геометрия площади Победы (Overpass API).</p>' +
      '<p><b>Движок:</b> ' + cr.engine + '</p><p><b>Фото текстур:</b></p><ul>';
    for (const p of cr.photos) {
      html += '<li><a href="' + p.url + '" target="_blank" rel="noopener">' +
        p.title + '</a> — ' + p.author + ', ' + p.license + '</li>';
    }
    box.innerHTML = html + '</ul>';
  }

  async function boot() {
    try {
      if (!window.THREE) throw new Error('Three.js не загрузился с CDN');
      if (!window.TEXTURES) throw new Error('текстуры не загрузились');
      const data = { buildings: [], roads: [], zones: [], trees: [],
        memorials: [] };
      for (let i = 1; i <= PARTS; i++) {
        const r = await fetch('data/osm_p' + i + '.json');
        if (!r.ok) throw new Error('HTTP ' + r.status + ': osm_p' + i);
        const part = await r.json();
        for (const k in part) {
          data[k] = Array.isArray(data[k])
            ? data[k].concat(part[k]) : part[k];
        }
        $('loadbar').style.width = (i / PARTS * 90) + '%';
      }
      const cr = await (await fetch('data/credits.json')).json();
      fillAuthors(cr);
      $('loadbar').style.width = '100%';
      BS.initGraphics();
      BS.buildWorld(data);
      BS.buildProps(data);
      BS.initPlay(data);
      $('loading').classList.add('hidden');
      $('start').classList.remove('hidden');
    } catch (e) {
      $('loadmsg').textContent = 'Ошибка загрузки: ' + e.message;
    }
  }

  $('btnPlay').addEventListener('click', () => {
    $('start').classList.add('hidden');
    BS.start();
  });
  const openAuthors = () => $('authors').classList.remove('hidden');
  $('btnAuthors').addEventListener('click', openAuthors);
  $('btnAuthors2').addEventListener('click', () => {
    document.exitPointerLock && document.exitPointerLock();
    openAuthors();
  });
  $('btnCloseAuthors').addEventListener('click', () =>
    $('authors').classList.add('hidden'));
  $('btnReset').addEventListener('click', () => {
    if (BS.play) BS.play.reset();
  });
  $('btnWalk').addEventListener('click', () => {
    $('win').classList.add('hidden');
    BS.start();
  });
  $('btnAgain').addEventListener('click', () => {
    BS.play.reset();
    $('win').classList.add('hidden');
    BS.start();
  });
  boot();
})();
