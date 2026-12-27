import {
  AdditiveBlending, CanvasTexture, Color, DirectionalLight, ExtrudeGeometry, Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  PCFShadowMap, PerspectiveCamera, RepeatWrapping, PlaneGeometry, PMREMGenerator, PointLight, Raycaster, Scene, ShaderMaterial, ShapeGeometry, Shape,
  SRGBColorSpace, TextureLoader, Vector2, Vector3, VideoTexture, WebGLRenderer, ACESFilmicToneMapping,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const TV = { w: 2.56, h: 1.44 };
const PHONE = { w: 0.6, h: 0.6 * 18.6 / 9, video: 0.6 * 16 / 9 };

function rounded(w, h, r) {
  const s = new Shape(), x = w / 2, y = h / 2;
  s.moveTo(-x + r, -y).lineTo(x - r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0).lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2)
    .lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI).lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  return s;
}

function slab(w, h, d, r, bevel, material) {
  const g = new ExtrudeGeometry(rounded(w - 2 * bevel, h - 2 * bevel, Math.max(r - bevel, 0.001)), { depth: d - 2 * bevel, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 16 });
  g.translate(0, 0, -d / 2 + bevel);
  const m = new Mesh(g, material);
  m.castShadow = m.receiveShadow = true;
  return m;
}

