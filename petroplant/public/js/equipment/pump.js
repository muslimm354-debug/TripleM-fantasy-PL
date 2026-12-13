// P-101 end-suction centrifugal pump: impeller sized from the head, motor
// frame from the IEC rating. Apart: suction cover, impeller, then the motor slides off.
import * as THREE from 'three';
import { Unit, hcyl, box, mesh, nozzle, TAU } from './kit.js';

export function impeller(D2, mat, vanes = 6) {
  const g = new THREE.Group();
  const r = D2 / 2, b = Math.max(0.018, D2 * 0.08);
  const back = hcyl(r, 0.012, mat); back.position.x = b / 2; g.add(back);
  const front = new THREE.Mesh(new THREE.RingGeometry(r * 0.42, r, 40), mat);
  front.material.side = THREE.DoubleSide;
  front.rotation.y = Math.PI / 2; front.position.x = -b / 2; g.add(front);
  const hub = hcyl(r * 0.22, b * 1.6, mat); g.add(hub);
  for (let i = 0; i < vanes; i++) {
    const a = (i / vanes) * TAU;
    for (let k = 0; k < 3; k++) {                        // three segments sweep each vane backward
      const rr = r * (0.38 + k * 0.2), aa = a + k * 0.32;
      const v = box(b, 0.008, r * 0.24, mat);
      v.position.set(0, Math.cos(aa) * rr, Math.sin(aa) * rr);
      v.rotation.x = -aa - 0.5;
      g.add(v);
    }
  }
  return g;
}

export function motorBody(kW, m) {
  const g = new THREE.Group();
  const R = 0.16 + 0.055 * kW ** 0.38, L = 0.45 + 0.11 * kW ** 0.42;
  const body = hcyl(R, L, m.motor); body.position.x = L / 2; g.add(body);
  const fins = new THREE.InstancedMesh(new THREE.BoxGeometry(L * 0.86, 0.012, R * 0.22), m.motor, 20);
  const M = new THREE.Matrix4(), q = new THREE.Quaternion();
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU;
    q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), a);
    fins.setMatrixAt(i, M.compose(new THREE.Vector3(L / 2, Math.cos(a) * (R + R * 0.1), Math.sin(a) * (R + R * 0.1)), q, new THREE.Vector3(1, 1, 1)));
  }
  g.add(fins);
  const cowl = hcyl(R * 1.08, L * 0.18, m.dark); cowl.position.x = L + L * 0.09; g.add(cowl);
  g.add(box(R * 0.7, R * 0.45, R * 0.7, m.motor, L * 0.45, R + R * 0.28, 0));   // terminal box
  g.add(box(L * 0.8, 0.06, R * 1.9, m.steel, L / 2, -R - 0.03, 0));           // feet
  g.userData.R = R; g.userData.L = L;
  return g;
}

export function buildPump(s, res) {
  const u = new Unit('pump');
  const m = u.mats;
  const D2 = res.anim.D2, kW = res.rows.find((r) => r[0] === 'motor')[3];
  const r = D2 / 2, Rv = r * 1.55, W = Math.max(0.16, D2 * 0.42);
  const motor = motorBody(kW, m);
  const Rm = motor.userData.R, Lm = motor.userData.L;
  const shaftY = Math.max(Rv, Rm) + 0.42;
  const frameL = 0.35 + D2 * 0.9;

  const baseL = W + frameL + 0.3 + Lm * 1.2 + 0.4;
  u.add(box(baseL + 0.6, 0.3, Math.max(Rv, Rm) * 2 + 0.8, m.concrete, baseL / 2 - W, 0.15, 0));
  u.add(box(baseL, 0.12, Math.max(Rv, Rm) * 2 + 0.3, m.steel, baseL / 2 - W, 0.36, 0));

  // Volute casing (stays) with discharge nozzle pointing up.
  const casing = new THREE.Group();
  const vol = new THREE.Mesh(new THREE.TorusGeometry(r * 1.2, Rv - r * 1.2 + 0.02, 16, 40), m.paint);
  vol.rotation.y = Math.PI / 2; casing.add(vol);
  const backPlate = hcyl(Rv * 0.98, W * 0.5, m.paint); backPlate.position.x = W * 0.25; casing.add(backPlate);
  casing.add(nozzle(r * 0.55, Rv * 0.9, m.paint, [0, Rv * 0.6, -r * 1.2], [0, 1, 0]));
  casing.add(box(W * 0.8, shaftY - 0.42 - Rv * 0.8 + 0.1, Rv * 1.2, m.paint, 0, -(Rv * 0.8) - (shaftY - 0.42 - Rv * 0.8) / 2 + 0.05, 0));
  casing.position.y = shaftY;
  u.add(casing);

  // Suction cover with axial nozzle.
  const cover = new THREE.Group();
  const cv = hcyl(Rv * 0.92, W * 0.35, m.paint); cv.position.x = -W * 0.35; cover.add(cv);
  cover.add(nozzle(r * 0.62, Rv * 0.75, m.paint, [-W * 0.5, 0, 0], [-1, 0, 0]));
  cover.position.y = shaftY;
  u.part(cover, [-(Rv * 2.6 + 0.4), 0, 0], 0);

  const imp = impeller(D2, m.rotor);
  const impHolder = new THREE.Group(); impHolder.add(imp); impHolder.position.y = shaftY;
  u.part(impHolder, [-(Rv * 1.5 + 0.2), 0, 0], 0.25);

  // Bearing frame + shaft + coupling.
  const frame = hcyl(Rv * 0.45, frameL, m.paint); frame.position.set(W * 0.5 + frameL / 2, shaftY, 0);
  u.add(frame);
  u.add(box(frameL * 0.6, shaftY - 0.42 - Rv * 0.35, Rv * 0.7, m.paint, W * 0.5 + frameL / 2, 0.42 + (shaftY - 0.42 - Rv * 0.35) / 2, 0));
  const shaft = hcyl(Math.max(0.02, D2 * 0.08), frameL + W + 0.3, m.rotor); shaft.position.set((frameL + W) / 2 - 0.05, shaftY, 0);
  u.add(shaft);
  const coup = hcyl(Rv * 0.35, 0.18, m.rotor); coup.position.set(W * 0.5 + frameL + 0.15, shaftY, 0);
  u.add(coup);
  const guard = hcyl(Rv * 0.5, 0.36, m.rail, { open: true, start: Math.PI, len: Math.PI }); guard.position.set(W * 0.5 + frameL + 0.15, shaftY, 0);
  u.part(guard, [0, Rv * 1.4 + 0.3, 0], 0);

  motor.position.set(W * 0.5 + frameL + 0.3, shaftY, 0);
  const plinthH = Math.max(0.02, shaftY - Rm - 0.06 - 0.42);
  const plinth = box(Lm * 0.8, plinthH, Rm * 1.9, m.steel, W * 0.5 + frameL + 0.3 + Lm / 2, 0.42 + plinthH / 2, 0);
  u.add(plinth);
  u.part(motor, [Lm * 0.9 + 0.6, 0, 0], 0.35);

  const w = (+s.speed / 60) * TAU * 0.06;                              // shown at 6 % of true speed
  u.spin(imp, 'x', w);
  u.spin(coup, 'x', w);

  u.top = shaftY + Math.max(Rv * 1.6, Rm * 1.5) + 0.6;
  u.focus = new THREE.Vector3(baseL * 0.35, shaftY * 0.8, 0);
  u.radius = Math.max(baseL * 1.25, 3.2);
  return u.finish();
}
