// V-101 three-phase separator: lift the top half to see water under oil,
// the weir the oil spills across, and the mist eliminator in the gas space.
import * as THREE from 'three';
import { Unit, hcyl, box, ellHead, nozzle, saddle, segmentPrism, TAU } from './kit.js';

export function buildSeparator(s) {
  const u = new Unit('separator');
  const m = u.mats;
  const R = s.diameter / 2, L = s.length, yc = R + 1.1;
  const weirX = L * 0.22;

  for (const x of [-L * 0.3, L * 0.3]) u.add(saddle(x, R, yc, m));

  const lower = hcyl(R, L, m.paint, { open: true, start: 0, len: Math.PI });
  lower.position.y = yc; u.add(lower);
  const upperG = new THREE.Group();
  const upper = hcyl(R, L, m.paint, { open: true, start: Math.PI, len: Math.PI });
  upper.position.y = yc; upperG.add(upper);
  upperG.add(nozzle(R * 0.18, R * 0.45, m.steel, [-L * 0.42, yc + R, 0], [0, 1, 0]));      // inlet
  upperG.add(nozzle(R * 0.15, R * 0.45, m.steel, [L * 0.4, yc + R, 0], [0, 1, 0]));        // gas outlet
  upperG.add(nozzle(R * 0.25, R * 0.3, m.steel, [0, yc + R, 0], [0, 1, 0]));               // manway
  for (const x of [-L / 2 + 0.05, L / 2 - 0.05]) {
    const fl = new THREE.Mesh(new THREE.TorusGeometry(R + 0.02, 0.03, 6, 32, Math.PI), m.steel);
    fl.rotation.y = Math.PI / 2; fl.position.set(x, yc, 0); upperG.add(fl);
  }
  u.part(upperG, [0, R * 1.9 + 1.0, 0], 0);

  for (const dir of [-1, 1]) {
    const h = ellHead(R, m.paint, { up: true });
    h.rotation.z = -dir * Math.PI / 2;
    h.position.set(dir * L / 2, yc, 0);
    u.part(h, [dir * (R * 1.2 + 0.6), 0, 0], 0.2);
  }
  u.add(nozzle(R * 0.12, R * 0.4, m.steel, [weirX - L * 0.12, yc - R, 0], [0, -1, 0]));     // water outlet
  u.add(nozzle(R * 0.12, R * 0.4, m.steel, [L * 0.38, yc - R, 0], [0, -1, 0]));             // oil outlet

  // Internals (stay put).
  const div = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.6, R * 0.6, R * 0.9, 24, 1, true, -Math.PI / 2, Math.PI), m.inner);
  div.rotation.z = Math.PI / 2; div.position.set(-L * 0.42 + R * 0.35, yc + R * 0.35, 0);
  u.add(div);
  const weirH = R * 0.1;
  u.add(segmentPrism(R * 0.99, -R * 0.99, weirH, 0.03, m.inner).translateX(weirX).translateY(yc));
  const calm = segmentPrism(R * 0.99, -R * 0.99, R * 0.25, 0.03, m.mesh);
  calm.position.set(-L * 0.15, yc, 0); u.add(calm);
  u.add(box(R * 0.5, R * 0.28, R * 1.3, m.mesh, L * 0.36, yc + R * 0.62, 0));               // mist eliminator pad

  // Liquids: water under oil up to the weir, oil-only bucket beyond.
  const lenA = weirX + L / 2 - 0.05;
  const water = segmentPrism(R * 0.97, -R * 0.97, -R * 0.35, lenA, m.water); water.position.set(-L / 2 + 0.05 + lenA / 2, yc, 0);
  const oil = segmentPrism(R * 0.97, -R * 0.35, weirH - 0.02, lenA, m.oil); oil.position.set(-L / 2 + 0.05 + lenA / 2, yc, 0);
  const lenB = L / 2 - weirX - 0.1;
  const oilB = segmentPrism(R * 0.97, -R * 0.97, -R * 0.45, lenB, m.oil); oilB.position.set(weirX + 0.05 + lenB / 2, yc, 0);
  u.add(water); u.add(oil); u.add(oilB);

  u.top = yc + R + R * 0.45 + 1.4;
  u.focus = new THREE.Vector3(0, yc, 0);
  u.radius = Math.max(L * 1.1, 8);
  return u.finish();
}
