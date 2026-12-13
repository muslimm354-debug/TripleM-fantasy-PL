// E-101 shell-and-tube exchanger: the real tube count on the real pitch.
// Taking it apart pulls the bundle out of the shell, the way a bundle extractor does.
import * as THREE from 'three';
import { Unit, hcyl, ellHead, nozzle, saddle, TAU } from './kit.js';

export function buildExchanger(s, res) {
  const u = new Unit('exchanger');
  const m = u.mats;
  const R = s.shellD / 2, L = s.length, yc = Math.max(1.4, R + 1.0);
  const tema = s.tema;
  const d = +s.tubeOD / 1000, pitch = 1.25 * d;
  const Nt = res.rows.find((r) => r[0] === 'tubes')[3];

  // shell
  const shell = hcyl(R, L, m.clad, { open: true });
  shell.position.y = yc;
  u.add(shell);
  for (const x of [-L / 2 + 0.06, L / 2 - 0.06]) {
    const fl = hcyl(R * 1.12, 0.1, m.steel); fl.position.set(x, yc, 0); u.add(fl);
  }
  u.add(nozzle(R * 0.22, R * 0.6, m.steel, [-L * 0.36, yc + R - 0.02, 0], [0, 1, 0]));
  u.add(nozzle(R * 0.22, R * 0.6, m.steel, [L * 0.36, yc - R + 0.02, 0], [0, -1, 0]));
  for (const x of [-L * 0.32, L * 0.32]) u.add(saddle(x, R, yc, m));

  // Tube bundle: tubesheet, baffles, tubes (instanced, triangular pitch).
  const bundle = new THREE.Group();
  const sheet = hcyl(R * 0.99, 0.08, m.inner);
  sheet.position.set(-L / 2, yc, 0);
  bundle.add(sheet);
  if (tema !== 'AEU') { const rear = sheet.clone(); rear.position.x = L / 2 - 0.05; bundle.add(rear); }

  const tubeGeo = new THREE.CylinderGeometry(d / 2, d / 2, L - 0.05, 8, 1, true);
  tubeGeo.rotateZ(-Math.PI / 2);
  const tubes = new THREE.InstancedMesh(tubeGeo, m.rotor, Nt);
  const M = new THREE.Matrix4();
  const lim = R - 0.035 - d / 2;
  let n = 0;
  const rowH = pitch * Math.sqrt(3) / 2;
  for (let j = -Math.ceil(lim / rowH); j <= Math.ceil(lim / rowH) && n < Nt; j++) {
    const z = j * rowH, off = (j & 1) * pitch / 2;
    for (let i = -Math.ceil(lim / pitch) - 1; i <= Math.ceil(lim / pitch) + 1 && n < Nt; i++) {
      const y = i * pitch + off;
      if (y * y + z * z > lim * lim) continue;
      tubes.setMatrixAt(n++, M.makeTranslation(0, yc + y, z));
    }
  }
  tubes.count = n;
  bundle.add(tubes);

  // Segmental baffles, 25 % cut, alternating top and bottom.
  const nb = Math.max(3, Math.floor(L / Math.max(0.4, s.shellD * 0.5)) - 1);
  for (let i = 1; i <= nb; i++) {
    const shape = new THREE.Shape();
    const cut = R * 0.5, up = i % 2 ? 1 : -1;
    const a0 = Math.acos(cut / R);
    shape.moveTo(Math.sin(a0) * R, -cut * up * -1);
    const pts = 32;
    for (let k = 0; k <= pts; k++) {
      const a = a0 + (TAU - 2 * a0) * (k / pts);
      shape.lineTo(Math.sin(a) * R * 0.985, Math.cos(a) * R * 0.985 * up);
    }
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false });
    geo.rotateY(Math.PI / 2);
    const b = new THREE.Mesh(geo, m.inner);
    b.position.set(-L / 2 + (L * i) / (nb + 1), yc, 0);
    bundle.add(b);
  }
  if (tema === 'AEU') {
    const bends = new THREE.Mesh(new THREE.SphereGeometry(R * 0.96, 32, 12, 0, TAU, 0, Math.PI / 2), m.rotor);
    bends.rotation.z = -Math.PI / 2; bends.scale.set(1, 0.35, 1);
    bends.position.set(L / 2 - 0.05, yc, 0);
    bundle.add(bends);
  }
  if (tema === 'AES') {
    const fh = ellHead(R * 0.94, m.inner, { up: true }); fh.rotation.z = -Math.PI / 2; fh.position.set(L / 2 + 0.03, yc, 0);
    bundle.add(fh);
  }
  u.part(bundle, [-(L + s.shellD * 1.8), 0, 0], 0.3);

  // Front channel: A = flat removable cover, B = bonnet.
  const channel = new THREE.Group();
  const chL = Math.max(0.5, s.shellD * 0.55);
  const ch = hcyl(R, chL, m.paint, { open: true }); ch.position.set(-L / 2 - chL / 2, yc, 0);
  channel.add(ch, nozzle(R * 0.2, R * 0.5, m.steel, [-L / 2 - chL / 2, yc + R, 0], [0, 1, 0]), nozzle(R * 0.2, R * 0.5, m.steel, [-L / 2 - chL / 2, yc - R, 0], [0, -1, 0]));
  u.part(channel, [-s.shellD * 1.1, 0, 0], 0.12);
  const cover = new THREE.Group();
  if (tema[0] === 'A') {
    const c = hcyl(R * 1.12, 0.12, m.steel); c.position.set(-L / 2 - chL - 0.06, yc, 0); cover.add(c);
  } else {
    const b = ellHead(R, m.paint, { up: true }); b.rotation.z = Math.PI / 2; b.position.set(-L / 2 - chL, yc, 0); cover.add(b);
  }
  u.part(cover, [-s.shellD * 1.9, 0, 0], 0);

  // Rear: shell cover (S / U) or bonnet (M).
  const rear = new THREE.Group();
  const rc = ellHead(tema === 'BEM' ? R : R * 1.06, tema === 'BEM' ? m.paint : m.clad, { up: true });
  rc.rotation.z = -Math.PI / 2;
  rc.position.set(L / 2, yc, 0);
  rear.add(rc);
  u.part(rear, [s.shellD * 1.6, 0, 0], 0);

  u.top = yc + R + 1.6;
  u.focus = new THREE.Vector3(-L * 0.45, yc, 0);
  u.radius = Math.max(L * 1.7, 8);
  return u.finish();
}
