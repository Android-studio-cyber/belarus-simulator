/* Симулятор Беларусь — рендерер, сцена, свет, камера. */
(function () {
  const BS = window.BS;
  BS.initGraphics = function () {
    const renderer = new THREE.WebGLRenderer({
      antialias: true, powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(innerWidth, innerHeight);
    renderer.outputEncoding = THREE.sRGBEncoding;
    document.getElementById('app').appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x9fc7e8);
    scene.fog = new THREE.Fog(0x9fc7e8, 130, 430);
    scene.add(new THREE.HemisphereLight(0xdfeaff, 0x5a6b45, 0.95));
    const sun = new THREE.DirectionalLight(0xfff1d6, 0.85);
    sun.position.set(140, 200, 90);
    scene.add(sun);
    const camera = new THREE.PerspectiveCamera(
      72, innerWidth / innerHeight, 0.1, 600);
    camera.position.set(10, 1.7, 70);
    addEventListener('resize', () => {
      camera.aspect = innerWidth / innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(innerWidth, innerHeight);
    });
    BS.gfx = { renderer, scene, camera };
  };
})();
