"use strict";
/* Vista 3D en vivo del catálogo: se actualiza al cambiar producto, textos, colores u opciones.
   Usa las mismas piezas() y pal() que la descarga, así lo que se ve es lo que se exporta. */
(function () {
  const host = document.getElementById('vivo'), info = document.getElementById('vivoInfo');
  if (!host || !window.THREE) return;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true }); }
  catch { host.innerHTML = '<p class="note">Este navegador no muestra 3D. La descarga funciona igual.</p>'; return; }
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); renderer.outputEncoding = THREE.sRGBEncoding;
  host.append(renderer.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, .1, 4000);
  scene.background = new THREE.Color('#eef0f5'); camera.up.set(0, 0, 1);
  scene.add(new THREE.HemisphereLight('#ffffff', '#c9cfdc', 1.05));
  const sun = new THREE.DirectionalLight('#fff6eb', .8); sun.position.set(-40, -70, 120); scene.add(sun);
  const orbit = THREE.OrbitControls ? new THREE.OrbitControls(camera, renderer.domElement) : null;
  let shown = [], fitted = '', timer = 0;
  const draw = () => renderer.render(scene, camera);
  if (orbit) orbit.addEventListener('change', draw);
  new ResizeObserver(() => { camera.aspect = host.clientWidth / Math.max(1, host.clientHeight); camera.updateProjectionMatrix(); renderer.setSize(host.clientWidth, host.clientHeight, false); draw(); }).observe(host);
  function frame(parts) {
    const box = boundsOf(parts), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
    const d = Math.max(30, s.length()) * .72 / (Math.tan(camera.fov * Math.PI / 360) * Math.min(1, camera.aspect));
    camera.position.copy(c).addScaledVector(new THREE.Vector3(.55, -.85, 1.05).normalize(), d);
    if (orbit) { orbit.target.copy(c); orbit.update(); } else camera.lookAt(c);
  }
  function update() {
    let parts;
    try { parts = piezas(document.getElementById('nombre').value, document.getElementById('detalle').value); }
    catch (e) { info.textContent = e.message; return; }
    const colors = pal();
    shown.forEach(m => { scene.remove(m); m.geometry.dispose(); m.material.dispose(); });
    shown = parts.map(p => {
      const g = new THREE.BufferGeometry(), pos = [], col = [];
      for (const t of p.f) { const c = new THREE.Color(colors[t.c ?? p.color] || colors[0]).convertSRGBToLinear(); for (const i of t.i) { pos.push(...p.v[i]); col.push(c.r, c.g, c.b); } }
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7 })); scene.add(m); return m;
    });
    const s = boundsOf(parts).getSize(new THREE.Vector3());
    info.textContent = s.toArray().map(n => n.toFixed(1).replace('.', ',')).join(' × ') + ' mm · ' + parts.length + ' piezas';
    const key = document.getElementById('modelo').value;
    if (key !== fitted) { fitted = key; frame(parts); }
    draw();
  }
  const soon = () => { clearTimeout(timer); timer = setTimeout(update, 250); };
  for (const el of document.querySelectorAll('.panel input, .panel select')) { el.addEventListener('input', soon); el.addEventListener('change', soon); }
  document.getElementById('lienzo')?.addEventListener('click', soon);
  document.getElementById('borrar')?.addEventListener('click', soon);
  document.getElementById('vivoCentrar').onclick = () => { fitted = ''; update(); };
  update();
})();
