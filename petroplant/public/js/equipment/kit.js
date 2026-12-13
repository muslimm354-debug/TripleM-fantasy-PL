// Shared building blocks for the parametric equipment models.
// Units are metres; y is up. Every model is built from the same spec the
// datasheet uses, so what you see is what you are pricing.
import * as THREE from 'three';

export const TAU = Math.PI * 2;
export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);   // state-to-state

const std = (o) => new THREE.MeshStandardMaterial(o);

export function makeMats() {
  return {
    clad: std({ color: 0xc9ced2, metalness: 0.55, roughness: 0.45, side: THREE.DoubleSide }),   // aluminium insulation jacketing
    white: std({ color: 0xe3e5e1, metalness: 0.1, roughness: 0.6, side: THREE.DoubleSide }),    // tank paint
    paint: std({ color: 0x8f989e, metalness: 0.3, roughness: 0.55, side: THREE.DoubleSide }),
    steel: std({ color: 0x5a666f, metalness: 0.45, roughness: 0.5 }),
    dark: std({ color: 0x2d363c, metalness: 0.4, roughness: 0.6 }),
    inner: std({ color: 0xb3bbc0, metalness: 0.7, roughness: 0.35, side: THREE.DoubleSide }),
    rail: std({ color: 0x6b7c67, metalness: 0.25, roughness: 0.6 }),
    concrete: std({ color: 0xa9aba5, roughness: 0.95 }),
    motor: std({ color: 0x2f5a74, metalness: 0.35, roughness: 0.45 }),
    rotor: std({ color: 0x9aa3a8, metalness: 0.8, roughness: 0.3 }),
    mesh: std({ color: 0x4a5257, metalness: 0.5, roughness: 0.8, transparent: true, opacity: 0.85 }),
    water: new THREE.MeshPhysicalMaterial({ color: 0x3f7f86, roughness: 0.15, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
    oil: new THREE.MeshPhysicalMaterial({ color: 0x8a5a1c, roughness: 0.2, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }),
    liquid: new THREE.MeshPhysicalMaterial({ color: 0x5d8c7a, roughness: 0.15, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false })
  };
}

export class Unit {
  constructor(type) {
    this.type = type;
    this.group = new THREE.Group();
    this.group.userData.unit = this;
    this.mats = makeMats();
    this.parts = [];
    this.spinners = [];
    this.top = 5;
    this.explodeValue = 0;
  }
  // Register a part that moves when the unit is taken apart.
  part(obj, offset = [0, 0, 0], delay = 0, parent = this.group) {
    parent.add(obj);
    obj.userData.base = obj.position.clone();
    obj.userData.off = new THREE.Vector3(...offset);
    obj.userData.delay = delay;
    this.parts.push(obj);
    return obj;
  }
  add(obj, parent = this.group) { parent.add(obj); return obj; }
  spin(obj, axis, radPerSec) { this.spinners.push({ obj, axis, speed: radPerSec }); return obj; }
  explode(e) {
    this.explodeValue = e;
    for (const p of this.parts) {
      const d = p.userData.delay;
      const k = ease(clamp01((e - d) / (1 - d)));
      p.position.copy(p.userData.base).addScaledVector(p.userData.off, k);
    }
  }
  tick(dt, speed = 1) {
    for (const s of this.spinners) s.obj.rotation[s.axis] += s.speed * dt * speed;
  }
  finish() {
    this.group.traverse((o) => {
      if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.userData.unit = this; }
    });
    return this;
  }
  allMaterials() { return Object.values(this.mats); }
  dispose() {
    this.group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
    for (const m of this.allMaterials()) m.dispose();
  }
}

// ---------------------------------------------------------------- geometry helpers
export function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}

export const box = (w, h, d, mat, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z);

// Vertical cylinder centred on its mid-height.
export function cyl(r, h, mat, { seg = 48, open = false, start = 0, len = TAU, rTop = r } = {}) {
  return mesh(new THREE.CylinderGeometry(rTop, r, h, seg, 1, open, start, len), mat);
}

// Horizontal cylinder along x.
export function hcyl(r, l, mat, opts = {}) {
  const geo = new THREE.CylinderGeometry(opts.rTop ?? r, r, l, opts.seg ?? 48, 1, opts.open ?? false, opts.start ?? 0, opts.len ?? TAU);
  geo.rotateZ(-Math.PI / 2);
  return mesh(geo, mat);
}

// 2:1 ellipsoidal head as a lathe, opening downward (up=true) or upward.
export function ellHead(R, mat, { up = true, start = 0, len = TAU, ratio = 0.5 } = {}) {
  const pts = [];
  for (let i = 0; i <= 20; i++) {
    const a = (i / 20) * (Math.PI / 2);
    pts.push(new THREE.Vector2(Math.max(0.0001, R * Math.cos(a)), R * ratio * Math.sin(a) * (up ? 1 : -1)));
  }
  if (!up) pts.reverse();
  return mesh(new THREE.LatheGeometry(pts, 48, start, len), mat);
}

// Pipe through a list of points with ball elbows.
export function pipe(points, r, mat, group) {
  const g = group || new THREE.Group();
  const v = points.map((p) => new THREE.Vector3(...p));
  for (let i = 0; i < v.length - 1; i++) {
    const a = v[i], b = v[i + 1];
    const len = a.distanceTo(b);
    if (len < 1e-3) continue;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 16, 1, true), mat);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    g.add(m);
    if (i > 0) g.add(mesh(new THREE.SphereGeometry(r, 16, 10), mat, a.x, a.y, a.z));
  }
  return g;
}

