// K-101 horizontally split multistage compressor: top half lifts, then the
// rotor with one impeller per stage rises out of the bottom half.
import * as THREE from 'three';
import { Unit, hcyl, box, nozzle, TAU } from './kit.js';
import { impeller, motorBody } from './pump.js';

export function buildCompressor(s, res) {
  const u = new Unit('compressor');
  const m = u.mats;
  const n = s.stages;
  const Rc = 0.55 + 0.0042 * Math.sqrt(s.flow);
  const Lc = 1.0 + 0.42 * n;
  const deckY = 2.2, yc = deckY + Rc + 0.35;
  const kW = res.rows.find((r) => r[0] === 'motor')[3];

  // Concrete table-top foundation on columns, the way big machines sit.
  const tableL = Lc + 7.5;
  u.add(box(tableL, 0.5, Rc * 2 + 2.4, m.concrete, tableL / 2 - Lc / 2 - 1.2, deckY - 0.25, 0));
  for (const x of [-Lc / 2 - 0.8, tableL / 2 - Lc / 2 - 1.2, tableL - Lc / 2 - 1.6])
    for (const z of [-(Rc + 0.8), Rc + 0.8]) u.add(box(0.6, deckY - 0.5, 0.6, m.concrete, x, (deckY - 0.5) / 2, z));

  // Bottom half (stays), with flanged split line and sideways nozzles.
  const lower = hcyl(Rc, Lc, m.paint, { open: false, start: 0, len: Math.PI });
  lower.position.y = yc; u.add(lower);
  u.add(box(Lc, 0.08, Rc * 2 + 0.3, m.steel, 0, yc - 0.04, 0));
  u.add(nozzle(Rc * 0.35, Rc * 0.9, m.paint, [-Lc * 0.32, yc - Rc * 0.4, Rc * 0.8], [0, 0, 1]));
  u.add(nozzle(Rc * 0.28, Rc * 0.9, m.paint, [Lc * 0.32, yc - Rc * 0.4, Rc * 0.8], [0, 0, 1]));
  u.add(box(Lc * 0.9, yc - Rc * 0.6 - deckY, Rc * 1.2, m.paint, 0, deckY + (yc - Rc * 0.6 - deckY) / 2, 0));

  // Top half.
  const upperG = new THREE.Group();
  const upper = hcyl(Rc, Lc, m.paint, { start: Math.PI, len: Math.PI });
  upper.position.y = yc; upperG.add(upper);
  upperG.add(box(Lc, 0.08, Rc * 2 + 0.3, m.steel, 0, yc + 0.04, 0));
  for (let i = 0; i < 2 * Math.round(Lc / 0.35); i++) {
    const x = -Lc / 2 + 0.17 + (i >> 1) * 0.35, z = i & 1 ? Rc + 0.1 : -Rc - 0.1;
    upperG.add(box(0.05, 0.18, 0.05, m.dark, x, yc + 0.16, z));        // split-line bolts
  }
  u.part(upperG, [0, Rc * 2.6 + 0.8, 0], 0);

  // Rotor: shaft, one impeller per stage, balance drum.
  const rotor = new THREE.Group();
  const shaft = hcyl(Rc * 0.09, Lc + 1.6, m.rotor); rotor.add(shaft);
  const D2 = Rc * 1.45;
  for (let i = 0; i < n; i++) {
    const imp = impeller(D2 * (1 - i * 0.025), m.rotor, 9);
    imp.position.x = -Lc / 2 + 0.45 + (i * (Lc - 0.9)) / Math.max(1, n - 1) * (n > 1 ? 1 : 0);
    if (n === 1) imp.position.x = 0;
    rotor.add(imp);
  }
  const drum = hcyl(Rc * 0.38, 0.35, m.rotor); drum.position.x = Lc / 2 - 0.2; rotor.add(drum);
  const spinner = new THREE.Group(); spinner.add(rotor);
  spinner.position.y = yc;
  u.part(spinner, [0, Rc * 1.5 + 0.4, 0], 0.3);
  u.spin(rotor, 'x', 2.2);

  // Bearing housings at each end (stay).
  for (const x of [-Lc / 2 - 0.35, Lc / 2 + 0.35]) {
    const bh = hcyl(Rc * 0.32, 0.45, m.paint); bh.position.set(x, yc, 0); u.add(bh);
    u.add(box(0.45, yc - Rc * 0.32 - deckY, Rc * 0.6, m.paint, x, deckY + (yc - Rc * 0.32 - deckY) / 2, 0));
  }

  // Driver.
  const motor = motorBody(kW, m);
  const Rm = motor.userData.R, Lm = motor.userData.L;
  const coup = hcyl(Rc * 0.22, 0.4, m.rotor); coup.position.set(Lc / 2 + 0.85, yc, 0); u.add(coup);
  u.spin(coup, 'x', 2.2);
  motor.position.set(Lc / 2 + 1.1, yc, 0);
  u.add(box(Lm * 0.9, yc - Rm - deckY, Rm * 2, m.steel, Lc / 2 + 1.1 + Lm / 2, deckY + (yc - Rm - deckY) / 2, 0));
  u.part(motor, [Lm * 0.6 + 1, 0, 0], 0.4);

  // Lube-oil console beside the table.
  u.add(box(2.2, 1.4, 1.4, m.paint, -Lc / 2 + 0.6, 0.7, -(Rc + 2.6)));

  u.top = yc + Rc + 2.2;
  u.focus = new THREE.Vector3(Lc * 0.4, yc, 0);
  u.radius = Math.max(tableL * 0.95, 9);
  return u.finish();
}
