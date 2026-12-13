// The journey: a scroll-driven story set in the real plant. Column C-101 is
// closed up in the fabrication shed, carried across site on a self-propelled
// trailer, tandem-lifted onto its foundation and hooked up, and the plant
// starts at dawn. Scroll position is the only clock: p runs 0 → 1.
import * as THREE from 'three';
import { Plant } from './scene.js';
import { BUILDERS, LAYOUT } from './equipment/index.js';
import { makeMats, box, cyl, ease, clamp01 } from './equipment/kit.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (p, a, b) => clamp01((p - a) / (b - a));
const smooth = (x) => x * x * (3 - 2 * x);

// Chapter windows on the scroll progress.
export const CHAPTERS = [
  ['night', 0, 0.12],
  ['build', 0.12, 0.32],
  ['haul', 0.32, 0.54],
  ['lift', 0.54, 0.8],
  ['hook', 0.8, 0.9],
  ['start', 0.9, 1]
];
const at = (name) => CHAPTERS.find((c) => c[0] === name);

const CRANE_YELLOW = 0xf2b705;
const SKY = [
  [0, 0x0c1824], [0.74, 0x101f2d], [0.84, 0x6d6a78], [0.9, 0xd39d7c], [0.98, 0xdce1e3]
].map(([p, c]) => [p, new THREE.Color(c)]);

// Column geometry, from the column builder: skirt bottom at local y 0.6,
// about 41.6 m from skirt to overhead nozzle; centre of gravity near mid-shell.
const LUG_TOP = 37, LUG_TAIL = 2;
const COL = LAYOUT.column;
const O_FINAL = V(COL.x, 0, COL.z);
const O_LYING = V(COL.x - 1.4, 3.9, COL.z);      // base just west of the foundation
const CENTRE_OFF = 20.4;                          // origin → middle of the lying column
const YARD = V(125, 0, 44);                       // centre of the shed
const AXIS_Y = 3.6;                               // column axis on the turning rolls

// Trailer route (centre of the deck): out of the shed, west along the main
// road, then crab north to the lay-down spot beside the foundation.
const ROUTE = [V(125, 0, 44), V(125, 0, 32), V(O_LYING.x - CENTRE_OFF, 0, 32), V(O_LYING.x - CENTRE_OFF, 0, COL.z)];
const ROUTE_LEN = ROUTE.slice(1).reduce((s, v, i) => s + v.distanceTo(ROUTE[i]), 0);
function along(t) {
  let d = t * ROUTE_LEN;
  for (let i = 1; i < ROUTE.length; i++) {
    const l = ROUTE[i].distanceTo(ROUTE[i - 1]);
    if (d <= l) return ROUTE[i - 1].clone().lerp(ROUTE[i], d / l);
    d -= l;
  }
  return ROUTE.at(-1).clone();
}

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,240,210,1)'); r.addColorStop(0.25, 'rgba(255,190,110,0.55)'); r.addColorStop(1, 'rgba(255,160,60,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Unit cylinder stretched between two points (ropes, slings).
function strand(radius, mat) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 1, 6, 1, true), mat);
  m.set = (a, b) => {
    const d = b.clone().sub(a), len = d.length();
    m.visible = len > 0.05;
    m.position.copy(a).addScaledVector(d, 0.5);
    m.scale.set(1, Math.max(len, 0.001), 1);
    if (len > 1e-4) m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  };
  return m;
}

