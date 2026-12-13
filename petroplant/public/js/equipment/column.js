// C-101 fractionation column: shell splits in two to show the real tray count
// at the real spacing; top head lifts off; access platforms step outward.
import * as THREE from 'three';
import { Unit, cyl, box, ellHead, band, nozzle, ringPlatform, ladder, pipe, TAU } from './kit.js';

export function buildColumn(s) {
  const u = new Unit('column');
  const m = u.mats;
  const R = s.diameter / 2, H = s.height, skirtH = 3.2, y0 = skirtH;
  const spacing = (H - 4) / s.trays;

  u.add(box(s.diameter + 2.4, 0.6, s.diameter + 2.4, m.concrete, 0, 0.3, 0));
  const skirt = cyl(R, skirtH - 0.6, m.paint, { open: true });
  skirt.position.y = 0.6 + (skirtH - 0.6) / 2;
  u.add(skirt);
  u.add(box(0.9, 1.2, 0.1, m.dark, 0, 1.3, R + 0.01));                      // skirt access opening

  const bottom = ellHead(R, m.clad, { up: false });
  bottom.position.y = y0;
  u.add(bottom);

  // Shell in two halves (+x and −x) that part sideways.
  const gap = R * 1.4 + 1.2;
  for (const side of [1, -1]) {
    const half = new THREE.Group();
    const shell = cyl(R, H, m.clad, { open: true, start: side > 0 ? 0 : Math.PI, len: Math.PI });
    shell.position.y = y0 + H / 2;
    half.add(shell);
    for (let y = y0 + 1.5; y < y0 + H; y += 2.2) half.add(band(R, y, m.paint, side));
    // side draw-off nozzles on this half
    for (const f of [0.25, 0.5, 0.72]) {
      const a = side > 0 ? Math.PI * 0.5 : Math.PI * 1.5;
      half.add(nozzle(0.12 + R * 0.04, 0.5, m.steel, [Math.sin(a) * R, y0 + H * f, Math.cos(a) * R], [Math.sin(a), 0, Math.cos(a)]));
    }
    u.part(half, [side * gap, 0, 0], 0);
  }

  // Trays: instanced decks at the computed spacing, with alternating downcomers.
  const deckGeo = new THREE.CylinderGeometry(R * 0.985, R * 0.985, 0.035, 40);
  const decks = new THREE.InstancedMesh(deckGeo, m.inner, s.trays);
  const dcGeo = new THREE.BoxGeometry(0.03, Math.min(spacing * 0.75, 0.9), s.diameter * 0.62);
  const dcs = new THREE.InstancedMesh(dcGeo, m.inner, s.trays);
  const capGeo = s.trayType === 'bubble' ? new THREE.CylinderGeometry(0.06, 0.06, 0.08, 10) : new THREE.CylinderGeometry(0.035, 0.035, 0.015, 8);
  const per = Math.min(60, Math.floor((Math.PI * (R * 0.8) ** 2) / 0.09));
  const caps = s.trayType === 'sieve' ? null : new THREE.InstancedMesh(capGeo, m.steel, per * s.trays);
  const M = new THREE.Matrix4();
  let c = 0;
  for (let i = 0; i < s.trays; i++) {
    const y = y0 + 2 + i * spacing;
    decks.setMatrixAt(i, M.makeTranslation(0, y, 0));
    const sx = i % 2 ? 1 : -1;
    dcs.setMatrixAt(i, M.makeTranslation(sx * R * 0.72, y - Math.min(spacing * 0.75, 0.9) / 2, 0));
    if (caps) {
      for (let k = 0; k < per; k++) {
        const a = k * 2.39996, r = R * 0.75 * Math.sqrt((k + 0.5) / per);       // sunflower spread
        const x = Math.cos(a) * r;
        if (x * sx > R * 0.55) continue;
        caps.setMatrixAt(c++, M.makeTranslation(x, y + 0.04, Math.sin(a) * r));
      }
    }
  }
  if (caps) caps.count = c;
  u.add(decks); u.add(dcs); if (caps) u.add(caps);

  // Top head with overhead vapour nozzle, lifting clear.
  const topG = new THREE.Group();
  const head = ellHead(R, m.clad, { up: true });
  head.position.y = y0 + H;
  topG.add(head, nozzle(0.18 + R * 0.06, 0.9, m.steel, [0, y0 + H + R * 0.5 - 0.05, 0], [0, 1, 0]));
  topG.add(pipe([[0, y0 + H + R * 0.5 + 0.9, 0], [0, y0 + H + R * 0.5 + 1.6, 0], [0, y0 + H + R * 0.5 + 1.6, -R - 1.2], [0, 6.5, -R - 1.2]], 0.16 + R * 0.05, m.clad));
  u.part(topG, [0, R + 3.5, 0], 0.15);

  // Platforms and ladder step outward toward +z.
  const access = new THREE.Group();
  const levels = [];
  for (let y = y0 + 6; y < y0 + H - 1; y += 7.5) levels.push(y);
  levels.push(y0 + H + 0.2);
  levels.forEach((y, i) => access.add(ringPlatform(R, y, m.steel, m.rail, { start: i % 2 ? -0.3 : -0.9, len: Math.PI * 1.15 })));
  access.add(ladder(R, 0.6, y0 + H + 0.2, 0, m.rail));
  u.part(access, [0, 0, R * 1.2 + 2], 0.1);

  u.top = y0 + H + R * 0.5 + 2.4;
  u.focus = new THREE.Vector3(0, y0 + H * 0.5, 0);
  u.radius = Math.max(H * 1.55, R * 8);
  return u.finish();
}
