// The plant: renderer, light, ground, pipe rack, scenery, cameras and the
// interaction layer (hover, select, isolate, cutaway, walk).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { BUILDERS, LAYOUT } from './equipment/index.js';
import { makeMats, pipe, box, cyl, ease, clamp01, TAU } from './equipment/kit.js';

export const SERVICES = {
  hydrocarbon: 0x7b5a3a,
  water: 0x4f7f5a,
  steam: 0xb9bec0,
  gas: 0x9c8f6a,
  air: 0x6f98b4,
  fire: 0xa4433b
};

const HAZE = 0xdce1e3;
const ACCENT = new THREE.Color(0xf2b705);

export class Plant {
  constructor(container, { reducedMotion = false, shadowSize = 4096 } = {}) {
    this.container = container;
    this.reducedMotion = reducedMotion;
    this.shadowSize = shadowSize;
    this.units = {};
    this.listeners = {};
    this.selected = null;
    this.hovered = null;
    this.mode = 'orbit';
    this.ghost = true;
    this.cut = false;
    this.timer = new THREE.Timer();
    this.flight = null;
    this.keys = new Set();
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2(9, 9);

    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }));
    r.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 0.92;
    r.localClippingEnabled = true;
    container.appendChild(r.domElement);

    this.labels = new CSS2DRenderer();
    this.labels.domElement.className = 'labels';
    container.appendChild(this.labels.domElement);

    const scene = (this.scene = new THREE.Scene());
    scene.background = new THREE.Color(HAZE);
    scene.fog = new THREE.Fog(HAZE, 180, 520);
    const pm = new THREE.PMREMGenerator(r);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.55;

    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 1500);
    this.camera.position.set(230, 150, 240);
    this.controls = new OrbitControls(this.camera, r.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.minDistance = 3;
    this.controls.maxDistance = 420;
    this.controls.target.set(10, 6, 0);
    this.walk = new PointerLockControls(this.camera, r.domElement);
    this.walk.addEventListener('unlock', () => this.emit('walklock', false));
    this.walk.addEventListener('lock', () => this.emit('walklock', true));

    this.lights();
    this.ground();
    this.scenery();
    this.bind();
    this.resize();
    new ResizeObserver(() => this.resize()).observe(container);
    r.setAnimationLoop(() => this.frame());
  }

  on(ev, fn) { (this.listeners[ev] ||= []).push(fn); }
  emit(ev, ...a) { (this.listeners[ev] || []).forEach((f) => f(...a)); }

  lights() {
    const sun = (this.sun = new THREE.DirectionalLight(0xfff1de, 2.4));
    sun.position.set(-120, 160, 90);
    sun.castShadow = true;
    sun.shadow.mapSize.set(this.shadowSize, this.shadowSize);
    const c = sun.shadow.camera;
    c.left = -150; c.right = 150; c.top = 120; c.bottom = -120; c.near = 10; c.far = 500;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.04;
    sun.target.position.set(20, 0, 0);
    this.scene.add(sun, sun.target);
    this.scene.add(new THREE.HemisphereLight(0xdfe7ec, 0x6f716b, 0.7));
  }

  ground() {
    // Concrete paving with 6 m expansion joints, drawn once to a canvas.
    const cv = document.createElement('canvas');
    cv.width = cv.height = 512;
    const g = cv.getContext('2d');
    g.fillStyle = '#aeb2ad'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) {
      const v = 150 + Math.random() * 40 | 0;
      g.fillStyle = `rgba(${v},${v + 2},${v - 2},0.25)`;
      g.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
    }
    g.strokeStyle = 'rgba(90,96,98,0.35)'; g.lineWidth = 2;
    g.strokeRect(1, 1, 510, 510);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1600 / 6, 1600 / 6);
    tex.anisotropy = 8;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    const asphalt = new THREE.MeshStandardMaterial({ color: 0x5d6266, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1 });
    const road = (w, d, x, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), asphalt); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.01, z); m.receiveShadow = true; this.scene.add(m); };
    road(260, 8, 20, 32);
    road(8, 180, -62, -10);
    road(8, 180, 56, -10);
    // lane markings
    const mark = new THREE.MeshBasicMaterial({ color: 0xe8e6df, polygonOffset: true, polygonOffsetFactor: -2 });
    for (let x = -100; x < 150; x += 8) { const m = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 0.18), mark); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.02, 32); this.scene.add(m); }
  }

  scenery() {
    const m = makeMats();
    const S = this.scene;
    this.sceneryMats = new Set();
    this.sceneryMeshes = [];
    const add = (o) => {
      o.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; this.sceneryMats.add(c.material); this.sceneryMeshes.push(c); } });
      S.add(o);
      return o;
    };

    // Main pipe rack along x at z = 0: portal frames every 6 m, two tiers.
    const rack = new THREE.Group();
    const x0 = -60, x1 = 64;
    for (let x = x0; x <= x1; x += 6) {
      for (const z of [-3, 3]) rack.add(box(0.35, 9, 0.35, m.steel, x, 4.5, z));
      rack.add(box(0.3, 0.45, 6.6, m.steel, x, 6, 0));
      rack.add(box(0.3, 0.45, 6.6, m.steel, x, 8.6, 0));
    }
    for (const z of [-3, 3]) for (const y of [6.3, 8.9]) rack.add(box(x1 - x0, 0.25, 0.2, m.steel, (x0 + x1) / 2, y, z));
    const lines = [
      ['hydrocarbon', 0.32, -2.2], ['hydrocarbon', 0.22, -1.4], ['steam', 0.28, -0.6], ['water', 0.36, 0.3],
      ['water', 0.24, 1.15], ['gas', 0.3, 1.9], ['air', 0.12, 2.6]
    ];
    const pipeMats = {};
    for (const [svc, r, z] of lines) {
      const mat = (pipeMats[svc] ||= new THREE.MeshStandardMaterial({ color: SERVICES[svc], metalness: 0.35, roughness: 0.5 }));
      pipe([[x0 - 2, 6.25 + r, z], [x1 + 2, 6.25 + r, z]], r, mat, rack);
    }
    pipeMats.fire = new THREE.MeshStandardMaterial({ color: SERVICES.fire, metalness: 0.3, roughness: 0.55 });
    pipe([[x0 - 2, 9.1, -1.5], [x1 + 2, 9.1, -1.5]], 0.25, pipeMats.fire, rack);
    rack.add(box(x1 - x0 + 4, 0.12, 1.4, m.dark, (x0 + x1) / 2, 8.95, 1.6));    // cable tray
    this.rack = add(rack);

    // Drops from the rack to each unit.
    const runs = [
      ['hydrocarbon', 0.22, [[-34, 6.5, -2.2], [-34, 6.5, -12], [-34, 2.2, -12], [-34, 2.2, -17]]],
      ['hydrocarbon', 0.18, [[-14, 6.4, 1.4], [-14, 6.4, 9], [-17, 6.4, 9], [-17, 3, 9], [-17, 3, 14]]],
      ['water', 0.18, [[-11, 6.6, 0.3], [-11, 6.6, 7], [-11, 3.8, 7], [-11, 3.8, 14]]],
      ['steam', 0.14, [[6, 6.5, -0.6], [6, 6.5, 9], [9, 6.5, 9], [9, 4, 9], [9, 4, 14]]],
      ['hydrocarbon', 0.2, [[28, 6.4, -2.2], [28, 6.4, 8], [24.5, 6.4, 8], [24.5, 5.6, 8], [24.5, 5.6, 15]]],
      ['hydrocarbon', 0.16, [[-20, 6.4, -2.2], [-20, 6.4, -6], [-20.8, 6.4, -6], [-20.8, 1.2, -6], [-20.8, 1.2, -9.4]]],
      ['gas', 0.26, [[12, 6.6, 1.9], [12, 6.6, -6], [10.2, 6.6, -6], [10.2, 3.2, -6], [10.2, 3.2, -14]]],
      ['hydrocarbon', 0.2, [[-60, 6.4, -2.2], [-66, 6.4, -2.2], [-66, 1, -2.2], [-66, 1, 14], [-82, 1, 14]]]
    ];
    this.runs = runs.map(([svc, r, pts]) => add(pipe(pts, r, pipeMats[svc])));
    this.pipeMats = pipeMats;

    // Tank bund wall around the tank farm.
    const T = LAYOUT.tank;
    for (const [w, d, x, z] of [[66, 0.5, 0, -82], [66, 0.5, 0, 34], [0.5, 116, -33, -24], [0.5, 116, 33, -24]])
      add(box(w, 1.3, d, m.concrete, T.x + x, 0.65, T.z + z));

    // Second tank in the farm (scenery), and a sphere for LPG.
    const t2 = new THREE.Group();
    t2.add(cyl(14, 14, m.white, { seg: 96 }).translateY(7.4));
    t2.add(cyl(14.4, 0.6, m.concrete, { seg: 96 }).translateY(0.3));
    t2.position.set(T.x, 0, T.z - 50);
    add(t2);
    const sph = new THREE.Group();
    sph.add(new THREE.Mesh(new THREE.SphereGeometry(7, 48, 32), m.white).translateY(10));
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; sph.add(box(0.5, 10, 0.5, m.steel, Math.cos(a) * 6.6, 5, Math.sin(a) * 6.6)); }
    sph.position.set(62, 0, -40);
    add(sph);

    // Control building and substation.
    add(box(26, 6, 14, new THREE.MeshStandardMaterial({ color: 0xd8d6cf, roughness: 0.8 }), -40, 3, 48));
    add(box(26.4, 0.6, 14.4, m.paint, -40, 6.3, 48));
    const glass = new THREE.MeshStandardMaterial({ color: 0x46596a, metalness: 0.6, roughness: 0.2 });
    for (let i = 0; i < 7; i++) add(box(2.2, 1.4, 0.1, glass, -51 + i * 3.6, 3.6, 40.95));
    add(box(12, 4, 8, m.paint, -8, 2, 50));

    // Flare stack with a live flame: the one thing that is always moving.
    const flare = new THREE.Group();
    flare.add(cyl(0.7, 60, m.paint, { seg: 24 }).translateY(30));
    for (let y = 6; y < 58; y += 6) flare.add(box(5, 0.25, 0.25, m.steel, 0, y, 0).rotateY((y / 6) * 1.1));
    for (const a of [0, TAU / 3, (2 * TAU) / 3]) {
      const guy = pipe([[0, 50, 0], [Math.cos(a) * 34, 0, Math.sin(a) * 34]], 0.04, m.dark);
      flare.add(guy);
    }
    flare.position.set(-34, 0, -100);
    add(flare);
    const fc = document.createElement('canvas'); fc.width = fc.height = 128;
    const fg = fc.getContext('2d');
    const grd = fg.createRadialGradient(64, 80, 4, 64, 70, 60);
    grd.addColorStop(0, 'rgba(255,248,220,1)'); grd.addColorStop(0.3, 'rgba(255,180,60,0.9)'); grd.addColorStop(0.7, 'rgba(230,90,30,0.35)'); grd.addColorStop(1, 'rgba(200,60,20,0)');
    fg.fillStyle = grd; fg.fillRect(0, 0, 128, 128);
    const ftex = new THREE.CanvasTexture(fc); ftex.colorSpace = THREE.SRGBColorSpace;
    this.flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: ftex, transparent: true, depthWrite: false, fog: false }));
    this.flame.position.set(-34, 64, -100);
    this.flame.scale.set(6, 10, 1);
    S.add(this.flame);

    // Light poles.
    for (const [x, z] of [[-48, 24], [-6, 24], [36, 24], [-48, -32], [-6, -32], [36, -32]]) {
      const p = new THREE.Group();
      p.add(cyl(0.12, 12, m.steel, { seg: 8 }).translateY(6));
      p.add(box(1.4, 0.25, 0.5, m.dark, 0.5, 12, 0));
      p.position.set(x, 0, z);
      add(p);
    }

    // Compressor shelter roof (open-sided).
    const C = LAYOUT.compressor;  // shelter over the machine
    const shelter = new THREE.Group();
    for (const [x, z] of [[-6, -6.5], [12, -6.5], [-6, 6.5], [12, 6.5]]) shelter.add(box(0.4, 11, 0.4, m.steel, x, 5.5, z));
    const roof = box(19, 0.25, 14, m.paint, 3, 11.1, 0);
    shelter.add(roof);
    shelter.position.set(C.x, 0, C.z);
    add(shelter);
  }

  // ---------------------------------------------------------------- units
  setUnit(type, spec, results) {
    const old = this.units[type];
    const explode = old ? old.explodeValue : 0;
    const u = BUILDERS[type](spec, results);
    const L = LAYOUT[type];
    u.group.position.set(L.x, 0, L.z);
    u.group.rotation.y = L.ry;
    this.scene.add(u.group);
    if (old) {
      this.scene.remove(old.group);
      if (old.label) u.label = old.label, old.label.removeFromParent();
      old.dispose();
    }
    if (!u.label) u.label = this.makeLabel(type);
    u.label.position.set(0, u.top, 0);
    u.group.add(u.label);
    u.explode(explode);
    this.units[type] = u;
    this.applyLook();
    return u;
  }

  makeLabel(type) {
    const el = document.createElement('button');
    el.className = 'tag';
    el.type = 'button';
    el.dataset.type = type;
    el.addEventListener('click', (e) => { e.stopPropagation(); this.emit('select', type); });
    el.addEventListener('pointerenter', () => this.setHover(type));
    el.addEventListener('pointerleave', () => this.setHover(null));
    const obj = new CSS2DObject(el);
    obj.center.set(0.5, 1);
    return obj;
  }

  setHover(type) {
    if (this.hovered === type) return;
    this.hovered = type;
    this.renderer.domElement.style.cursor = type ? 'pointer' : '';
    this.applyLook();
    this.emit('hover', type);
  }

  // Selected unit wears the accent edge; others fade when isolating.
  applyLook() {
    const fadeScene = !!this.selected && this.ghost;
    if (this.sceneryFaded !== fadeScene) {
      this.sceneryFaded = fadeScene;
      for (const mat of this.sceneryMats) {
        mat.userData.baseOpacity ??= mat.opacity;
        mat.transparent = fadeScene;
        mat.opacity = fadeScene ? 0.18 : mat.userData.baseOpacity;
        mat.depthWrite = !fadeScene;
        mat.needsUpdate = true;
      }
      for (const m of this.sceneryMeshes) m.castShadow = !fadeScene;
    }
    for (const [type, u] of Object.entries(this.units)) {
      const isSel = type === this.selected;
      const faded = this.selected && !isSel && this.ghost;
      const hot = type === this.hovered && !isSel;
      for (const mat of u.allMaterials()) {
        mat.userData.baseOpacity ??= mat.opacity;
        mat.userData.baseTransparent ??= mat.transparent;
        mat.transparent = faded || mat.userData.baseTransparent;
        mat.opacity = faded ? 0.12 * mat.userData.baseOpacity : mat.userData.baseOpacity;
        mat.depthWrite = !faded && !(mat.userData.baseTransparent);
        mat.emissive?.copy(hot ? ACCENT : new THREE.Color(0)).multiplyScalar(hot ? 0.18 : 0);
        mat.clippingPlanes = isSel && this.cut ? [this.clipPlane()] : null;
        mat.needsUpdate = true;
      }
      u.group.traverse((o) => { if (o.isMesh) o.castShadow = !faded; });
      if (u.label) u.label.element.classList.toggle('is-selected', isSel), u.label.element.classList.toggle('is-faded', !!faded);
    }
  }

  clipPlane() {
    // Cut the selected unit along a vertical plane through its centre, removing the half nearest the camera.
    const u = this.units[this.selected];
    const c = u.focus.clone().applyMatrix4(u.group.matrixWorld);
    const dir = c.clone().sub(this.camera.position).setY(0).normalize();
    this._plane ||= new THREE.Plane();
    return this._plane.setFromNormalAndCoplanarPoint(dir, c);
  }

  select(type, { fly = true } = {}) {
    this.selected = type;
    this.applyLook();
    if (type && fly) this.frameUnit(type);
    if (!type && fly) this.flyTo(new THREE.Vector3(62, 34, 78), new THREE.Vector3(-4, 7, -4), 1.6);
  }

  frameUnit(type, dist = 1) {
    const u = this.units[type];
    if (!u) return;
    u.group.updateMatrixWorld(true);
    const target = u.focus.clone().applyMatrix4(u.group.matrixWorld);
    let dir = this.camera.position.clone().sub(target).setY(0);
    if (dir.lengthSq() < 1) dir.set(1, 0, 1);
    dir.normalize();
    // Prefer a 3/4 view from the south-east so labels and the rack read.
    const pref = new THREE.Vector3(0.6, 0, 0.8);
    dir.lerp(pref, 0.5).normalize();
    const b = this.insets?.[2] || 0;
    const aspect = (this.container.clientWidth * this.visibleFraction()) / Math.max(1, (this.container.clientHeight || 1) - b);
    const hFrac = Math.max(0.3, 1 - b / (this.container.clientHeight || 1));
    const r = (u.radius * dist * Math.max(1, 1.25 / aspect)) / hFrac;
    const pos = target.clone().addScaledVector(dir, r * 0.85).setY(target.y + r * 0.55);
    this.flyTo(pos, target, 1.4);
  }

  flyTo(pos, target, seconds = 1.4) {
    if (this.mode === 'walk') return;
    if (this.reducedMotion) {
      this.camera.position.copy(pos); this.controls.target.copy(target); this.controls.update(); return;
    }
    this.flight = { p0: this.camera.position.clone(), t0: this.controls.target.clone(), p1: pos, t1: target, start: performance.now(), dur: seconds };
  }

  setExplode(type, e) { this.units[type]?.explode(e); }
  setGhost(v) { this.ghost = v; this.applyLook(); }
  setCut(v) { this.cut = v; this.applyLook(); }

  setMode(mode) {
    if (mode === this.mode) return;
    this.mode = mode;
    if (mode === 'walk') {
      this.flight = null;
      const t = this.controls.target.clone();
      this.controls.enabled = false;
      this.camera.position.set(t.x + 14, 1.7, t.z + 22);
      this.camera.lookAt(t.x, 4, t.z);
      this.walk.lock();
    } else {
      if (this.walk.isLocked) this.walk.unlock();
      this.controls.enabled = true;
      const fwd = new THREE.Vector3(); this.camera.getWorldDirection(fwd);
      this.camera.position.y = Math.max(this.camera.position.y, 8);
      this.controls.target.copy(this.camera.position).addScaledVector(fwd, 30).setY(4);
      this.camera.position.y += 18;
    }
    this.emit('mode', mode);
  }
  lockWalk() { if (this.mode === 'walk') this.walk.lock(); }

  bind() {
    const el = this.renderer.domElement;
    const pick = () => {
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(Object.values(this.units).map((u) => u.group), true);
      for (const h of hits) {
        const u = h.object.userData.unit;
        if (!u) continue;
        if (this.selected && this.ghost && u.type !== this.selected) continue;   // faded units are see-through to clicks
        return u.type;
      }
      return null;
    };
    let down = null;
    el.addEventListener('pointermove', (e) => {
      if (this.mode === 'walk') return;
      const rc = el.getBoundingClientRect();
      this.pointer.set(((e.clientX - rc.left) / rc.width) * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1);
      this.setHover(pick());
    });
    el.addEventListener('pointerleave', () => this.setHover(null));
    el.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; this.emit('interact'); });
    el.addEventListener('wheel', () => this.emit('interact'), { passive: true });
    el.addEventListener('click', (e) => {
      if (this.mode === 'walk') {
        if (!this.walk.isLocked) { this.walk.lock(); return; }
        this.pointer.set(0, 0);
        const t = pick();
        if (t) { this.walk.unlock(); this.emit('select', t); }
        return;
      }
      if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;     // it was a drag
      const t = pick();
      if (t) this.emit('select', t);
      else if (this.selected) this.emit('deselect');
    });
    window.addEventListener('keydown', (e) => { if (!e.target.closest?.('input, textarea, select')) this.keys.add(e.code); });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  // Panels cover the sides of the canvas; shift the projection so the
  // framed unit sits in the middle of what is actually visible.
  setInsets(left, right, bottom = 0) {
    this.insets = [left, right, bottom];
    this.resize();
  }

  resize() {
    const w = this.container.clientWidth, h = this.container.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h);
    this.labels.setSize(w, h);
    this.camera.aspect = w / h;
    const [l, r, b] = this.insets || [0, 0, 0];
    if (l || r || b) this.camera.setViewOffset(w, h, -(l - r) / 2, b / 2, w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }

  visibleFraction() {
    const w = this.container.clientWidth || 1;
    const [l, r] = this.insets || [0, 0];
    return Math.max(0.35, (w - l - r) / w);
  }

  intro() {
    if (this.reducedMotion) {
      this.camera.position.set(62, 34, 78);
      this.controls.target.set(-4, 7, -4);
      return;
    }
    this.camera.position.set(260, 190, 300);
    this.flyTo(new THREE.Vector3(62, 34, 78), new THREE.Vector3(-4, 7, -4), 4.2);
  }

  frame() {
    this.timer.update();
    const dt = Math.min(this.timer.getDelta(), 0.05);
    const t = this.timer.getElapsed();
    if (this.flight) {
      const f = this.flight;
      f.k = Math.min(1, (performance.now() - f.start) / (f.dur * 1000));   // wall clock, so slow GPUs still land on time
      const e = f.dur > 3 ? 1 - Math.pow(1 - f.k, 4) : ease(f.k);
      this.camera.position.lerpVectors(f.p0, f.p1, e);
      this.controls.target.lerpVectors(f.t0, f.t1, e);
      if (f.k >= 1) this.flight = null;
    }
    if (this.mode === 'walk') {
      const v = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 16 : 6) * dt;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) this.walk.moveForward(v);
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) this.walk.moveForward(-v);
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) this.walk.moveRight(v);
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) this.walk.moveRight(-v);
      this.camera.position.y = 1.7;
    } else {
      this.controls.update();
    }
    if (this.autoOrbit && !this.flight && this.mode === 'orbit') {
      const tg = this.controls.target, p = this.camera.position;
      const a = this.autoOrbit * dt;
      const dx = p.x - tg.x, dz = p.z - tg.z;
      p.x = tg.x + dx * Math.cos(a) - dz * Math.sin(a);
      p.z = tg.z + dx * Math.sin(a) + dz * Math.cos(a);
    }
    for (const u of Object.values(this.units)) u.tick(dt, this.reducedMotion ? 0 : 1);
    if (this.cut && this.selected) this.clipPlane();
    if (this.flame) {
      const f = 1 + 0.12 * Math.sin(t * 9.1) + 0.08 * Math.sin(t * 23.7);
      this.flame.scale.set(6 * (2 - f) * 0.9, 10 * f, 1);
    }
    this.renderer.render(this.scene, this.camera);
    this.labels.render(this.scene, this.camera);
  }
}