// All-terrain crane with a telescopic boom. aim(tip) slews, luffs and extends
// the boom so its head sits exactly at the given point.
function mobileCrane(m, { size = 1, sections = 4 } = {}) {
  const s = size;
  const g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: CRANE_YELLOW, metalness: 0.3, roughness: 0.45 });
  // carrier
  g.add(box(14 * s, 1.6 * s, 3 * s, paint, 0, 1.9 * s, 0));
  g.add(box(2.4 * s, 2 * s, 2.8 * s, m.dark, 7.6 * s, 2.3 * s, 0));
  for (let i = 0; i < 5; i++) for (const z of [-1.3, 1.3]) {
    const w = cyl(0.65 * s, 0.6 * s, m.dark, { seg: 20 }); w.rotation.x = Math.PI / 2;
    w.position.set((-5.4 + i * 2.6) * s, 0.65 * s, z * s); g.add(w);
  }
  for (const x of [-6, 6]) for (const z of [-1, 1]) {                    // outriggers
    g.add(box(0.5 * s, 0.4 * s, 4.2 * s, paint, x * s, 1.4 * s, z * 2.6 * s));
    g.add(box(1.4 * s, 0.25 * s, 1.4 * s, m.steel, x * s, 0.13 * s, z * 4.8 * s));
    g.add(box(0.4 * s, 1.2 * s, 0.4 * s, m.steel, x * s, 0.8 * s, z * 4.8 * s));
  }
  // superstructure
  const upper = new THREE.Group();
  upper.position.y = 2.7 * s;
  upper.add(cyl(1.6 * s, 0.5 * s, m.steel).translateY(0.25 * s));
  upper.add(box(7 * s, 2.2 * s, 3 * s, paint, -1.4 * s, 1.6 * s, 0));
  upper.add(box(2.6 * s, 2.4 * s, 3.2 * s, m.dark, -5.6 * s, 1.7 * s, 0));       // counterweight
  upper.add(box(2 * s, 2 * s, 1.2 * s, m.dark, 1.2 * s, 1.7 * s, 1.9 * s));       // cab
  g.add(upper);
  const boom = new THREE.Group();
  const pivotY = 3.2 * s;
  boom.position.set(0, pivotY, 0);
  upper.add(boom);
  const secs = [];
  for (let i = 0; i < sections; i++) {
    const k = 1 - i * 0.16;
    const sec = box(1, 1.5 * s * k, 1.3 * s * k, i % 2 ? m.white : paint);
    boom.add(sec); secs.push(sec);
  }
  const head = box(1.2 * s, 1.4 * s, 0.9 * s, m.dark);
  boom.add(head);
  g.userData.base = 13 * s;                                               // retracted section length
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const world = V();
  g.aim = (tip) => {
    g.updateMatrixWorld();
    world.set(0, 0, 0).applyMatrix4(g.matrixWorld);
    const d = tip.clone().sub(world.clone().add(V(0, upper.position.y + pivotY, 0)));
    const local = d.clone().applyAxisAngle(V(0, 1, 0), -g.rotation.y);
    upper.rotation.y = Math.atan2(-local.z, local.x);
    const hz = Math.hypot(local.x, local.z);
    boom.rotation.z = Math.atan2(local.y, hz);
    const L = d.length();
    const b = Math.min(g.userData.base, L);
    secs.forEach((sec, i) => {
      sec.scale.x = b;
      sec.position.x = b / 2 + (i / Math.max(1, sections - 1)) * (L - b);
    });
    head.position.x = L;
  };
  return g;
}

// Self-propelled modular transporter: twelve axle lines, power pack, saddles.
function spmt(m) {
  const g = new THREE.Group();
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x39434a, metalness: 0.35, roughness: 0.6 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xd99a1e, metalness: 0.3, roughness: 0.5 });
  const deck = new THREE.Group();
  deck.add(box(26, 0.55, 4.8, deckMat, 0, 1.12, 0));
  deck.add(box(26.1, 0.18, 4.9, yellow, 0, 0.82, 0));
  deck.add(box(2.4, 1.7, 2.6, yellow, 14.3, 1.7, 0));                     // power pack
  for (const x of [-8, 8]) deck.add(box(1.4, 0.7, 3.2, m.steel, x, 1.75, 0));
  g.add(deck);
  for (let i = 0; i < 12; i++) for (const z of [-1.7, 1.7]) {
    const w = cyl(0.42, 0.36, m.dark, { seg: 16 }); w.rotation.x = Math.PI / 2;
    w.position.set(-12 + i * 2.18, 0.42, z); g.add(w);
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.deck = deck;
  return g;
}

