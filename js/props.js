/* Симулятор Беларусь — деревья, обелиск, вечный огонь, стелы городов. */
(function () {
  const BS = window.BS;

  function label(text) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    const x = c.getContext('2d');
    /* Длинные имена («Брестская крепость») не влезают в 256px — уменьшаем. */
    let size = 26;
    x.font = '600 ' + size + 'px system-ui, sans-serif';
    while (size > 11 && x.measureText(text).width > 246) {
      size--;
      x.font = '600 ' + size + 'px system-ui, sans-serif';
    }
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = 5; x.strokeStyle = 'rgba(20,25,20,0.85)';
    x.strokeText(text, 128, 32);
    x.fillStyle = '#f2f2ea';
    x.fillText(text, 128, 32);
    const t = new THREE.CanvasTexture(c);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t }));
    s.scale.set(7, 1.75, 1);
    return s;
  }

  BS.buildProps = function (data) {
    const scene = BS.gfx.scene, W = BS.world;
    const rnd = BS.rng(20270102);
    const trunks = [], crowns = [];
    const blocked = (x, z) => W.colliders.some(p => BS.pointInPoly(x, z, p));
    /* В OSM здесь нет узлов деревьев — декоративная посадка вдоль тротуаров. */
    for (const r of data.roads) {
      if (r.k !== 'footway' && r.k !== 'pedestrian' && r.k !== 'path') continue;
      for (let i = 1; i < r.p.length && trunks.length < 130; i++) {
        const ax = r.p[i - 1][0], az = r.p[i - 1][1];
        const bx = r.p[i][0], bz = r.p[i][1];
        const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
        if (L < 12) continue;
        const nx = -dz / L, nz = dx / L;
        for (let d = 6; d < L - 4 && trunks.length < 130; d += 13 + rnd() * 9) {
          const side = rnd() < 0.5 ? 1 : -1;
          const off = r.w / 2 + 2.2 + rnd() * 1.5;
          const x = ax + dx * d / L + nx * off * side;
          const z = az + dz * d / L + nz * off * side;
          if (Math.abs(x) > 330 || Math.abs(z) > 330) continue;
          if (Math.hypot(x - 13, z + 8) < 24) continue;
          if (blocked(x, z)) continue;
          const h = 2.6 + rnd() * 1.2;
          trunks.push(BS.place(
            new THREE.CylinderGeometry(0.2, 0.32, h, 6), x, h / 2, z));
          const cr = new THREE.IcosahedronGeometry(1.9 + rnd() * 0.9, 1);
          cr.scale(1, 1.25, 1);
          crowns.push(BS.place(cr, x, h + 1.6, z, rnd() * 3));
        }
      }
    }
    if (trunks.length) {
      scene.add(new THREE.Mesh(BS.merge(trunks),
        new THREE.MeshLambertMaterial({ color: 0x6b4a2f })));
      scene.add(new THREE.Mesh(BS.merge(crowns), BS.mat('foliage', 0.5)));
    }

    const granite = BS.mat('granite', 0.5);
    const bronze = new THREE.MeshLambertMaterial({ color: 0x8c6a3f });
    W.spots = [];
    for (const m of data.memorials) {
      if (/Манумент|Монумент/.test(m.name)) {
        const ped = new THREE.Mesh(new THREE.BoxGeometry(7, 2.5, 7), granite);
        ped.position.set(m.x, 1.25, m.z);
        scene.add(ped);
        const shaft = new THREE.Mesh(
          new THREE.CylinderGeometry(0.9, 1.7, 36, 4, 1), granite);
        shaft.rotation.y = Math.PI / 4;
        shaft.position.set(m.x, 2.5 + 18, m.z);
        scene.add(shaft);
        const star = new THREE.Mesh(new THREE.OctahedronGeometry(1.7),
          new THREE.MeshLambertMaterial({
            color: 0xd9b13b, emissive: 0x6a5210
          }));
        star.scale.set(1, 1.35, 0.55);
        star.position.set(m.x, 40.2, m.z);
        scene.add(star);
        const s = 4.2;
        W.colliders.push([[m.x - s, m.z - s], [m.x + s, m.z - s],
          [m.x + s, m.z + s], [m.x - s, m.z + s]]);
        W.obelisk = m;
        W.spots.push([m.x + 8, m.z + 6]);
      } else if (/агонь|огонь/i.test(m.name)) {
        const base = new THREE.Mesh(
          new THREE.CylinderGeometry(2.2, 2.6, 0.8, 5), bronze);
        base.position.set(m.x, 0.4, m.z);
        scene.add(base);
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.5, 8),
          new THREE.MeshBasicMaterial({ color: 0xffa53d }));
        cone.position.set(m.x, 1.5, m.z);
        scene.add(cone);
        const light = new THREE.PointLight(0xff8c3a, 1.2, 20);
        light.position.set(m.x, 2.4, m.z);
        scene.add(light);
        W.flame = { light, cone };
        W.spots.push([m.x + 4, m.z - 4]);
      } else {
        const st = new THREE.Mesh(new THREE.BoxGeometry(1.5, 3, 0.8), granite);
        st.position.set(m.x, 1.5, m.z);
        scene.add(st);
        const lb = label(m.name);
        lb.position.set(m.x, 4.1, m.z);
        scene.add(lb);
        W.spots.push([m.x + 2.5, m.z + 2.5]);
      }
    }
  };
})();
