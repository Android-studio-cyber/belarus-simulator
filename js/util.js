/* Симулятор Беларусь — хелперы (namespace window.BS). Three.js r128. */
window.BS = window.BS || {};
(function () {
  const BS = window.BS;
  BS.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  BS.store = {
    get(k, d) {
      try {
        const v = localStorage.getItem('belarus-sim:' + k);
        return v === null ? d : JSON.parse(v);
      } catch (e) { return d; }
    },
    set(k, v) {
      try { localStorage.setItem('belarus-sim:' + k, JSON.stringify(v)); }
      catch (e) { /* приватный режим — играем без сохранения */ }
    }
  };
  BS.rng = function (seed) {
    let s = seed >>> 0;
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  };
  BS.tex = function (name, rx, ry) {
    const t = new THREE.TextureLoader().load(window.TEXTURES[name]);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (rx) t.repeat.set(rx, ry || rx);
    t.anisotropy = 4;
    t.encoding = THREE.sRGBEncoding;
    return t;
  };
  BS.mat = function (name, rx, ry, opts) {
    return new THREE.MeshLambertMaterial(
      Object.assign({ map: BS.tex(name, rx, ry) }, opts || {}));
  };
  /* Слияние геометрий в одну (мало draw calls — важно для мобильных). */
  BS.merge = function (geoms) {
    const list = geoms.map(g => g.index ? g.toNonIndexed() : g);
    let n = 0;
    list.forEach(g => { n += g.attributes.position.count; });
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3),
      uv = new Float32Array(n * 2);
    let o = 0;
    for (const g of list) {
      const p = g.attributes.position, nr = g.attributes.normal,
        u = g.attributes.uv;
      pos.set(p.array, o * 3);
      if (nr) nor.set(nr.array, o * 3);
      if (u) uv.set(u.array, o * 2);
      o += p.count;
      g.dispose();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return out;
  };
  BS.place = function (g, x, y, z, ry) {
    const m = new THREE.Matrix4().makeRotationY(ry || 0);
    m.setPosition(x, y, z);
    g.applyMatrix4(m);
    return g;
  };
  BS.pointInPoly = function (x, z, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1];
      if (((zi > z) !== (zj > z)) &&
        (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) inside = !inside;
    }
    return inside;
  };
  BS.distToPoly = function (x, z, poly) {
    let best = 1e9;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const ax = poly[j][0], az = poly[j][1], bx = poly[i][0], bz = poly[i][1];
      const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9;
      const t = BS.clamp(((x - ax) * dx + (z - az) * dz) / L2, 0, 1);
      const px = ax + t * dx - x, pz = az + t * dz - z;
      best = Math.min(best, px * px + pz * pz);
    }
    return Math.sqrt(best);
  };
})();
