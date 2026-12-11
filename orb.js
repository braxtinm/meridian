// The "Day Orb": a glass core with three orbital rings — Body, Mind & habits, Money.
// Battery-conscious: capped at 30 fps, pauses when hidden/off-screen, static under reduced motion.
import * as THREE from './vendor/three.module.min.js';

const PALETTES = {
  dark:  { body: 0x5ED3C4, mind: 0xAB9DFF, money: 0xF5B35C, coreA: 0x7DB8FF, coreB: 0x2A1F5E, dust: 0xffffff },
  light: { body: 0x0A766C, mind: 0x5848D2, money: 0xB06A0A, coreA: 0x9CC6FF, coreB: 0xD9CCFF, dust: 0x3A4256 },
};

export function createOrb(canvas, theme = 'dark') {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  } catch (e) { return null; } // no WebGL: the % label still shows

  const size = canvas.clientWidth || 156;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(size, size, false);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 50);
  camera.position.set(0, 0.2, 7.6);
  camera.lookAt(0, 0, 0);

  // glass core (fresnel shader: bright rim, clear centre so the % reads on top)
  const coreMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { cA: { value: new THREE.Color() }, cB: { value: new THREE.Color() }, t: { value: 0 }, fill: { value: 0 } },
    vertexShader: `varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); vY = position.y; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 cA; uniform vec3 cB; uniform float t; uniform float fill; varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){
        float f = pow(1.0 - max(dot(vN, vV), 0.0), 2.4);
        float lvl = (vY / 0.8) * 0.5 + 0.5;
        float wave = 0.03 * sin(vN.x * 9.0 + t * 1.6);
        float inside = step(lvl, fill + wave);
        vec3 col = mix(cB, cA, f);
        float a = 0.10 + 0.85 * f + inside * 0.22;
        gl_FragColor = vec4(col * (0.75 + f * 0.9) + inside * cA * 0.18, a);
      }`,
  });
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.8, 64, 64), coreMat);
  scene.add(core);

  const defs = [
    { key: 'body',  r: 1.3, tilt: [0.62, 0.0, 0.12],  speed: 0.22 },
    { key: 'mind',  r: 1.62, tilt: [0.7, 0.28, -0.18], speed: -0.16 },
    { key: 'money', r: 1.94, tilt: [0.55, -0.24, 0.3],  speed: 0.11 },
  ];
  const rings = defs.map((d) => {
    const g = new THREE.Group();
    g.rotation.set(...d.tilt);
    const trackMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.16 });
    const track = new THREE.Mesh(new THREE.TorusGeometry(d.r, 0.018, 8, 160), trackMat);
    const arcMat = new THREE.MeshBasicMaterial({});
    const arc = new THREE.Mesh(new THREE.TorusGeometry(d.r, 0.06, 12, 160, 0.001), arcMat);
    const headMat = new THREE.MeshBasicMaterial({});
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 16), headMat);
    g.add(track, arc, head);
    scene.add(g);
    return { ...d, g, track, arc, head, trackMat, arcMat, headMat, value: 0, shown: 0 };
  });

  // drifting dust
  const N = 140, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const u = Math.random() * Math.PI * 2, v = Math.acos(2 * Math.random() - 1), rr = 2.2 + Math.random() * 0.5;
    pos.set([rr * Math.sin(v) * Math.cos(u), rr * Math.cos(v) * 0.6, rr * Math.sin(v) * Math.sin(u)], i * 3);
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dustMat = new THREE.PointsMaterial({ size: 0.035, transparent: true, opacity: 0.55 });
  const dust = new THREE.Points(dustGeo, dustMat);
  scene.add(dust);

  function setTheme(name) {
    const p = PALETTES[name] || PALETTES.dark;
    rings.forEach((r) => { [r.trackMat, r.arcMat, r.headMat].forEach((m) => m.color.setHex(p[r.key])); });
    coreMat.uniforms.cA.value.setHex(p.coreA);
    coreMat.uniforms.cB.value.setHex(p.coreB);
    dustMat.color.setHex(p.dust);
    dustMat.opacity = name === 'light' ? 0.35 : 0.55;
    renderOnce();
  }

  function shapeArc(r) {
    const arc = Math.max(0.001, Math.PI * 2 * r.shown);
    r.arc.geometry.dispose();
    r.arc.geometry = new THREE.TorusGeometry(r.r, 0.06, 12, 160, arc);
    r.head.position.set(Math.cos(arc) * r.r, Math.sin(arc) * r.r, 0);
    r.head.visible = r.shown > 0.005;
  }

  let overall = 0, coreFill = 0;
  function setValues({ body, mind, money, total }) {
    rings.find((r) => r.key === 'body').value = body;
    rings.find((r) => r.key === 'mind').value = mind;
    rings.find((r) => r.key === 'money').value = money;
    overall = total;
    if (reduced) { rings.forEach((r) => { r.shown = r.value; shapeArc(r); }); coreFill = overall; renderOnce(); }
    else wake();
  }

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let raf = 0, last = 0, visible = true, t0 = performance.now();

  function frame(now) {
    raf = 0;
    if (!visible || document.hidden) return;
    raf = requestAnimationFrame(frame);
    if (now - last < 33) return; // ~30 fps is plenty for ambient motion
    last = now;
    const t = (now - t0) / 1000;
    rings.forEach((r) => {
      const d = r.value - r.shown;
      if (Math.abs(d) > 0.0015) { r.shown += d * 0.12; shapeArc(r); }
      r.g.rotation.z += r.speed * 0.033;
    });
    coreFill += (overall - coreFill) * 0.08;
    coreMat.uniforms.t.value = t;
    coreMat.uniforms.fill.value = coreFill;
    core.rotation.y = t * 0.25;
    dust.rotation.y = t * 0.04;
    renderer.render(scene, camera);
  }
  function renderOnce() { renderer.render(scene, camera); }
  function wake() { if (!raf && !reduced && visible && !document.hidden) raf = requestAnimationFrame(frame); }

  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); });
  io.observe(canvas);
  document.addEventListener('visibilitychange', wake);

  setTheme(theme);
  wake();
  return { setValues, setTheme };
}
