// R-101 jacketed stirred tank: the drive and agitator come out through the top;
// the jacket and shell halves part to show baffles, impellers and the charge.
import * as THREE from 'three';
import { Unit, cyl, box, ellHead, nozzle, band, mesh, TAU } from './kit.js';

function agitator(type, Di, m) {
  const g = new THREE.Group();
  if (type === 'anchor') {
    const arm = (x) => box(0.06, 0.7 * Di, 0.12, m.rotor, x, 0.35 * Di, 0);
    g.add(arm(-Di / 2), arm(Di / 2), box(Di, 0.06, 0.12, m.rotor, 0, 0, 0));
    return g;
  }
  if (type === 'rushton') {
    g.add(cyl(Di * 0.37, 0.02, m.rotor));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU, b = box(Di * 0.25, Di * 0.2, 0.012, m.rotor, Math.cos(a) * Di * 0.37, 0, Math.sin(a) * Di * 0.37);
      b.rotation.y = -a; g.add(b);
    }
    return g;
  }
  g.add(cyl(Di * 0.08, Di * 0.15, m.rotor));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU, b = box(Di * 0.42, 0.012, Di * 0.2, m.rotor, Math.cos(a) * Di * 0.25, 0, Math.sin(a) * Di * 0.25);
    b.rotation.set(0, -a, Math.PI / 4); b.rotation.order = 'YXZ'; b.rotation.set(Math.PI / 4, -a, 0);
    g.add(b);
  }
  return g;
}

export function buildReactor(s, res) {
  const u = new Unit('reactor');
  const m = u.mats;
  const D = res.anim.D, L = res.anim.L, R = D / 2;
  const kW = res.rows.find((r) => r[0] === 'motor')[3];
  const legH = 2.2, y0 = legH + R * 0.5;

  // Support structure: four legs and a top access deck.
  u.add(box(D + 3.2, 0.4, D + 3.2, m.concrete, 0, 0.2, 0));
  const deckY = y0 + L * 0.72;
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    u.add(box(0.25, deckY, 0.25, m.steel, x * (R + 1.0), deckY / 2, z * (R + 1.0)));
    u.add(box(0.16, 0.16, 0.9, m.steel, x * (R + 0.55), y0 + L * 0.45, z * (R + 0.55)).rotateY(Math.PI / 4));   // support lugs
  }
  const deckShape = new THREE.Shape();
  const W = R + 1.15;
  deckShape.moveTo(-W, -W); deckShape.lineTo(W, -W); deckShape.lineTo(W, W); deckShape.lineTo(-W, W); deckShape.closePath();
  deckShape.holes.push(new THREE.Path().absarc(0, 0, R + 0.25, 0, TAU, true));
  const deck = new THREE.Mesh(new THREE.ExtrudeGeometry(deckShape, { depth: 0.08, bevelEnabled: false }), m.steel);
  deck.rotation.x = -Math.PI / 2; deck.position.y = deckY; u.add(deck);
  for (const [x, z, w, d] of [[0, W, 2 * W, 0.05], [0, -W, 2 * W, 0.05], [W, 0, 0.05, 2 * W], [-W, 0, 0.05, 2 * W]]) {
    u.add(box(w, 0.05, d, m.rail, x, deckY + 1.1, z));
    u.add(box(w, 0.04, d, m.rail, x, deckY + 0.55, z));
  }

  const bottom = ellHead(R, m.inner, { up: false }); bottom.position.y = y0; u.add(bottom);
  u.add(nozzle(0.08 + R * 0.04, 0.6, m.steel, [0, y0 - R * 0.5, 0], [0, -1, 0]));

  // Liquid charge, baffles (stay).
  const liq = cyl(R * 0.985, L * 0.75, m.liquid); liq.position.y = y0 + L * 0.375; u.add(liq);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    const b = box(0.02, L * 0.92, D / 12, m.inner, Math.cos(a) * (R - D / 24 - 0.03), y0 + L * 0.48, Math.sin(a) * (R - D / 24 - 0.03));
    b.rotation.y = -a; u.add(b);
  }

  // Shell halves and jacket halves.
  for (const side of [1, -1]) {
    const shell = cyl(R, L, m.inner, { open: true, start: side > 0 ? 0 : Math.PI, len: Math.PI });
    shell.position.y = y0 + L / 2;
    u.part(shell, [side * (R * 1.1 + 0.6), 0, 0], 0.25);
    const jg = new THREE.Group();
    const jacket = cyl(R + 0.09, L * 0.85, m.clad, { open: true, start: side > 0 ? 0 : Math.PI, len: Math.PI });
    jacket.position.y = y0 + L * 0.425 + 0.02;
    jg.add(jacket);
    for (let y = y0 + 0.6; y < y0 + L * 0.85; y += 1.4) jg.add(band(R + 0.09, y, m.paint, side));
    jg.add(nozzle(0.06, 0.35, m.steel, [side * (R + 0.09), y0 + 0.4, 0], [side, 0, 0]));
    u.part(jg, [side * (R * 2.3 + 1.6), 0, 0], 0);
  }

  // Top head + drive + shaft + impellers, lifted out together.
  const top = new THREE.Group();
  const head = ellHead(R, m.inner, { up: true }); head.position.y = y0 + L; top.add(head);
  const hy = y0 + L + R * 0.5;
  const mR = 0.16 + 0.05 * kW ** 0.38, mL = 0.4 + 0.1 * kW ** 0.42;
  top.add(cyl(R * 0.3, 0.18, m.steel).translateY(hy + 0.08));                          // mounting flange
  top.add(cyl(mR * 1.25, mL * 0.6, m.paint).translateY(hy + 0.17 + mL * 0.3));          // gearbox
  top.add(cyl(mR, mL, m.motor).translateY(hy + 0.17 + mL * 0.6 + mL / 2));               // motor
  top.add(nozzle(0.1, 0.4, m.steel, [R * 0.55, y0 + L + R * 0.32, 0], [0.4, 1, 0]));
  top.add(nozzle(0.07, 0.4, m.steel, [-R * 0.55, y0 + L + R * 0.32, R * 0.1], [-0.4, 1, 0]));
  const shaftG = new THREE.Group();
  const shaftLen = L * (s.impeller === 'anchor' ? 0.98 : 0.9) + R * 0.5;
  shaftG.add(cyl(Math.max(0.03, D * 0.018), shaftLen, m.rotor).translateY(hy - shaftLen / 2));
  const Di = D * (s.impeller === 'anchor' ? 0.9 : 0.33);
  const count = s.impeller === 'anchor' ? 1 : s.ld > 1.3 ? 2 : 1;
  for (let i = 0; i < count; i++) {
    const a = agitator(s.impeller, Di, m);
    a.position.y = s.impeller === 'anchor' ? y0 - R * 0.35 : y0 + L * (0.18 + i * 0.42);
    shaftG.add(a);
  }
  top.add(shaftG);
  u.spin(shaftG, 'y', Math.min(res.anim.rpm, 160) / 60 * TAU * 0.25);
  u.part(top, [0, L * 1.05 + 1.5, 0], 0.4);

  u.top = hy + 0.2 + mL * 1.7 + 1;
  u.focus = new THREE.Vector3(0, y0 + L * 0.55, 0);
  u.radius = Math.max(L * 2.6, D * 4, 12);
  return u.finish();
}
