/* Симулятор Беларусь — бульбы, управление, HUD, главный цикл. */
(function () {
  const BS = window.BS;
  const $ = id => document.getElementById(id);
  const TOTAL = 12;
  const isTouch = 'ontouchstart' in window;

  BS.initPlay = function (data) {
    const cam = BS.gfx.camera, scene = BS.gfx.scene, W = BS.world;
    cam.rotation.order = 'YXZ';
    const P = { yaw: 0, pitch: 0, keys: {}, joy: { x: 0, y: 0 },
      collected: BS.store.get('potatoes', []), spuds: [], running: false };
    BS.play = P;

    /* 12 бульб: у мемориалов + вдоль тротуаров (детерминированный сид). */
    const rnd = BS.rng(777);
    const spots = W.spots.slice(0, 6);
    const walks = data.roads.filter(r => r.k === 'footway' && r.p.length > 1);
    while (spots.length < TOTAL) {
      const r = walks[Math.floor(rnd() * walks.length)];
      const i = 1 + Math.floor(rnd() * (r.p.length - 1));
      const x = r.p[i][0] + (rnd() - 0.5) * 3;
      const z = r.p[i][1] + (rnd() - 0.5) * 3;
      if (Math.abs(x) > 320 || Math.abs(z) > 320) continue;
      if (W.colliders.some(p => BS.pointInPoly(x, z, p))) continue;
      spots.push([x, z]);
    }
    const spudMat = new THREE.MeshLambertMaterial({ color: 0xb5915a });
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd76a });
    spots.slice(0, TOTAL).forEach((s, i) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), spudMat);
      body.scale.set(1.25, 0.85, 0.8);
      body.position.y = 0.55;
      g.add(body);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.05, 6, 24), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.14;
      g.add(ring);
      g.position.set(s[0], 0, s[1]);
      if (P.collected.includes(i)) g.visible = false;
      scene.add(g);
      P.spuds.push(g);
    });

    function hud() {
      $('count').textContent = '🥔 ' + P.collected.length + '/' + TOTAL;
    }
    function toast(msg) {
      const t = $('toast');
      t.textContent = msg;
      t.classList.remove('hidden');
      clearTimeout(t._h);
      t._h = setTimeout(() => t.classList.add('hidden'), 1800);
    }
    function collect(i) {
      P.spuds[i].visible = false;
      P.collected.push(i);
      BS.store.set('potatoes', P.collected);
      hud();
      if (P.collected.length >= TOTAL) {
        document.exitPointerLock && document.exitPointerLock();
        $('win').classList.remove('hidden');
      } else toast('Бульба! 🥔 ' + P.collected.length + '/' + TOTAL);
    }
    P.reset = function () {
      P.collected = [];
      BS.store.set('potatoes', []);
      P.spuds.forEach(s => { s.visible = true; });
      hud();
    };
    hud();

    /* Управление: клавиатура + мышь (pointer lock), тач — джойстик/осмотр. */
    addEventListener('keydown', e => { P.keys[e.code] = 1; });
    addEventListener('keyup', e => { P.keys[e.code] = 0; });
    const canvas = BS.gfx.renderer.domElement;
    if (!isTouch) {
      canvas.addEventListener('click', () => {
        if (P.running) canvas.requestPointerLock();
      });
      addEventListener('mousemove', e => {
        if (document.pointerLockElement !== canvas) return;
        P.yaw -= e.movementX * 0.0023;
        P.pitch = BS.clamp(P.pitch - e.movementY * 0.0023, -1.45, 1.45);
      });
    } else {
      $('joy').classList.remove('hidden');
      $('hint').textContent = 'Джойстик слева — ходьба, справа — осмотр';
      let moveId = null, lookId = null, base = null, look = null;
      const knob = $('joyKnob');
      addEventListener('touchstart', e => {
        for (const t of e.changedTouches) {
          if (t.clientX < innerWidth / 2 && moveId === null) {
            moveId = t.identifier;
            base = [t.clientX, t.clientY];
            $('joy').style.left = (t.clientX - 55) + 'px';
            $('joy').style.top = (t.clientY - 55) + 'px';
            $('joy').style.bottom = 'auto';
          } else if (lookId === null) {
            lookId = t.identifier;
            look = [t.clientX, t.clientY];
          }
        }
      }, { passive: true });
      addEventListener('touchmove', e => {
        for (const t of e.changedTouches) {
          if (t.identifier === moveId) {
            const dx = t.clientX - base[0], dy = t.clientY - base[1];
            const L = Math.hypot(dx, dy) || 1, k = Math.min(L, 50) / L;
            P.joy.x = dx * k / 50; P.joy.y = dy * k / 50;
            knob.style.transform = 'translate(' + dx * k + 'px,' + dy * k + 'px)';
          } else if (t.identifier === lookId) {
            P.yaw -= (t.clientX - look[0]) * 0.005;
            P.pitch = BS.clamp(P.pitch - (t.clientY - look[1]) * 0.005, -1.45, 1.45);
            look = [t.clientX, t.clientY];
          }
        }
      }, { passive: true });
      const end = e => {
        for (const t of e.changedTouches) {
          if (t.identifier === moveId) {
            moveId = null; P.joy.x = P.joy.y = 0;
            knob.style.transform = '';
          }
          if (t.identifier === lookId) lookId = null;
        }
      };
      addEventListener('touchend', end);
      addEventListener('touchcancel', end);
    }

    const blocked = (x, z) =>
      Math.abs(x) > 345 || Math.abs(z) > 345 ||
      W.colliders.some(p => BS.pointInPoly(x, z, p) || BS.distToPoly(x, z, p) < 0.45);

    const clock = new THREE.Clock();
    let t = 0;
    function frame() {
      requestAnimationFrame(frame);
      const dt = Math.min(clock.getDelta(), 0.05);
      t += dt;
      if (P.running) {
        const k = P.keys;
        let f = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) - P.joy.y;
        let s = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + P.joy.x;
        const L = Math.hypot(f, s);
        if (L > 1) { f /= L; s /= L; }
        const run = k.ShiftLeft || k.ShiftRight;
        const v = (run ? 8 : 4.2) * dt;
        const sin = Math.sin(P.yaw), cos = Math.cos(P.yaw);
        const dx = (-sin * f + cos * s) * v;
        const dz = (-cos * f - sin * s) * v;
        const p = cam.position;
        if (!blocked(p.x + dx, p.z)) p.x += dx;
        if (!blocked(p.x, p.z + dz)) p.z += dz;
        cam.rotation.y = P.yaw;
        cam.rotation.x = P.pitch;
        for (let i = 0; i < P.spuds.length; i++) {
          const g = P.spuds[i];
          if (!g.visible) continue;
          g.rotation.y = t * 1.2 + i;
          g.children[0].position.y = 0.55 + Math.sin(t * 2 + i) * 0.08;
          const d = Math.hypot(g.position.x - p.x, g.position.z - p.z);
          if (d < 1.7) collect(i);
        }
      }
      if (W.flame) {
        W.flame.light.intensity = 1.1 + Math.sin(t * 13) * 0.25 + Math.sin(t * 31) * 0.15;
        W.flame.cone.scale.y = 1 + Math.sin(t * 17) * 0.18;
      }
      BS.gfx.renderer.render(scene, cam);
    }
    P.start = function () {
      P.running = true;
      $('hud').classList.remove('hidden');
      if (!isTouch) canvas.requestPointerLock();
    };
    BS.start = P.start;
    frame();
  };
})();
