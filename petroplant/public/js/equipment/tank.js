// TK-201 API 650 storage tank: shell courses at their computed thickness,
// floating deck on the product. Apart: roof lifts, courses fan out vertically.
import * as THREE from 'three';
import { Unit, cyl, box, mesh, ellHead, TAU } from './kit.js';

export function buildTank(s, res) {
  const u = new Unit('tank');
  const m = u.mats;
  const R = s.diameter / 2, H = s.height, courseH = 2.4;
  const courses = res.anim.courses;

  // Ring-wall foundation and bottom plate.
  u.add(cyl(R + 0.6, 0.6, m.concrete, { seg: 96 }).translateY(0.3));
  u.add(cyl(R, 0.03, m.steel, { seg: 96 }).translateY(0.615));

  const y0 = 0.63;
  courses.forEach((t, i) => {
    const h = Math.min(courseH, H - i * courseH);
    const r = R + t / 2000;
    const ring = cyl(r, h - 0.01, m.white, { open: true, seg: 96 });
    ring.position.y = y0 + i * courseH + h / 2;
    const g = new THREE.Group(); g.add(ring);
    g.add(cyl(r + 0.004, 0.03, m.paint, { open: true, seg: 96 }).translateY(y0 + i * courseH + h - 0.01));   // weld seam
    u.part(g, [0, i * 1.6, 0], (i / courses.length) * 0.3);
  });
  const topY = y0 + H;

  // Wind girder + top walkway on external floating roofs.
  const lift = courses.length * 1.6;
  if (s.roof === 'efr') {
    const girder = new THREE.Mesh(new THREE.RingGeometry(R, R + 0.9, 96), m.steel);
    girder.rotation.x = -Math.PI / 2; girder.position.y = topY - 1.0;
    u.part(girder, [0, lift - 1.6, 0], 0.3);
  }

  // Floating deck with pontoon rim (EFR / IFR), riding at 60 % fill.
  if (s.roof !== 'cone') {
    const deckY = y0 + H * 0.6;
    const deck = new THREE.Group();
    deck.add(cyl(R - 0.25, 0.04, m.paint, { seg: 96 }).translateY(deckY));
    const pont = new THREE.Mesh(new THREE.TorusGeometry(R - 1.2, 0.5, 8, 96), m.steel);
    pont.rotation.x = Math.PI / 2; pont.scale.set(1, 1, 0.8); pont.position.y = deckY + 0.3;
    deck.add(pont);
    const legs = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.05, 1.8, 6), m.steel, 24);
    const M = new THREE.Matrix4();
    for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, r = (R - 2) * (i % 2 ? 0.55 : 0.85); legs.setMatrixAt(i, M.makeTranslation(Math.cos(a) * r, deckY - 0.6, Math.sin(a) * r)); }
    deck.add(legs);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; deck.add(box(0.8, 0.4, 0.8, m.dark, Math.cos(a) * R * 0.4, deckY + 0.2, Math.sin(a) * R * 0.4)); }   // vents and drains
    const product = cyl(R - 0.35, deckY - y0 - 0.05, m.oil, { seg: 96 }); product.position.y = y0 + (deckY - y0) / 2;
    u.add(product);
    u.part(deck, [0, lift * 0.55, 0], 0.15);
  }

  // Fixed roof: dome over IFR, cone for fixed-roof tanks.
  if (s.roof !== 'efr') {
    const roof = new THREE.Group();
    if (s.roof === 'cone') {
      const c = new THREE.Mesh(new THREE.ConeGeometry(R + 0.1, R * 0.1875, 96, 1, true), m.white);   // 1:16 slope
      c.position.y = topY + R * 0.094; roof.add(c);
    } else {
      const d = ellHead(R + 0.05, m.white, { up: true, ratio: 0.17 }); d.position.y = topY; roof.add(d);
    }
    u.part(roof, [0, lift + 4, 0], 0.4);
  }

  // Spiral stairway to the top platform.
  const stair = new THREE.Group();
  const steps = Math.floor(H / 0.2);
  const stepGeo = new THREE.BoxGeometry(0.9, 0.04, 0.28);
  const st = new THREE.InstancedMesh(stepGeo, m.steel, steps);
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
  const span = Math.min(Math.PI * 0.9, (H * 1.3) / R);
  const pts = [];
  for (let i = 0; i < steps; i++) {
    const a = -Math.PI / 2 + (i / steps) * span, y = y0 + (i + 1) * 0.2;
    q.setFromAxisAngle(Y, -a);
    const p = new THREE.Vector3(Math.cos(a) * (R + 0.55), y, Math.sin(a) * (R + 0.55));
    st.setMatrixAt(i, M.compose(p, q, new THREE.Vector3(1, 1, 1)));
    if (i % 4 === 0) pts.push(new THREE.Vector3(Math.cos(a) * (R + 1.0), y + 1, Math.sin(a) * (R + 1.0)));
  }
  stair.add(st);
  stair.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.03, 5), m.rail));
  stair.add(box(2.2, 0.08, 1.6, m.steel, Math.cos(-Math.PI / 2 + span) * (R + 0.9), topY, Math.sin(-Math.PI / 2 + span) * (R + 0.9)));
  u.add(stair);

  u.top = topY + (s.roof === 'cone' ? R * 0.19 : 1) + 2;
  u.focus = new THREE.Vector3(0, H * 0.45, 0);
  u.radius = Math.max(R * 3.0, H * 2.4);
  return u.finish();
}