export function mountStage({ host, tv, phone, onPick, still }) {
  const renderer = new WebGLRenderer({ antialias: true });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  host.append(renderer.domElement);

  const scene = new Scene();
  scene.background = new Color('#101113');
  const pmrem = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = pmrem.fromScene(room, 0.04).texture;
  scene.environmentIntensity = 0.32;
  room.dispose();
  pmrem.dispose();
  const camera = new PerspectiveCamera(30, 1, 0.5, 40);

  const mat = (color, roughness, metalness = 0) => new MeshStandardMaterial({ color, roughness, metalness });
  const wall = new Mesh(new PlaneGeometry(40, 16), mat('#2b2d31', 0.95));
  wall.position.set(0, 6, -0.62);
  const floor = new Mesh(new PlaneGeometry(40, 20), mat('#26231f', 0.5));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -0.62, 9.38);
  wall.receiveShadow = floor.receiveShadow = true;
  scene.add(wall, floor);

  const planks = document.createElement('canvas');
  planks.width = 2048;
  planks.height = 512;
  const grain = planks.getContext('2d');
  grain.fillStyle = '#6b452b';
  grain.fillRect(0, 0, 2048, 512);
  let seed = 7;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 520; i++) {
    const y = random() * 512, wave = 3 + random() * 9, long = 1 + Math.floor(random() * 3), shift = random() * 6.28;
    grain.strokeStyle = random() < 0.62 ? `rgba(38, 20, 10, ${0.05 + random() * 0.2})` : `rgba(196, 140, 92, ${0.04 + random() * 0.12})`;
    grain.lineWidth = 0.8 + random() * 3.5;
    grain.beginPath();
    for (let x = 0; x <= 2048; x += 32) grain.lineTo(x, y + Math.sin(x / 2048 * 6.2832 * long + shift) * wave);
    grain.stroke();
  }
  const timber = new CanvasTexture(planks);
  timber.colorSpace = SRGBColorSpace;
  timber.wrapS = timber.wrapT = RepeatWrapping;
  timber.repeat.set(0.45, 1.4);
  timber.anisotropy = 8;
  const wood = mat('#ffffff', 0.5), black = mat('#0b0b0d', 0.35, 0.2), metal = mat('#a7a29b', 0.28, 1), cloth = mat('#1b1c1f', 0.95);
  wood.map = timber;
  const cabinet = slab(3.5, 0.42, 0.62, 0.04, 0.015, wood);
  cabinet.position.set(0, -0.21, 0);
  scene.add(cabinet);
  for (const x of [-0.875, 0, 0.875]) {
    const gap = slab(0.016, 0.34, 0.02, 0.002, 0.001, black);
    gap.position.set(x, -0.21, 0.303);
    scene.add(gap);
  }
  for (const x of [-1.5, 1.5]) {
    const leg = slab(0.07, 0.24, 0.4, 0.01, 0.004, black);
    leg.position.set(x, -0.52, 0);
    scene.add(leg);
  }

  const set = new Group();
  set.position.set(0, 0.86, -0.08);
  const body = slab(TV.w + 0.036, TV.h + 0.036, 0.05, 0.018, 0.006, black);
  set.add(body);
  for (const x of [-0.85, 0.85]) {
    const foot = slab(0.05, 0.12, 0.3, 0.01, 0.004, metal);
    foot.position.set(x, -TV.h / 2 - 0.075, 0.03);
    set.add(foot);
  }
  const bar = slab(1.5, 0.09, 0.13, 0.04, 0.012, cloth);
  bar.position.set(0, 0.047, 0.22);
  scene.add(set, bar);

  const hand = new Group();
  hand.add(slab(PHONE.w + 0.05, PHONE.h + 0.05, 0.062, 0.1, 0.014, metal));
  const face = new Mesh(new ShapeGeometry(rounded(PHONE.w + 0.022, PHONE.h + 0.022, 0.088), 16), new MeshBasicMaterial({ color: '#000' }));
  face.position.z = 0.0335;
  const island = new Mesh(new ShapeGeometry(rounded(0.15, 0.036, 0.017), 12), new MeshBasicMaterial({ color: '#141417' }));
  island.position.set(0, PHONE.h / 2 - 0.036, 0.0375);
  hand.add(face, island);
  for (const [x, y, h] of [[1, 0.2, 0.16], [-1, 0.3, 0.06], [-1, 0.16, 0.1], [-1, 0.03, 0.1]]) {
    const key = slab(0.012, h, 0.022, 0.004, 0.002, metal);
    key.position.set(x * (PHONE.w / 2 + 0.028), y, 0);
    hand.add(key);
  }
  scene.add(hand);

  scene.add(new HemisphereLight('#cfd8ff', '#3b2c20', 0.35));
  const sun = new DirectionalLight('#ffe2c4', 1.5);
  sun.position.set(-3.5, 5, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 6;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 3, bottom: -3, near: 1, far: 14 });
  scene.add(sun);

  const shine = document.createElement('canvas');
  shine.width = shine.height = 256;
  const brush = shine.getContext('2d'), band = brush.createLinearGradient(0, 0, 256, 200);
  for (const [at, v] of [[0, 150], [0.3, 60], [0.52, 14], [0.53, 0], [1, 0]]) band.addColorStop(at, `rgb(${v}, ${v}, ${v})`);
  brush.fillStyle = band;
  brush.fillRect(0, 0, 256, 256);
  const sheen = new CanvasTexture(shine);

  function screen(video, w, h, z, parent, pool) {
    const material = new MeshBasicMaterial({ color: '#000', toneMapped: false });
    const mesh = new Mesh(new PlaneGeometry(w, h), material);
    mesh.position.z = z;
    const glass = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map: sheen, transparent: true, opacity: 0.09, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
    glass.position.z = z + 0.003;
    parent.add(mesh, glass);
    const small = document.createElement('canvas');
    small.width = 32;
    small.height = 18;
    const ink = small.getContext('2d', { willReadFrequently: true });
    const soft = new CanvasTexture(small);
    soft.colorSpace = SRGBColorSpace;
    const light = new PointLight('#fff', 0, 6, 1.6);
    pool(light, soft);
    const it = { video, mesh, soft, light, texture: null, live: false };
    const show = texture => {
      if (it.texture && it.texture !== texture) it.texture.dispose();
      it.texture = texture;
      texture.colorSpace = SRGBColorSpace;
      material.map = texture;
      material.color.set('#fff');
      material.needsUpdate = true;
    };
    it.blend = amount => {
      const source = it.live ? video : it.texture?.image;
      if (!source || (it.live && video.readyState < 2)) return;
      ink.globalAlpha = amount;
      ink.drawImage(source, 0, 0, 32, 18);
      soft.needsUpdate = true;
      const d = ink.getImageData(0, 0, 32, 18).data;
      let r = 0, g = 0, b = 0;
      for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
      const n = d.length / 4 * 255, top = Math.max(r, g, b, 1);
      light.color.setRGB(r / top, g / top, b / top, SRGBColorSpace);
      light.intensity = light.userData.power * (top / n) ** 1.2;
    };
    let turn = 0;
    it.poster = url => {
      const mine = ++turn;
      it.live = false;
      new TextureLoader().load(url, t => {
        if (mine !== turn || it.live) return t.dispose();
        t.anisotropy = 8;
        show(t);
        it.blend(1);
        wake();
      });
    };
    video.addEventListener('timeupdate', () => {
      if (it.live || video.paused || video.readyState < 2 || !video.videoWidth) return;
      it.live = true;
      show(new VideoTexture(video));
    });
    return it;
  }

  const glow = new Mesh(new PlaneGeometry(TV.w + 2.2, TV.h + 2.0), new ShaderMaterial({
    transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false,
    uniforms: { map: { value: null }, inner: { value: new Vector2(TV.w / (TV.w + 2.2), TV.h / (TV.h + 2.0)) } },
    vertexShader: 'varying vec2 p; void main() { p = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D map; uniform vec2 inner; varying vec2 p;
      void main() {
        vec2 q = (p - 0.5) / inner;
        vec3 c = vec3(0.0);
        for (int i = -3; i <= 3; i++) for (int j = -3; j <= 3; j++) c += texture2D(map, clamp(q + 0.5 + vec2(float(i), float(j)) * 0.08, 0.03, 0.97)).rgb;
        vec2 away = max(abs(q) - 0.42, 0.0) * inner * vec2(4.76, 3.44);
        float fall = exp(-3.4 * length(away)) * smoothstep(0.5, 0.36, abs(p.x - 0.5)) * smoothstep(0.5, 0.36, abs(p.y - 0.5));
        gl_FragColor = vec4(c / 49.0 * fall * 0.9, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  glow.position.set(0, 0.86, -0.6);
  scene.add(glow);

  const tvScreen = screen(tv, TV.w, TV.h, 0.028, set, (light, soft) => {
    light.position.set(0, 0.75, 0.75);
    light.userData.power = 2.6;
    scene.add(light);
    glow.material.uniforms.map.value = soft;
  });
  const phoneScreen = screen(phone, PHONE.w, PHONE.video, 0.036, hand, light => {
    light.position.set(0, 0, 0.5);
    light.userData.power = 0.25;
    hand.add(light);
  });

  const target = new Vector3(), eye = new Vector3(), goalEye = new Vector3(), goalTarget = new Vector3(), pointer = new Vector2(), drift = new Vector2();
  let focus = 'both', narrow = false, running = false, raf = 0, last = 0, clock = 0, sampled = 0;

  function fit(w, h, z, margin) {
    const tall = Math.tan(camera.fov * Math.PI / 360);
    return z + Math.max(h / 2 / tall, w / 2 / (tall * camera.aspect)) * margin;
  }
  function frameUp() {
    const a = narrow ? 0 : 1.62;
    hand.userData.home = new Vector3(a, narrow ? -0.05 : 0.5, narrow ? 1.35 : 0.95);
    hand.userData.turn = narrow ? 0 : -0.3;
    if (focus === 'tv') {
      goalTarget.set(0, 0.83, 0);
      goalEye.set(0, 0.86, fit(TV.w, TV.h, 0, 1.14));
    } else if (focus === 'phone') {
      goalTarget.copy(hand.userData.home);
      if (narrow) goalTarget.y -= 0.1; else goalTarget.x -= 0.3;
      const d = fit(PHONE.w, PHONE.h, 0, narrow ? 1.34 : 1.2);
      goalEye.set(Math.sin(hand.userData.turn * 0.75) * d, 0.02, Math.cos(hand.userData.turn * 0.75) * d).add(goalTarget);
    } else {
      goalTarget.set(0.3, 0.52, 0);
      goalEye.set(0.45, 0.78, fit(4.1, 2.35, 0, 1.0));
    }
  }
  function pose(t) {
    hand.position.copy(hand.userData.home);
    hand.rotation.set(0, hand.userData.turn, 0);
    if (!still) {
      hand.position.y += Math.sin(t * 0.9) * 0.012;
      hand.rotation.y += Math.sin(t * 0.6) * 0.035 + drift.x * 0.1;
      hand.rotation.x = drift.y * 0.05;
    }
    camera.position.copy(eye);
    if (!still) camera.position.add(new Vector3(drift.x * 0.28, drift.y * 0.12, 0));
    camera.lookAt(target);
    hand.visible = !(narrow && focus !== 'phone');
  }
  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    narrow = w < 700;
    if (narrow && focus === 'both') focus = 'tv';
    frameUp();
    eye.copy(goalEye);
    target.copy(goalTarget);
    draw();
  }
  function draw() {
    pose(clock);
    renderer.render(scene, camera);
  }
  function loop(now) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    clock += dt;
    const k = still ? 1 : 1 - Math.exp(-4.5 * dt);
    eye.lerp(goalEye, k);
    target.lerp(goalTarget, k);
    drift.lerp(pointer, 1 - Math.exp(-3 * dt));
    if (now - sampled > 90) {
      sampled = now;
      if (tvScreen.live) tvScreen.blend(0.35);
      if (phoneScreen.live) phoneScreen.blend(0.35);
    }
    draw();
  }
  function wake() { if (!running) draw(); }

  const ray = new Raycaster();
  function hit(e) {
    const r = renderer.domElement.getBoundingClientRect();
    ray.setFromCamera(new Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera);
    if (hand.visible && ray.intersectObject(hand).length) return 'phone';
    return ray.intersectObject(set).length ? 'tv' : null;
  }
  host.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const r = host.getBoundingClientRect();
    pointer.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2);
    renderer.domElement.style.cursor = hit(e) ? 'pointer' : '';
  });
  host.addEventListener('pointerleave', () => pointer.set(0, 0));
  renderer.domElement.addEventListener('click', e => {
    const which = hit(e);
    if (which) onPick(which);
  });
  new ResizeObserver(resize).observe(host);
  resize();

  const api = {
    screens: { tv: tvScreen, phone: phoneScreen },
    get focus() { return focus; },
    get narrow() { return narrow; },
    look(where) {
      focus = where;
      frameUp();
      if (still) { eye.copy(goalEye); target.copy(goalTarget); wake(); }
    },
    run(on) {
      if (on === running) return;
      running = on;
      last = performance.now();
      if (on) raf = requestAnimationFrame(loop); else cancelAnimationFrame(raf);
    },
    canvas: renderer.domElement,
  };
  if (new URLSearchParams(location.search).has('debug')) {
    window.debugStage = { api, camera, frame(t, x = 0, near = 0.5) {
      api.run(false);
      clock = t;
      drift.set(x, 0);
      eye.copy(goalEye);
      target.copy(goalTarget);
      camera.near = near;
      camera.updateProjectionMatrix();
      draw();
      return renderer.domElement.toDataURL('image/png');
    } };
  }
  return api;
}