// Flanged nozzle pointing along a direction from a point.
export function nozzle(r, len, mat, at, dir) {
  const g = new THREE.Group();
  const d = new THREE.Vector3(...dir).normalize();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 20), mat);
  body.position.y = len / 2;
  const flange = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.7, r * 1.7, Math.max(0.03, r * 0.35), 24), mat);
  flange.position.y = len;
  g.add(body, flange);
  g.position.set(...at);
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
  return g;
}

// Circular platform segment with handrail, around a vertical shell of radius R.
export function ringPlatform(R, y, mat, railMat, { width = 1.1, start = 0, len = Math.PI * 1.2 } = {}) {
  const g = new THREE.Group();
  const deck = new THREE.Mesh(new THREE.RingGeometry(R + 0.15, R + width, 40, 1, start, len), mat);
  deck.rotation.x = -Math.PI / 2;
  deck.position.y = y;
  deck.material = mat;
  g.add(deck);
  const posts = Math.max(3, Math.round((len * (R + width)) / 1.6));
  const postGeo = new THREE.CylinderGeometry(0.025, 0.025, 1.1, 6);
  for (let i = 0; i <= posts; i++) {
    const a = start + (len * i) / posts;
    // RingGeometry's angle runs in its xy plane; after rotating -90° about x, its +y becomes -z.
    const x = Math.cos(a) * (R + width - 0.05), z = -Math.sin(a) * (R + width - 0.05);
    g.add(mesh(postGeo, railMat, x, y + 0.55, z));
  }
  for (const h of [0.55, 1.1]) {
    const rail = new THREE.Mesh(new THREE.TorusGeometry(R + width - 0.05, 0.025, 6, 48, len), railMat);
    rail.rotation.x = -Math.PI / 2;
    rail.rotation.z = start;
    rail.position.y = y + h;
    g.add(rail);
  }
  return g;
}

// Caged ladder up the side of a vertical shell at angle a.
export function ladder(R, y0, y1, a, mat) {
  const g = new THREE.Group();
  const h = y1 - y0, r = R + 0.45;
  const cx = Math.sin(a) * r, cz = Math.cos(a) * r;
  const side = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(0.22);
  for (const s of [-1, 1]) g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, h, 6), mat, cx + side.x * s, y0 + h / 2, cz + side.z * s));
  const n = Math.floor(h / 0.3);
  const rung = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.015, 0.015, 0.44, 5), mat, n);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), side.clone().normalize());
  for (let i = 0; i < n; i++) rung.setMatrixAt(i, m4.compose(new THREE.Vector3(cx, y0 + 0.3 + i * 0.3, cz), q, new THREE.Vector3(1, 1, 1)));
  g.add(rung);
  const hoops = Math.floor((h - 2.4) / 0.9);
  const hoopGeo = new THREE.TorusGeometry(0.38, 0.015, 4, 16, Math.PI);
  for (let i = 0; i < hoops; i++) {
    const hp = new THREE.Mesh(hoopGeo, mat);
    hp.position.set(Math.sin(a) * (r + 0.05), y0 + 2.4 + i * 0.9, Math.cos(a) * (r + 0.05));
    hp.rotation.set(Math.PI / 2, 0, -a + Math.PI / 2);
    g.add(hp);
  }
  return g;
}

// Horizontal-vessel saddle on a concrete pier, at x, for a vessel of radius R whose axis is at height yc.
export function saddle(x, R, yc, mats) {
  const g = new THREE.Group();
  const pierH = yc - R * 0.75;
  g.add(box(0.7, pierH, R * 2.1, mats.concrete, x, pierH / 2, 0));
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.04, R + 0.04, 0.3, 32, 1, true, Math.PI * 0.12, Math.PI * 0.76), mats.steel);
  plate.geometry.rotateZ(-Math.PI / 2);   // after this, theta = π/2 sits at the bottom of the vessel
  plate.position.set(x, yc, 0);
  g.add(plate);
  g.add(box(0.3, 0.12, R * 1.9, mats.steel, x, pierH + 0.06, 0));
  return g;
}

// Circular-segment prism (liquid layers, baffles) for a horizontal cylinder of radius R
// along x, filled between heights y0..y1 measured from the axis.
export function segmentPrism(R, y0, y1, length, mat) {
  const shape = new THREE.Shape();
  const n = 24, pts = [];
  for (let i = 0; i <= n; i++) { const y = y0 + (y1 - y0) * (i / n); pts.push([Math.sqrt(Math.max(0, R * R - y * y)), y]); }
  shape.moveTo(pts[0][0], pts[0][1]);
  for (const [x, y] of pts) shape.lineTo(x, y);
  for (let i = n; i >= 0; i--) shape.lineTo(-pts[i][0], pts[i][1]);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false, curveSegments: 1 });
  geo.translate(0, 0, -length / 2);
  geo.rotateY(Math.PI / 2);
  return new THREE.Mesh(geo, mat);
}

// Insulation band ring around a vertical cylinder (half ring when split).
export function band(R, y, mat, half = 0) {
  const geo = new THREE.TorusGeometry(R + 0.012, 0.022, 5, 48, half ? Math.PI : TAU);
  geo.rotateX(Math.PI / 2);
  if (half) geo.rotateY(half > 0 ? Math.PI / 2 : -Math.PI / 2);
  return mesh(geo, mat, 0, y, 0);
}
