/* Симулятор Беларусь — поле по данным OSM: земля, дороги, зоны, здания. */
(function () {
  const BS = window.BS;
  const CAR = { primary: 1, secondary: 1, tertiary: 1, residential: 1,
    service: 1, living_street: 1, primary_link: 1 };

  function scaleUV(g, sx, sy) {
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, uv.getX(i) * sx, uv.getY(i) * sy);
    return g;
  }
  function part(g, grp) {
    const out = new THREE.BufferGeometry();
    ['position', 'normal', 'uv'].forEach(name => {
      const a = g.attributes[name];
      if (!a) return;
      out.setAttribute(name, new THREE.BufferAttribute(
        a.array.slice(grp.start * a.itemSize,
          (grp.start + grp.count) * a.itemSize), a.itemSize));
    });
    return out;
  }

  BS.buildWorld = function (data) {
    const scene = BS.gfx.scene;
    const W = { colliders: [], data };
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(900, 900), BS.mat('grass', 110));
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);

    const asphalt = [], paving = [];
    for (const r of data.roads) {
      const isCar = !!CAR[r.k];
      const y = isCar ? 0.05 : 0.12;
      for (let i = 1; i < r.p.length; i++) {
        const ax = r.p[i - 1][0], az = r.p[i - 1][1];
        const bx = r.p[i][0], bz = r.p[i][1];
        const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
        if (L < 0.3) continue;
        const g = new THREE.PlaneGeometry(L + r.w * 0.6, r.w);
        scaleUV(g, (L + r.w * 0.6) / 4, r.w / 4);
        g.rotateX(-Math.PI / 2);
        BS.place(g, (ax + bx) / 2, y, (az + bz) / 2, Math.atan2(-dz, dx));
        (isCar ? asphalt : paving).push(g);
      }
    }
    if (asphalt.length)
      scene.add(new THREE.Mesh(BS.merge(asphalt), BS.mat('asphalt')));
    if (paving.length)
      scene.add(new THREE.Mesh(BS.merge(paving), BS.mat('paving')));

    const zoneGe = { grass: [], park: [], garden: [], flowerbed: [] };
    /* Разные высоты слоёв — перекрытия зон не дают z-fighting. */
    const zoneY = { grass: 0.03, park: 0.035, garden: 0.04, flowerbed: 0.045 };
    for (const z of data.zones) {
      const sh = new THREE.Shape();
      z.p.forEach((p, i) => i ? sh.lineTo(p[0], -p[1])
        : sh.moveTo(p[0], -p[1]));
      const g = new THREE.ShapeGeometry(sh);
      g.rotateX(-Math.PI / 2);
      g.translate(0, zoneY[z.k] || 0.03, 0);
      (zoneGe[z.k] || zoneGe.grass).push(g);
    }
    const zoneTint = { grass: 0x9fbf72, park: 0x8fb56a, garden: 0xa3c47c,
      flowerbed: 0xb9a05e };
    for (const k in zoneGe) {
      if (!zoneGe[k].length) continue;
      scene.add(new THREE.Mesh(BS.merge(zoneGe[k]),
        BS.mat('grass', 1 / 6, 1 / 6, { color: zoneTint[k] })));
    }

    const roofMat = new THREE.MeshLambertMaterial({ color: 0x8b9096 });
    const facMats = [BS.mat('facade1', 1 / 16), BS.mat('facade2', 1 / 16)];
    const walls = [[], []], roofs = [];
    data.buildings.forEach((b, bi) => {
      W.colliders.push(b.p);
      const sh = new THREE.Shape();
      b.p.forEach((p, i) => i ? sh.lineTo(p[0], -p[1])
        : sh.moveTo(p[0], -p[1]));
      let g = new THREE.ExtrudeGeometry(sh,
        { depth: b.h, bevelEnabled: false });
      if (g.index) g = g.toNonIndexed();
      g.rotateX(-Math.PI / 2);
      for (const grp of g.groups)
        (grp.materialIndex === 0 ? roofs : walls[bi % 2]).push(part(g, grp));
      g.dispose();
    });
    if (roofs.length)
      scene.add(new THREE.Mesh(BS.merge(roofs), roofMat));
    walls.forEach((ws, i) => {
      if (ws.length)
        scene.add(new THREE.Mesh(BS.merge(ws), facMats[i]));
    });
    BS.world = W;
  };
})();