// Open fabrication shelter with an overhead travelling crane and turning rolls.
function shed(m) {
  const g = new THREE.Group();
  const frame = new THREE.MeshStandardMaterial({ color: 0x4d5960, metalness: 0.4, roughness: 0.6 });
  for (let x = -25; x <= 25; x += 10) {
    for (const z of [-10, 10]) if (z < 0 || Math.abs(x) === 25) g.add(box(0.5, 16, 0.5, frame, x, 8, z));
    g.add(box(0.4, 0.8, 20.6, frame, x, 16.2, 0));
  }
  g.add(box(52, 0.25, 22, m.paint, 0, 16.75, 0));
  for (const z of [-9.2, 9.2]) g.add(box(51, 0.6, 0.5, frame, 0, 12, z));    // crane runway
  const bridge = new THREE.Group();
  const yel = new THREE.MeshStandardMaterial({ color: CRANE_YELLOW, metalness: 0.3, roughness: 0.45 });
  bridge.add(box(0.9, 1, 19, yel, 0, 12.8, 0));
  bridge.add(box(1.6, 1, 1.8, m.dark, 0, 12, -2));
  bridge.position.x = 6;
  g.add(bridge);
  for (const x of [-17.5, 17.5]) {                                          // turning rolls
    g.add(box(2, 1.2, 3.4, m.dark, x, 0.6, 0));
    for (const z of [-1.0, 1.0]) {
      const w = cyl(0.45, 0.5, m.steel, { seg: 20 }); w.rotation.z = Math.PI / 2;
      w.position.set(x, 1.75, z); g.add(w);
    }
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.bridge = bridge;
  return g;
}

export class Story extends Plant {
  constructor(container, { reducedMotion = false, columnSpec, mass = 44500, shadowSize = 2048 } = {}) {
    super(container, { reducedMotion, shadowSize });
    this.p = 0;
    this.mass = mass;
    this.controls.enabled = false;
    this.labels.domElement.style.display = 'none';
    this.camTarget = V();
    this.camLook = V();
    this.snap = true;
    this.hud = { angle: 0, main: 0, tail: 0 };
    this.build(columnSpec);
  }
  bind() {}            // no pointer picking or walk keys on the journey

  build(spec) {
    const S = this.scene;
    const m = makeMats();
    this.hemi = S.children.find((o) => o.isHemisphereLight);
    this.rack.visible = false;
    this.runs.forEach((r) => (r.visible = false));

    // The column: a pivot at the skirt base so it can lie down and stand up.
    const u = (this.column = BUILDERS.column(spec));
    u.group.children[0].visible = false;                 // its own pad is drawn as the foundation below
    // Lying down, the shell's +x half lifts straight up off the lower half so the trays show.
    u.parts[0].userData.off.set(6.5, 0, 0);
    u.parts[1].userData.off.set(0, 0, 0);
    this.colPivot = new THREE.Group();
    this.colPivot.add(u.group);
    S.add(this.colPivot);
    const pad = box(spec.diameter + 2.4, 0.6, spec.diameter + 2.4, m.concrete, COL.x, 0.3, COL.z);
    pad.receiveShadow = true;
    S.add(pad);
    for (let i = 0; i < 8; i++) {                         // anchor bolts waiting for the skirt
      const a = (i / 8) * Math.PI * 2, r = spec.diameter / 2;
      S.add(cyl(0.05, 0.5, m.steel, { seg: 6 }).translateX(COL.x + Math.cos(a) * r).translateY(0.85).translateZ(COL.z + Math.sin(a) * r));
    }

    this.shed = shed(m);
    this.shed.position.copy(YARD);
    S.add(this.shed);
    this.trailer = spmt(m);
    S.add(this.trailer);

    this.main = mobileCrane(m, { size: 1.15, sections: 5 });
    this.main.position.set(-56, 0, -46);
    this.main.rotation.y = 0.5;
    this.tail = mobileCrane(m, { size: 0.8, sections: 3 });
    this.tail.position.set(-20, 0, -34);
    this.tail.rotation.y = -0.4;
    S.add(this.main, this.tail);

    const ropeMat = new THREE.MeshStandardMaterial({ color: 0x1d2328, roughness: 0.7 });
    const blockMat = new THREE.MeshStandardMaterial({ color: CRANE_YELLOW, roughness: 0.5 });
    const rig = () => {
      const r = { rope: strand(0.07, ropeMat), sling: strand(0.05, ropeMat), block: box(0.9, 1.3, 0.7, blockMat) };
      r.block.castShadow = true;
      S.add(r.rope, r.sling, r.block);
      return r;
    };
    this.mainRig = rig();
    this.tailRig = rig();

    // Night lighting: sodium floods in the yard and the lift area, one riding on the trailer.
    const flood = (x, y, z, i = 1) => { const l = new THREE.PointLight(0xffa64d, 0, 0, 2); l.position.set(x, y, z); l.userData.k = i; S.add(l); return l; };
    this.floods = [
      flood(110, 15, 50, 1), flood(140, 15, 50, 1),
      flood(-46, 26, -4, 1.6), flood(-18, 24, -30, 1.2),
      flood(14, 18, 8, 1), flood(24, 18, -26, 0.8)
    ];
    for (const f of this.floods.slice(2)) {                // lighting towers under the site floods
      const { x, y, z } = f.position;
      S.add(cyl(0.22, y, m.steel, { seg: 8 }).translateX(x).translateY(y / 2).translateZ(z));
      S.add(box(2.2, 0.9, 0.5, m.dark, x, y + 0.2, z));
    }
    this.trailerLight = new THREE.PointLight(0xffc98a, 0, 0, 2);
    this.trailerLight.position.set(0, 9, 6);
    this.trailer.add(this.trailerLight);
    const glowMat = new THREE.SpriteMaterial({ map: glowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    this.glows = [];
    const glow = (x, y, z, sc = 3) => { const sp = new THREE.Sprite(glowMat); sp.position.set(x, y, z); sp.scale.setScalar(sc); S.add(sp); this.glows.push(sp); };
    for (const l of this.floods) glow(l.position.x, l.position.y, l.position.z, 4);
    for (const [x, z] of [[-48, 24], [-6, 24], [36, 24], [-48, -32], [-6, -32], [36, -32]]) glow(x + 0.9, 11.8, z, 2.4);
    this.glowMat = glowMat;

    // Welding arc: a flickering blue-white light and a shower of sparks at the seam.
    this.arc = new THREE.PointLight(0xcfe2ff, 0, 30, 2);
    S.add(this.arc);
    const N = 90;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    this.sparks = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffd08a, size: 0.14, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.sparkState = Array.from({ length: N }, () => ({ p: V(), v: V(), life: 0 }));
    S.add(this.sparks);

    this.update(0);
  }

  // ------------------------------------------------------------ state for p
  update(p) {
    this.p = p;
    const [, b0, b1] = at('build'), [, h0, h1] = at('haul'), [, l0, l1] = at('lift'), [, q0, q1] = at('hook');
    const b = seg(p, b0, b1), h = seg(p, h0, h1), l = seg(p, l0, l1), hk = seg(p, q0, q1);
    const u = this.column;

    // Fabrication: the column arrives taken apart and closes up; then it turns on the rolls.
    u.explode(1 - ease(seg(b, 0.05, 0.7)));
    u.group.rotation.y = (this.reducedMotion ? 0 : seg(b, 0.7, 1) * Math.PI * 0.6);

    // Trailer: drives in under the column, jacks up, then follows the route.
    const drive = ease(seg(h, 0.18, 1));
    const inK = ease(seg(h, 0, 0.12));
    const jack = smooth(seg(h, 0.12, 0.18)) * 0.3;
    const tp = along(drive);
    if (h <= 0.12) tp.z = lerp(62, 44, inK);
    const exitK = ease(seg(l, 0.2, 0.42));                 // trailer leaves once the column is lifted clear
    tp.z += exitK * 16;
    this.trailer.position.copy(tp);
    this.trailer.deck.position.y = jack * (1 - exitK);
    this.trailer.visible = p > h0 - 0.005;
    this.trailerLight.visible = this.trailer.visible;

    // Column origin and attitude.
    const lyingOnRolls = V(YARD.x + CENTRE_OFF, AXIS_Y, YARD.z);
    const carried = along(drive).add(V(CENTRE_OFF, 3.9, 0));
    if (h <= 0.18) carried.copy(lyingOnRolls).add(V(0, jack, 0));
    const k1 = smooth(seg(l, 0.12, 0.2));
    const k3 = ease(seg(l, 0.3, 0.95));
    const lifted = carried.clone().add(V(0, 1.5 * k1, 0));
    const origin = lifted.lerp(O_FINAL, k3);
    this.colPivot.position.copy(origin);
    this.colPivot.rotation.z = (Math.PI / 2) * (1 - k3);
    this.colPivot.updateMatrixWorld(true);

    // Rigging: hooks come down and latch on, carry the column, then the tail lets go.
    const attach = smooth(seg(l, 0.02, 0.12));
    const release = smooth(seg(l, 0.95, 1));
    const lugTop = this.colPivot.localToWorld(V(0, LUG_TOP, 0));
    const lugTail = this.colPivot.localToWorld(V(0, LUG_TAIL, 0));
    const rigTo = (crane, rig, lug, ropeLen, slack) => {
      const hook = lug.clone().add(V(0, 3 + slack, 0));
      const tip = hook.clone().add(V(0, ropeLen, 0));
      crane.aim(tip);
      rig.block.position.copy(hook).add(V(0, 0.65, 0));
      rig.rope.set(tip, hook.clone().add(V(0, 1.3, 0)));
      rig.sling.set(hook, lug);
      rig.sling.visible = slack < 0.5;
    };
    const idleTop = this.colPivot.localToWorld(V(0, LUG_TOP, 0));
    if (l <= 0) idleTop.copy(O_LYING).add(V(-LUG_TOP, 0, 0));
    const idleTail = l <= 0 ? O_LYING.clone().add(V(-LUG_TAIL, 0, 0)) : lugTail;
    rigTo(this.main, this.mainRig, l <= 0 ? idleTop : lugTop, 9, 7 * (1 - attach));
    rigTo(this.tail, this.tailRig, idleTail, 6, 7 * (1 - attach) + 6 * release);

    // Load readouts for the HUD: share by lug lever arms about the centre of gravity.
    const W = this.mass / 1000;
    const share = (21 - LUG_TAIL) / (LUG_TOP - LUG_TAIL);
    const handover = smooth(seg(k3, 0.75, 1));
    const carry = k1;
    const main = W * lerp(share, 1, handover) * carry;
    this.hud = { angle: 90 * k3, main: main * (1 - release), tail: Math.max(0, W * carry - main) * (1 - release), set: release };

    // Hook-up: the rack runs out from the column, then the drops to each unit.
    const grow = ease(seg(hk, 0, 0.6));
    this.rack.visible = grow > 0.001;
    this.rack.scale.x = Math.max(grow, 0.001);
    this.rack.position.x = COL.x * (1 - grow);
    this.runs.forEach((r, i) => { r.visible = hk > 0.4 + i * 0.07; });

    // Sky: night to dawn to day.
    const dayK = smooth(seg(p, 0.8, 0.98));
    const night = 1 - dayK;
    let c = SKY[0][1].clone();
    for (let i = 1; i < SKY.length; i++) if (p >= SKY[i - 1][0]) c = SKY[i - 1][1].clone().lerp(SKY[i][1], seg(p, SKY[i - 1][0], SKY[i][0]));
    this.scene.background.copy(c);
    this.scene.fog.color.copy(c);
    this.scene.fog.near = lerp(60, 180, dayK);
    this.scene.fog.far = lerp(420, 520, dayK);
    const dawn = Math.sin(Math.PI * seg(p, 0.8, 1));
    this.sun.color.setHex(0x9fb4d6).lerp(new THREE.Color(0xffa070), dawn).lerp(new THREE.Color(0xfff1de), smooth(seg(p, 0.92, 1)));
    this.sun.intensity = lerp(0.35, 2.4, dayK);
    this.hemi.intensity = lerp(0.14, 0.7, dayK);
    this.scene.environmentIntensity = lerp(0.07, 0.55, dayK);
    this.renderer.toneMappingExposure = lerp(1.15, 0.92, dayK);
    for (const f of this.floods) f.intensity = 1600 * f.userData.k * night;
    this.trailerLight.intensity = 700 * night;
    this.glowMat.opacity = night;
    this.flameBoost = lerp(1, 1.5, smooth(seg(p, 0.9, 0.97)));

    this.welding = b > 0.15 && b < 0.95 && !this.reducedMotion;
    this.cameraFor(p);
  }

  // ------------------------------------------------------------ camera
  cameraFor(p) {
    const tp = this.trailer.position;
    const shots = {
      night: (t) => [V(lerp(205, 175, t), lerp(115, 42, t), lerp(235, 128, t)), V(lerp(30, 122, t), lerp(0, 5, t), lerp(10, 44, t))],
      build: (t) => [V(lerp(150, 112, t), lerp(18, 10, t), lerp(96, 76, t)), V(lerp(125, 127, t), 4, 44)],
      haul: (t) => {
        const off = V(lerp(12, 28, smooth(seg(t, 0, 0.4))), lerp(10, 16, t), lerp(28, 34, t));
        return [tp.clone().add(off), tp.clone().add(V(0, 4, 0))];
      },
      lift: (t) => {
        const a = lerp(0.95, 0.35, t), r = lerp(70, 84, t);
        const C = V(-42, 0, -26);
        const mid = this.colPivot.localToWorld(V(0, 18, 0));
        return [V(C.x + Math.sin(a) * r, lerp(20, 34, t), C.z + Math.cos(a) * r), V(-40, lerp(12, 20, t), -24).lerp(mid, 0.6)];
      },
      hook: (t) => [V(lerp(40, 30, t), lerp(120, 150, t), lerp(120, 100, t)), V(-10, 0, -4)],
      start: (t) => [V(lerp(30, 62, t), lerp(150, 34, ease(t)), lerp(100, 78, t)), V(lerp(-10, -4, t), lerp(0, 7, t), -4)]
    };
    const i = CHAPTERS.findIndex(([, a, b]) => p < b) ?? CHAPTERS.length - 1;
    const [name, a, b] = CHAPTERS[i < 0 ? CHAPTERS.length - 1 : i];
    const t = seg(p, a, b);
    let [pos, look] = shots[name](t);
    if (i > 0 && name !== 'haul' && name !== 'start') {
      const [pp, pl] = shots[CHAPTERS[i - 1][0]](1);
      const k = smooth(seg(t, 0, 0.25));
      pos = pp.lerp(pos, k); look = pl.lerp(look, k);
    }
    if (name === 'haul') {                                   // ease from the shed shot onto the trailer
      const [pp, pl] = shots.build(1);
      const k = smooth(seg(t, 0, 0.2));
      pos = pp.lerp(pos, k); look = pl.lerp(look, k);
    }
    this.camTarget.copy(pos);
    this.camLook.copy(look);
  }

  resize() {
    super.resize();
    const w = this.container.clientWidth, h = this.container.clientHeight;
    if (!w || !h) return;
    this.camera.fov = w / h < 0.8 ? 58 : 42;                 // portrait screens need a wider lens
    this.camera.updateProjectionMatrix();
  }

  frame() {
    this.timer.update();
    const dt = Math.min(this.timer.getDelta(), 0.05);
    const t = this.timer.getElapsed();
    const k = this.snap || this.reducedMotion ? 1 : 1 - Math.exp(-dt * 7);
    this.snap = false;
    this.camera.position.lerp(this.camTarget, k);
    this.look = (this.look || this.camLook.clone()).lerp(this.camLook, k);
    this.camera.lookAt(this.look);

    if (this.flame) {
      const f = 1 + 0.12 * Math.sin(t * 9.1) + 0.08 * Math.sin(t * 23.7);
      const s = this.flameBoost || 1;
      this.flame.scale.set(6 * (2 - f) * 0.9 * s, 10 * f * s, 1);
    }
    this.weld(dt, t);
    for (const u of Object.values(this.units)) u.tick(dt, this.reducedMotion ? 0 : 1);
    this.renderer.render(this.scene, this.camera);
  }

  weld(dt, t) {
    const on = this.welding;
    this.sparks.visible = on;
    this.arc.intensity = on ? 120 + 260 * Math.abs(Math.sin(t * 37) * Math.sin(t * 13.3)) : 0;
    if (!on) return;
    const seam = this.colPivot.localToWorld(V(0, 18, 0));
    seam.z += 1.7; seam.y += 0.4;
    this.arc.position.copy(seam).add(V(0, 0.6, 0.6));
    const pos = this.sparks.geometry.attributes.position;
    this.sparkState.forEach((s, i) => {
      s.life -= dt;
      if (s.life <= 0) {
        s.p.copy(seam);
        s.v.set((Math.random() - 0.5) * 4, Math.random() * 3 + 0.5, Math.random() * 3);
        s.life = 0.3 + Math.random() * 0.6;
      }
      s.v.y -= 9.8 * dt;
      s.p.addScaledVector(s.v, dt);
      if (s.p.y < 0.05) { s.p.y = 0.05; s.v.y *= -0.3; s.v.x *= 0.6; s.v.z *= 0.6; }
      pos.setXYZ(i, s.p.x, s.p.y, s.p.z);
    });
    pos.needsUpdate = true;
  }
}
