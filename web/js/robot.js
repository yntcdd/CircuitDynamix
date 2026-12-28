// The robot of the "Animate with robot" screen: a small robot with two arms and a visor. It takes every part of the circuit in its hands from
// a low set of steps behind the table, runs over, puts it in its place, and draws each wire with a wire pen. It works for any
// circuit: the whole performance is planned first (the plan), and then shown for any moment (pose).
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), { clamp, lerp } = THREE.MathUtils;
const ease = u => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * u * (u * (u * 6 - 15) + 10));
const LONGEST = 30;                 // seconds, however large the circuit is
const PACE = 1.35;                  // how much quicker than the plan a small circuit is built
const S = 0.66;                     // the size of the duck: its own measures below are 14 high
const R = 5.8 * S;                  // from the middle of the duck to where its hands work

// ---- shapes
/** a box with round edges, already moved to its place */
function box(w, h, d, x = 0, y = 0, z = 0, r = 0.3) {
  r = Math.min(r, w / 2, h / 2, d / 2) * 0.999;
  const g = new THREE.BoxGeometry(w, h, d, 5, 5, 5), p = g.attributes.position, n = g.attributes.normal, half = [w / 2, h / 2, d / 2], v = V(), c = V();
  const at = (a, H) => { const k = Math.round((a / H + 1) * 2.5); return [-H, -H + r * 0.5, -H + r, H - r, H - r * 0.5, H][k]; };
  for (let i = 0; i < p.count; i++) {
    v.set(at(p.getX(i), half[0]), at(p.getY(i), half[1]), at(p.getZ(i), half[2]));
    c.set(clamp(v.x, r - half[0], half[0] - r), clamp(v.y, r - half[1], half[1] - r), clamp(v.z, r - half[2], half[2] - r));
    v.sub(c);
    if (v.lengthSq() > 1e-10) { v.normalize(); n.setXYZ(i, v.x, v.y, v.z); }
    v.multiplyScalar(r).add(c);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return g.translate(x, y, z);
}
/** a slab w wide, d deep and h high, with round corners of radius r seen from above; bevel rounds its upper and lower edge */
function slab(w, d, r, h, bevel = 0) {
  const s = new THREE.Shape(), a = w / 2 - bevel, b = d / 2 - bevel; r -= bevel;
  s.absarc(a - r, -b + r, r, -Math.PI / 2, 0).absarc(a - r, b - r, r, 0, Math.PI / 2).absarc(-a + r, b - r, r, Math.PI / 2, Math.PI).absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5);
  const deep = h - 2 * bevel, g = new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 14 }).translate(0, 0, -deep / 2);
  return toCreasedNormals(g.rotateX(Math.PI / 2), 0.7);
}
/** the thin dark line of a joint between two halves: a slice, a little larger, of a body w wide and d deep with corners of radius r */
function seam(w, d, r, x, y, z, along = 'y') {
  const g = slab(w + 0.03, d + 0.03, r, 0.05);
  if (along === 'x') g.rotateX(-Math.PI / 2).rotateY(Math.PI / 2);             // along x: w runs along z and d along y
  return g.translate(x, y, z);
}
/** a cylinder standing up, or lying along x or z */
function rod(r, h, x = 0, y = 0, z = 0, along = 'y', r2 = r) {
  const g = new THREE.CylinderGeometry(r2, r, h, 28);
  if (along === 'x') g.rotateZ(Math.PI / 2);
  if (along === 'z') g.rotateX(Math.PI / 2);
  return g.translate(x, y, z);
}

/** a number that changes over time, told as a list of moves */
class Track {
  constructor(v) { this.first = this.end = v; this.moves = []; }
  go(t0, t1, v) { this.moves.push({ t0, t1, a: this.end, b: v }); this.end = v; }
  path(t0, t1, list) { this.moves.push({ t0, t1, list }); this.end = list.at(-1); }
  at(t) {
    let out = this.first;
    for (const m of this.moves) {
      if (t < m.t0) break;
      const u = t >= m.t1 ? 1 : (t - m.t0) / (m.t1 - m.t0);
      if (m.list) { const k = u * (m.list.length - 1), i = Math.min(Math.floor(k), m.list.length - 2); out = lerp(m.list[i], m.list[i + 1], k - i); }
      else out = lerp(m.a, m.b, ease(u));
    }
    return out;
  }
}

export function createRobot({ scene, sun, parts, wires, isBoard, nameOf }) {
  const root = new THREE.Group(), trash = [];
  root.name = 'robot';
  const keep = o => { trash.push(o); return o; };
  const paint = (color, roughness = 0.5, metalness = 0, more = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more }));
  const M = {
    shell: keep(new THREE.MeshPhysicalMaterial({ color: '#e9e6df', roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4 })), ink: paint('#1b1d20', 0.5), orange: paint('#e8701c', 0.5), rubber: paint('#141517', 0.92),
    alu: paint('#c9ced2', 0.34, 0.85), seam: paint('#6d6b66', 0.8), brass: paint('#c79a4b', 0.35, 0.9), red: paint('#b3261e', 0.5), lens: keep(new THREE.MeshPhysicalMaterial({ color: '#0a1020', roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03 })), live: keep(new THREE.MeshBasicMaterial({ color: '#4fd8ff', toneMapped: false })),
    steel: paint('#b9bec2', 0.3, 0.9), glass: paint('#0b0d10', 0.12), spark: keep(new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })),
    white: paint('#f4f3ee', 0.42), rack: paint('#26313d', 0.6), shelf: paint('#dfe3e4', 0.7), foam: paint('#33383d', 0.95),
  };
  /** one mesh per material, so the robot stays cheap to draw */
  function add(parent, mat, ...shapes) {
    const m = new THREE.Mesh(keep(shapes.length > 1 ? mergeGeometries(shapes) : shapes[0]), mat);
    if (shapes.length > 1) shapes.forEach(s => s.dispose());
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  const node = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  function sign(text, w, h, { ink = '#17191b', paper = '#f7f7f4', align = 'center' } = {}) {
    const c = document.createElement('canvas'), k = 256 / h / 2;
    c.width = Math.min(1024, Math.round(w * k)); c.height = Math.round(c.width * h / w);
    const g = c.getContext('2d'), map = keep(new THREE.CanvasTexture(c));
    map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    const write = s => {
      let size = c.height * 0.62;
      const font = () => { g.font = `600 ${size}px "Hanken Grotesk", system-ui, sans-serif`; };
      g.fillStyle = paper; g.fillRect(0, 0, c.width, c.height);
      font();
      const wide = g.measureText(s).width, room = c.width - c.height * 0.5;
      if (wide > room) { size *= room / wide; font(); }
      g.fillStyle = ink; g.textBaseline = 'middle'; g.textAlign = align;
      g.fillText(s, align === 'center' ? c.width / 2 : c.height * 0.25, c.height * 0.53);
      map.needsUpdate = true;
    };
    write(text);
    return { mesh: new THREE.Mesh(keep(new THREE.PlaneGeometry(w, h)), keep(new THREE.MeshBasicMaterial({ map, toneMapped: false }))), write };
  }

  // ================================================================ what there is to build, and where it all stands
  const bounds = new THREE.Box3(), ray = new THREE.Raycaster();
  const items = [...parts.values()].map(p => {
    p.model.updateWorldMatrix(true, true);
    const b = new THREE.Box3().setFromObject(p.model), size = b.getSize(V()), mid = b.getCenter(V());
    bounds.union(b);
    const turned = size.z > size.x, long = Math.max(size.x, size.z), deep = Math.min(size.x, size.z);
    const it = { p, type: p.type, b, long, deep, tall: size.y, mid, place: turned ? Math.PI / 2 : 0, home: p.model.matrixWorld.clone(), pos: p.model.position.clone(), quat: p.model.quaternion.clone(), board: isBoard(p.type) };
    it.big = long > 16 || deep > 9;
    it.edge = long > 14 || deep > 7.5;                 // too large to take in the middle: held by its edge
    return it;
  }).sort((a, b) => b.board - a.board || Math.round(a.b.min.y) - Math.round(b.b.min.y) || a.mid.x - b.mid.x);
  const lines = [...wires.values()].map(w => { const b = new THREE.Box3().setFromObject(w.mesh); bounds.union(b); return { w, b }; });

  // ---- low steps behind the table: the parts wait at the front of each step, the duck walks behind them and faces the table
  const CX = (bounds.min.x + bounds.max.x) / 2, FRONT = bounds.min.z - 5, STEP = 2.2, AISLE = 7.5;
  const colors = [...new Set(lines.map(l => l.w.color))];
  const sum = (l, f) => l.reduce((n, x) => n + f(x), 0);
  const groups = (list, each) => { const m = new Map(); for (const it of list) { if (!m.has(it.type)) m.set(it.type, []); m.get(it.type).push(it); } return [...m.values()].flatMap(g => (each ? [{ slots: g.map(i => [i]) }] : [{ slots: [g] }])); };
  const slotW = s => Math.max(...s.map(i => i.long)) + 2.2, groupW = g => Math.max(8, sum(g.slots, slotW)) + 2;
  const PEN = 3.4, pensW = colors.length ? colors.length * PEN + 3 : 0;
  const bigs = items.filter(i => i.big), smalls = items.filter(i => !i.big);
  let row0 = groups(bigs, true);
  if (sum(row0, groupW) + pensW > 150) row0 = groups(bigs, false);
  const width = Math.max(60, Math.min(110, bounds.max.x - bounds.min.x), sum(row0, groupW) + pensW + 6);
  const fill = each => { const rows = [[]]; let used = 0; for (const g of groups(smalls, each)) { const w = groupW(g); if (used + w > width - 4 && rows.at(-1).length) { rows.push([]); used = 0; } rows.at(-1).push(g); used += w; } return rows; };
  let small = fill(true);
  if (small.length > 2 || small.some(r => sum(r, groupW) > width)) small = fill(false);       // many parts: one place for each kind, filled up again as the robot takes them
  const rack = node(root), tiers = [];
  [row0, ...small].forEach((row, n) => { const l = tiers.at(-1); tiers.push({ row, z: l ? l.z - l.d - AISLE : FRONT, d: Math.max(7, ...row.flatMap(g => g.slots.flat().map(i => i.deep + 2.5))), y: STEP * (n + 1) }); });
  const X0 = CX - width / 2, frame = [], shelf = [], foam = [];
  tiers.forEach((tier, n) => {
    const extra = n ? 0 : pensW, free = Math.max(0, width - 4 - extra - sum(tier.row, groupW)) / (tier.row.length + (extra ? 1 : 0) + 1);
    let x = X0 + 2 + free;
    for (const g of tier.row) {
      const gw = groupW(g); let sx = x + (gw - sum(g.slots, slotW)) / 2;
      for (const s of g.slots) {
        const w = slotW(s), deep = Math.max(...s.map(i => i.deep));
        const lift = n ? 0.5 : 0;
        if (lift) foam.push(box(w - 0.8, lift, Math.min(deep + 1.6, tier.d - 1), sx + w / 2, tier.y + lift / 2, tier.z - tier.d / 2, 0.2));
        s.forEach((it, i) => { it.store = V(sx + w / 2, tier.y + lift, tier.z - tier.d / 2); it.before = s[i - 1]; });
        sx += w;
      }
      const it = g.slots[0][0], text = nameOf(it.type), lw = Math.min(gw - 1, Math.max(5, text.length * 0.8 + 1.6)), tag = sign(text, lw, 1.6);
      tag.mesh.position.set(x + gw / 2, tier.y - STEP / 2, tier.z + 0.36);
      rack.add(tag.mesh);
      x += gw + free;
    }
    if (extra) { tier.pens = x + pensW / 2; foam.push(box(pensW, 1.4, 3.2, tier.pens, tier.y + 0.7, tier.z - 3, 0.4)); }
    const long = tier.d + AISLE;
    shelf.push(box(width - 0.5, 0.3, long - 0.3, CX, tier.y - 0.14, tier.z - long / 2, 0.1));
    frame.push(box(width, tier.y - 0.15, long, CX, (tier.y - 0.15) / 2, tier.z - long / 2, 0.2), box(width + 0.4, STEP - 0.1, 0.6, CX, tier.y - STEP / 2, tier.z, 0.2));
  });
  const last = tiers.at(-1), BACK = last.z - last.d - AISLE;
  add(rack, M.rack, ...frame); add(rack, M.shelf, ...shelf); if (foam.length) add(rack, M.foam, ...foam);

  const pens = new Map(colors.map((c, i) => {
    const g = node(root), at = V(tiers[0].pens + (i - (colors.length - 1) / 2) * PEN, tiers[0].y + 0.4, FRONT - 3);
    g.scale.set(0.34, 0.56, 0.34);
    add(g, M.steel, rod(0.12, 1.8, 0, 0.9, 0, 'y', 0.45), rod(0.5, 2.2, 0, 2.9));
    add(g, M.white, rod(1, 1, 0, 4.3), rod(1, 0.8, 0, 8.4));
    add(g, paint(c, 0.4), rod(1.12, 3.4, 0, 6.4));
    g.position.copy(at);
    return [c, { g, at }];
  }));

  // ---- the robot, looking along z. Everything a real one would show: servo motors, metal brackets, screws, seams and cables
  const duck = node(root), HIP = 5.2, LEG = 2.6, UPPER = 3.3, FORE = 3.1;
  duck.scale.setScalar(S);
  const body = node(duck), head = node(duck);
  /** broad shoulders and a narrow waist */
  const taper = g => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = lerp(0.74, 1.06, clamp((p.getY(i) - 1.1) / 2.6, 0, 1)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * lerp(0.86, 1.02, clamp((p.getY(i) - 1.1) / 2.6, 0, 1))); } return g; };
  const cable = (r, ...pts) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), 18, r, 7);
  /** a screw head with its hexagonal hole, looking along x or z (dir 1 or -1) */
  const screws = (parent, along, dir, list, r = 0.13) => {
    const off = (p, d) => (along === 'x' ? [p[0] + d * dir, p[1], p[2]] : [p[0], p[1], p[2] + d * dir]);
    add(parent, M.steel, ...list.map(p => rod(r, 0.1, ...off(p, 0.03), along)));
    add(parent, M.rubber, ...list.map(p => { const g = new THREE.CylinderGeometry(r * 0.5, r * 0.5, 0.04, 6); if (along === 'x') g.rotateZ(Math.PI / 2); else g.rotateX(Math.PI / 2); return g.translate(...off(p, 0.075)); }));
  };
  /** a servo motor: black case, split by a seam, with a metal horn on both sides of its shaft */
  function servo(parent, w, h, d, x, y, z, shaft = 0) {
    add(parent, M.ink, box(w, h, d, x, y, z, 0.12));
    add(parent, M.seam, box(w + 0.02, 0.05, d + 0.02, x, y + h * 0.28, z, 0.02), box(w + 0.02, 0.05, d + 0.02, x, y - h * 0.28, z, 0.02));
    add(parent, M.alu, rod(d * 0.34, w + 0.22, x, y + shaft, z, 'x'));
    add(parent, M.brass, rod(d * 0.13, w + 0.32, x, y + shaft, z, 'x'));
  }
  // body
  servo(body, 2.2, 1.1, 1.5, 0, 0.05, 0);
  add(body, M.alu, box(3.3, 0.16, 1.9, 0, 0.72, 0, 0.05), rod(0.55, 0.5, 0, 0.95, 0));
  add(body, M.shell, taper(box(4, 3.3, 2.9, 0, 2.75, 0, 0.75)));
  add(body, M.seam, ...[seam(4, 2.9, 0.75, 0, 1.9, 0), seam(2.9, 3.3, 0.75, 1.22, 2.75, 0, 'x'), seam(2.9, 3.3, 0.75, -1.22, 2.75, 0, 'x')].map(taper));
  add(body, M.ink, rod(0.78, 0.22, 0, 3.05, 1.42, 'z'), ...[0, 1, 2].map(i => box(1.1 - i * 0.22, 0.09, 0.14, 0, 1.92 - i * 0.18, 1.3, 0.04)));
  add(body, M.alu, new THREE.TorusGeometry(0.76, 0.07, 12, 40).translate(0, 3.05, 1.52));
  add(body, M.live, new THREE.TorusGeometry(0.5, 0.075, 12, 40).translate(0, 3.05, 1.54), rod(0.2, 0.05, 0, 3.05, 1.54, 'z')).castShadow = false;       // the light of its power core
  add(body, M.orange, ...[-1, 1].map(k => box(0.6, 0.13, 0.1, k * 1.42, 3.05, 1.45, 0.04)));
  screws(body, 'z', 1, [[-1.6, 3.85, 1.4], [1.6, 3.85, 1.4], [-1.15, 1.75, 1.2], [1.15, 1.75, 1.2]]);
  add(body, M.ink, box(2.7, 2.3, 0.9, 0, 2.7, -1.7, 0.2));                                // the battery on its back
  add(body, M.orange, box(2.72, 0.35, 0.92, 0, 3.2, -1.7, 0.15));
  add(body, M.red, cable(0.08, [0.5, 1.7, -1.9], [1.1, 0.9, -1.75], [0.95, 0.3, -0.7])); add(body, M.rubber, cable(0.08, [0.75, 1.7, -1.9], [1.35, 0.9, -1.7], [1.05, 0.15, -0.6]));
  for (const side of [-1, 1]) {                                                         // shoulder motors
    servo(body, 0.9, 1.35, 1.35, side * 2.3, 3.5, 0);
    screws(body, 'x', side, [[side * 2.76, 4.0, 0.48], [side * 2.76, 3.0, 0.48], [side * 2.76, 4.0, -0.48], [side * 2.76, 3.0, -0.48]], 0.1);
  }
  for (const side of [-1, 1]) {                                                         // armour over the shoulders
    const pad = (w, h, d, x, y, z, r) => box(w, h, d, x, y, z, r).rotateZ(-side * 0.22).translate(side * 2.72, 4.12, 0);
    add(body, M.shell, pad(1.75, 0.85, 1.95, 0, 0.12, 0, 0.38)); add(body, M.orange, pad(0.24, 0.5, 1.99, side * 0.42, 0.33, 0, 0.1)); add(body, M.ink, pad(1.5, 0.3, 1.7, 0, -0.3, 0, 0.12));
  }
  // legs
  const legs = [-1, 1].map(side => {
    const hip = node(duck), knee = node(hip, 0, -LEG, 0), foot = node(duck);
    servo(hip, 1, 1.5, 1.2, 0, -0.2, 0, 0.2);
    add(hip, M.alu, ...[-0.6, 0.6].map(x => box(0.13, LEG + 0.5, 0.75, x, -LEG / 2 - 0.05, 0, 0.05)));
    add(hip, M.shell, box(0.95, 1.35, 1.25, 0, -1.5, 0.12, 0.3));
    screws(hip, 'x', side, [[side * 0.67, -0.75, 0], [side * 0.67, -1.6, 0]], 0.1);
    servo(knee, 0.9, 1.15, 0.95, 0, -0.18, 0, 0.18);
    add(knee, M.shell, box(0.85, 1.5, 0.95, 0, -1.4, 0.05, 0.28));
    add(knee, M.alu, rod(0.13, LEG - 0.4, 0, -LEG / 2 - 0.2, -0.55), rod(0.3, 1, 0, -LEG, 0, 'x'));
    add(knee, M.rubber, cable(0.07, [side * 0.42, 0, -0.45], [side * 0.72, -0.9, -0.6], [side * 0.4, -1.9, -0.45]));
    add(foot, M.ink, box(1, 0.75, 1, 0, 0.95, -0.1, 0.2));
    add(foot, M.shell, box(1.65, 0.55, 2.7, 0, 0.5, 0.45, 0.25)); add(foot, M.orange, box(1.7, 0.16, 1.1, 0, 0.42, 1.28, 0.07));
    add(foot, M.rubber, box(1.8, 0.24, 2.85, 0, 0.14, 0.45, 0.1), ...[0, 1, 2, 3, 4].map(i => box(1.86, 0.12, 0.26, 0, 0.07, -0.65 + i * 0.55, 0.04)));
    screws(foot, 'z', 1, [[-0.5, 0.55, 1.79], [0.5, 0.55, 1.79]], 0.11);
    return { side, hip, knee, foot };
  });
  // neck and head
  const neck = [0, 1, 2].map(i => { const n = node(duck); add(n, M.ink, box(1.15 - i * 0.05, 0.42, 1.05, 0, 0, 0, 0.14)); add(n, M.alu, rod(0.17, 1.4, 0, 0, 0, 'x')); return n; });
  add(head, M.ink, box(1.9, 0.6, 1.9, 0, 0.1, 0, 0.18), box(2.2, 0.75, 1.1, 0, 0.62, 1.3, 0.24));
  add(head, M.shell, box(3.5, 2.75, 3.7, 0, 1.75, 0, 1.12), box(2.5, 0.6, 0.6, 0, 0.62, 1.62, 0.26));
  add(head, M.lens, slab(3.62, 2.75, 1.16, 1.12, 0.16).translate(0, 1.82, 0.56));                    // the visor goes round to its ears
  add(head, M.ink, slab(3.56, 2.9, 1.14, 1.36, 0.08).translate(0, 1.82, 0.42));
  add(head, M.seam, seam(3.7, 2.75, 1.12, 0, 1.75, 0, 'x'));
  add(head, M.ink, box(0.62, 0.16, 2.7, 0, 3.1, -0.25, 0.07)); add(head, M.orange, box(0.34, 0.2, 2.3, 0, 3.12, -0.25, 0.09));
  add(head, M.ink, ...[-0.55, 0, 0.55].map(x => box(0.34, 0.1, 0.1, x, 0.6, 1.92, 0.04)));
  for (const side of [-1, 1]) {
    add(head, M.ink, rod(0.66, 0.34, side * 1.78, 1.72, -0.35, 'x')); add(head, M.alu, rod(0.46, 0.44, side * 1.8, 1.72, -0.35, 'x'));
    add(head, M.orange, rod(0.2, 0.5, side * 1.8, 1.72, -0.35, 'x'));
    const fin = (w, h, d, y, r) => box(w, h, d, 0, y, 0, r).rotateX(-0.62).translate(side * 1.9, 1.85, -0.5);      // swept back
    add(head, M.ink, fin(0.16, 1.9, 0.62, 0.95, 0.07)); add(head, M.shell, fin(0.22, 1.5, 0.34, 0.95, 0.1));
  }
  const glow = node(head, 0, 1.86, 0.565), scan = node(head);                             // a bar of light across the visor, and a brighter spot that runs along it
  add(glow, M.live, slab(3.65, 2.78, 1.17, 0.13)).castShadow = false;
  add(scan, M.spark, box(0.5, 0.15, 0.05, 0, 0, 0, 0.024)).castShadow = false;

  // arms, each with a hand of four fingers and a thumb. A hand points along z, its back is up (y), and it grips in front of its palm
  const arms = [-1, 1].map(side => {
    const upper = node(duck), fore = node(duck), hand = node(duck);
    add(upper, M.alu, ...[-0.44, 0.44].map(x => box(0.12, UPPER + 0.3, 0.6, x, -UPPER / 2, 0, 0.05)));
    add(upper, M.shell, box(0.72, 1.5, 0.9, 0, -1.55, 0, 0.26)); add(upper, M.ink, rod(0.42, 1.05, 0, 0, 0, 'x'));
    screws(upper, 'x', side, [[side * 0.51, -0.75, 0], [side * 0.51, -2.35, 0]], 0.09);
    servo(fore, 0.72, 1, 0.78, 0, -0.12, 0, 0.12);
    add(fore, M.shell, box(0.8, 1.7, 0.86, 0, -1.5, 0, 0.3)); add(fore, M.seam, seam(0.8, 0.86, 0.29, 0, -1.1, 0));
    add(fore, M.alu, rod(0.27, 0.7, 0, -FORE + 0.35, 0)); add(fore, M.orange, rod(0.42, 0.14, 0, -2.42, 0));
    add(fore, M.rubber, cable(0.06, [side * 0.36, -0.3, -0.38], [side * 0.62, -1.3, -0.5], [side * 0.25, -2.6, -0.3]));
    add(hand, M.alu, rod(0.29, 0.5, 0, 0, 0, 'x'), box(0.55, 0.3, 0.5, 0, 0, 0.18, 0.08));
    add(hand, M.shell, box(1.35, 0.3, 1.05, 0, 0.1, 0.82, 0.13)); add(hand, M.ink, box(1.25, 0.32, 1, 0, -0.14, 0.82, 0.12));
    add(hand, M.alu, rod(0.13, 1.42, 0, 0, 1.36, 'x'));
    const finger = (parent, x, y, z, a, b, w) => {
      const one = node(parent, x, y, z), two = node(one, 0, 0, a);
      add(one, M.ink, box(w, w * 0.95, a, 0, 0, a / 2, 0.1)); add(one, M.alu, rod(w * 0.36, w + 0.07, 0, 0, a, 'x'));
      add(two, M.shell, box(w * 0.92, w * 0.85, b, 0, 0.02, b / 2, 0.11)); add(two, M.rubber, box(w * 0.8, 0.1, b * 0.62, 0, -w * 0.42, b * 0.62, 0.05));
      return [one, two];
    };
    const fingers = [-0.51, -0.17, 0.17, 0.51].map((x, i) => finger(hand, x, 0, 1.36, 0.62 + (i % 3 ? 0.08 : 0), 0.56, 0.27));
    const thumb = finger(hand, -side * 0.25, -0.38, 0.55, 0.75, 0.62, 0.33);
    return { side, upper, fore, hand, fingers, thumb, grip: V(), dir: V(), back: V() };
  });
  arms[0].hand.name = 'robot-hand';
  // what moves together and looks the same is drawn as one, and the smallest details throw no shadow
  const joints = []; duck.traverse(o => { if (o.isGroup) joints.push(o); });
  for (const g of joints) {
    const by = new Map();
    for (const c of g.children) if (c.isMesh) { if (!by.has(c.material)) by.set(c.material, []); by.get(c.material).push(c); }
    for (const [mat, list] of by) {
      const small = [M.steel, M.seam, M.live, M.spark, M.brass, M.lens].includes(mat);
      if (list.length > 1) { list[0].geometry = keep(mergeGeometries(list.map(c => c.geometry.toNonIndexed()))); g.remove(...list.slice(1)); }
      list[0].castShadow = !small;
    }
  }

  /** how the hands hold something: where each grips (from the middle of the grip, in world units), where its fingers point and where its back is */
  const RIGHT = 0, holdOf = {
    pinch: () => arms.map((a, i) => (i === RIGHT ? { at: V(), dir: V(0.12, -0.8, 0.6), back: V(0, 0.6, 0.8), flat: 0 } : null)),
    pen: () => arms.map((a, i) => (i === RIGHT ? { at: V(), dir: V(0.3, -0.12, 0.95), back: V(-0.95, 0.2, 0.3), flat: 0 } : null)),
    sides: (half, z) => arms.map(({ side }) => ({ at: V(side * half, 0, z), dir: V(-side * 0.05, -0.35, 0.93), back: V(side, 0.05, 0), flat: 1 })),
    edge: (half, z) => arms.map(({ side }) => ({ at: V(side * half, 0, z), dir: V(-side * 0.12, -0.3, 0.95), back: V(0, 0.95, 0.3), flat: 0 })),
  };

  // ================================================================ how to hold each part
  const spin = (v, a) => v.applyAxisAngle(UP, a);
  for (const it of items) {
    const { b, mid } = it;
    if (it.edge) {                                                                   // by the middle of its long side that is away from the viewer
      const back = spin(V(0, 0, -1), it.place), y0 = b.min.y + 0.2;
      let hit = null, k = it.deep / 2 - 0.2;
      for (; k > 0 && !hit; k -= 0.5) { ray.set(V(mid.x + back.x * k, b.max.y + 5, mid.z + back.z * k), V(0, -1, 0)); hit = ray.intersectObject(it.p.model, true).find(h => h.object.visible && h.point.y > y0); }
      const top = hit?.point.y ?? b.max.y;
      it.gap = clamp(top - b.min.y, 0.3, 1.5);
      it.grab = V(mid.x + back.x * k, top - it.gap / 2, mid.z + back.z * k);
    } else {
      it.gap = clamp(it.deep, 0.4, 1.5);
      it.grab = V(mid.x, Math.max(b.min.y + 0.35, b.max.y - (it.long <= 5 ? 0.7 : 1.4)), mid.z);
    }
    it.up = it.grab.y - b.min.y;                                                     // the grip is this far above the part's underside
    // something tiny goes between finger and thumb, a box between both hands, something large is held by its edge
    it.held = it.edge ? holdOf.edge(clamp(it.long / 2 - 1, 0.8, 2.6), -0.15) : it.long <= 5 && it.deep <= 2.4 ? holdOf.pinch() : it.long <= 5.6 ? holdOf.sides(it.long / 2, 0) : holdOf.edge(clamp(it.long / 2 - 0.7, 0.8, 2.6), -it.deep / 2);
  }

  // ================================================================ where the duck can stand: how high everything is, square by square
  const GX = Math.floor(bounds.min.x) - 1, GZ = Math.floor(bounds.min.z) - 1, NX = Math.ceil(bounds.max.x) - GX + 2, NZ = Math.ceil(bounds.max.z) - GZ + 2, high = new Float32Array(NX * NZ);
  const raise = (x, z, y) => { const i = Math.floor(x) - GX, j = Math.floor(z) - GZ; if (i >= 0 && j >= 0 && i < NX && j < NZ && y > high[j * NX + i]) high[j * NX + i] = y; };
  function solid(it) {
    it.p.model.traverseVisible(o => {
      const pos = o.isMesh && o.geometry.attributes.position; if (!pos) return;
      const ix = o.geometry.index, n = ix ? ix.count : pos.count, c = [V(), V(), V()];
      const world = o.matrixWorld, at = (v, i) => v.fromBufferAttribute(pos, ix ? ix.getX(i) : i).applyMatrix4(world);
      for (let i = 0; i + 2 < n; i += 3) {
        const [p, q, r] = [at(c[0], i), at(c[1], i + 1), at(c[2], i + 2)];
        raise(p.x, p.z, p.y); raise(q.x, q.z, q.y); raise(r.x, r.z, r.y);
        const area = (q.z - r.z) * (p.x - r.x) + (r.x - q.x) * (p.z - r.z); if (Math.abs(area) < 0.5) continue;
        for (let z = Math.floor(Math.min(p.z, q.z, r.z)) + 0.5; z < Math.max(p.z, q.z, r.z); z++) for (let x = Math.floor(Math.min(p.x, q.x, r.x)) + 0.5; x < Math.max(p.x, q.x, r.x); x++) {
          const u = ((q.z - r.z) * (x - r.x) + (r.x - q.x) * (z - r.z)) / area, w = ((r.z - p.z) * (x - r.x) + (p.x - r.x) * (z - r.z)) / area;
          if (u >= 0 && w >= 0 && u + w <= 1) raise(x, z, u * p.y + w * q.y + (1 - u - w) * r.y);
        }
      }
    });
  }
  const waiting = new Set(items.filter(i => !i.before));
  function under(x, z) {
    let y = 0; const i = Math.floor(x) - GX, j = Math.floor(z) - GZ;
    if (i >= 0 && j >= 0 && i < NX && j < NZ) y = high[j * NX + i];
    if (Math.abs(x - CX) < width / 2) for (const s of tiers) if (z <= s.z && z >= s.z - s.d - AISLE) y = Math.max(y, s.y);
    for (const it of waiting) if (Math.abs(x - it.store.x) < it.long / 2 && Math.abs(z - it.store.z) < it.deep / 2) y = Math.max(y, it.store.y + it.tall);
    return y;
  }
  const RING = [[0, 0], ...[0, 1, 2, 3, 4, 5, 6, 7].map(k => [1.6 * Math.sin(k * Math.PI / 4), 1.6 * Math.cos(k * Math.PI / 4)])];
  const ground = (x, z) => Math.max(...RING.map(([a, c]) => under(x + a, z + c)));

  // ================================================================ the plan
  const HIGH = 4.6;                                                                  // how high the hands carry something
  const T = { x: new Track(CX), z: new Track(FRONT - 5), y: new Track(tiers[0].y), az: new Track(0), tip: new Track(0), work: new Track(0), carry: new Track(HIGH), open: new Track(1), reach: new Track(0), quack: new Track(0) }, holds = [{ t: -1, held: holdOf.pinch() }];
  T.y.first = T.y.end = ground(CX, FRONT - 5);
  const drawn = [], penRides = [], focus = [[0, 0]];
  let now = 0.7, top = 0;
  const near = (a, to) => a + Math.round((to - a) / (2 * Math.PI)) * 2 * Math.PI;    // the same direction, without a needless full turn
  const stand = (tip, a) => [tip.x - R * Math.sin(a), tip.z - R * Math.cos(a)];
  const TALL = 11.5 * S, hop = (y, tip) => clamp(y, tip - TALL, tip + 0.6);                    // it hops for what is too high for its arms
  /** how badly a place to stand suits a grip: far below its feet or over its head */
  const strain = (feet, tip) => 4 * Math.max(0, feet - tip - 0.3) + 2 * Math.max(0, tip - feet - TALL);
  /** the height of the feet along a way: up in good time before every step, and down after it */
  function climb(way) {
    const raw = way.map(([x, z]) => ground(x, z)), n = raw.length, up = raw.map((_, i) => Math.max(...raw.slice(Math.max(0, i - 2), i + 3)));
    const soft = up.map((_, i) => { const l = up.slice(Math.max(0, i - 2), i + 3); return sum(l, v => v) / l.length; }), from = T.y.end;
    return soft.map((y, i) => (i === n - 1 ? raw[i] : lerp(from, y, Math.min(1, i / 3))));
  }
  /** walk until the hands are at tip, looking along a; steady: without turning on the way, for something large in the hands; held: how to take what is there */
  function walk(tip, a, { open = null, steady = false, end = true, held = null } = {}) {
    const [x1, z1] = stand(tip, a), x0 = T.x.end, z0 = T.z.end, dist = Math.hypot(x1 - x0, z1 - z0), a0 = T.az.end, n = Math.max(10, Math.ceil(dist));
    const turn = !steady && dist > 9, a1 = turn ? near(Math.atan2(x1 - x0, z1 - z0), a0) : a0, a2 = near(a, a1);
    const dur = 0.3 + dist / 70 + 0.14 * (Math.abs(a1 - a0) + Math.abs(a2 - a1)) / Math.PI, us = Array.from({ length: n + 1 }, (_, i) => i / n), k = u => ease(u) * 0.6 + u * 0.4;
    const way = us.map(u => [lerp(x0, x1, k(u)), lerp(z0, z1, k(u))]), t0 = now + 0.06, t1 = t0 + dur;
    T.x.path(t0, t1, way.map(w => w[0])); T.z.path(t0, t1, way.map(w => w[1])); T.y.path(t0, t1, climb(way).map((y, i) => (end ? Math.max(y, lerp(y, tip.y - TALL, ease((i / n - 0.6) / 0.4))) : y)));
    T.az.path(t0, t1, us.map(u => (turn ? (u < 0.5 ? lerp(a0, a1, ease(u / 0.28)) : lerp(a1, a2, ease((u - 0.68) / 0.32))) : lerp(a0, a2, ease(u)))));
    const off = Math.min(0.2, dur * 0.4);
    T.work.go(now, now + off, 0);
    if (end) { T.tip.go(now + off + 0.005, now + off + 0.01, tip.y); T.work.go(t1 - 0.12, t1 + 0.1, 1); }
    if (held || !end) { T.reach.go(now, now + off, 0); if (held) { holds.push({ t: now + off, held }); T.reach.go(Math.max(now + off + 0.01, t1 - 0.3), t1, 1); } }     // empty hands swing along
    if (open != null) T.open.go(t1 - 0.25, t1, open);
    now = t1 + 0.11;
  }
  const bite = v => { T.open.go(now, now + 0.09, v); now += 0.1; };
  for (const it of items) {
    // stand where the floor is lowest, and rather not with the back to the viewer
    const sides = it.edge ? [it.place] : [it.place, it.place + Math.PI], cost = a => ground(...stand(it.grab, a)) + strain(ground(...stand(it.grab, a)), it.grab.y) + (Math.cos(a) < -0.5 ? 2.5 : 0);
    it.a = sides.reduce((b, a) => (cost(a) < cost(b) ? a : b));
    it.hold = spin(it.grab.clone().sub(it.mid), -it.a).add(it.store).setY(it.store.y + it.up);
    const wide = it.gap + 0.8;
    T.carry.go(now, now + 0.15, HIGH);
    walk(it.hold, 0, { open: wide, held: it.held });
    bite(it.gap);
    it.t0 = now; waiting.delete(it);
    T.carry.go(now, now + 0.15, it.edge ? clamp(it.up + top + 1, HIGH, 6.2) : HIGH + clamp(it.up - 3, 0, 2.6));
    walk(it.grab, it.a, { steady: it.edge });
    it.t1 = now;
    bite(wide);
    solid(it); top = Math.max(top, it.b.max.y);
    for (const next of items) if (next.before === it) waiting.add(next);
  }
  for (const it of items) it.from = it.before ? it.before.t1 : -1;                    // a shared place on the steps is filled up again
  if (lines.length) focus.push([now, 0.2]);
  const TIP = 3.3;                                                                   // the hand holds a pen this far above its tip
  T.carry.go(now, now + 0.2, HIGH);
  for (const c of colors) {
    const pen = pens.get(c), ride = { pen, t0: 0, t1: 0 }, home = pen.at.clone().setY(pen.at.y + TIP);
    walk(home, 0, { open: 1.8, held: holdOf.pen() });
    bite(0.8);
    ride.t0 = now;
    // the wire that starts nearest goes next
    const todo = lines.filter(l => l.w.color === c).map(l => l.w); let here = null;
    while (todo.length) {
      const far = w => (here ? w.curve.getPointAt(0).distanceTo(here) : w.curve.getPointAt(0).x);
      const w = todo.splice(todo.reduce((b, x, i) => (far(x) < far(todo[b]) ? i : b), 0), 1)[0];
      const n = clamp(Math.round(w.length / 1.5), 12, 60), pts = Array.from({ length: n + 1 }, (_, i) => w.curve.getPointAt(i / n)), nib = pts.map(p => V(p.x, p.y + TIP, p.z));
      // look one way for the whole wire: the way with the lowest floor behind the pen
      const cost = a => sum(pts, p => { const y = ground(...stand(p, a)); return y + 3 * strain(y, p.y + TIP); }) / pts.length + 2 * (1 - Math.cos(a + 0.35)) + Math.abs(near(a, T.az.end) - T.az.end) * 0.6;
      const a = near(Array.from({ length: 16 }, (_, k) => k * Math.PI / 8).reduce((b, x) => (cost(x) < cost(b) ? x : b)), T.az.end);
      const way = pts.map(p => stand(p, a));
      if (!here || pts[0].distanceTo(here) > 20) walk(nib[0], a);
      else {                                                                         // a few steps from one wire to the next
        const dur = Math.max(0.22, Math.hypot(way[0][0] - T.x.end, way[0][1] - T.z.end) / 70 + 0.15), us = Array.from({ length: 11 }, (_, i) => ease(i / 10)), x0 = T.x.end, z0 = T.z.end;
        const step = us.map(u => [lerp(x0, way[0][0], u), lerp(z0, way[0][1], u)]);
        const feet = climb(step).map((y, i) => lerp(y, hop(y, nib[0].y), us[i])), over = T.tip.end;
        T.y.path(now, now + dur, feet); T.tip.path(now, now + dur, feet.map((y, i) => Math.max(lerp(over, nib[0].y, us[i]) + 1.8 * Math.sin(Math.PI * i / 10), y - 0.6)));     // the pen is lifted, and higher when it climbs over something
        T.x.path(now, now + dur, step.map(s => s[0])); T.z.path(now, now + dur, step.map(s => s[1])); T.az.go(now, now + dur, a);
        now += dur + 0.08;
      }
      const took = 0.2 + w.length / 62, k = i => ease(i / n) * 0.5 + i / n * 0.5, sample = list => Array.from({ length: n + 1 }, (_, i) => { const u = k(i) * n, j = Math.min(n - 1, Math.floor(u)); return lerp(list[j], list[j + 1], u - j); });
      for (const [track, list] of [[T.x, way.map(s => s[0])], [T.z, way.map(s => s[1])], [T.y, climb(way).map((y, i) => hop(y, nib[i].y))], [T.tip, nib.map(p => p.y)]]) track.path(now, now + took, sample(list));
      drawn.push({ w, t0: now, t1: now + took, u: u => ease(u) * 0.5 + u * 0.5 });
      now += took + 0.04;
      here = pts[n];
    }
    walk(home, 0);
    ride.t1 = now;
    bite(1.8);
    penRides.push(ride);
  }
  // done: it stands behind the finished circuit, hops for joy with its arms up, and its visor flashes
  const END = V(CX, 0, bounds.min.z - 3.5 + R);
  walk(END, 0, { end: false });
  const built = now, floor = T.y.end;
  let at = now + 0.15;
  for (const h of [2, 2, 1.2]) { T.y.go(at, at + 0.17, floor + h); T.quack.go(at, at + 0.15, 1); T.y.go(at + 0.17, at + 0.34, floor); T.quack.go(at + 0.2, at + 0.34, 0); at += 0.42; }
  for (const t of [at + 1, at + 1.3, at + 2.6]) { T.quack.go(t, t + 0.1, 1); T.quack.go(t + 0.12, t + 0.24, 0); }
  const rate = Math.max(PACE, built / LONGEST);
  // the steps it has taken by any moment, for its legs: longer steps when it is quicker, never more than five a second
  const TICK = 1 / 40, steps = [0];
  for (let i = 1, x = T.x.at(0), z = T.z.at(0), a = T.az.at(0); i < (built + 1) / TICK; i++) {
    const X = T.x.at(i * TICK), Z = T.z.at(i * TICK), A = T.az.at(i * TICK);
    const d = Math.hypot(X - x, Z - z) + 1.2 * Math.abs(A - a);
    steps.push(steps[i - 1] + d / (3 + d / TICK * rate / 5)); x = X; z = Z; a = A;
  }
  const walked = t => { const k = clamp(t / TICK, 0, steps.length - 1.001), i = Math.floor(k); return lerp(steps[i], steps[i + 1], k - i); };

  // ================================================================ show any moment of it
  const tcp = V(), m = new THREE.Matrix4(), m2 = new THREE.Matrix4(), scale = V(), spot = V();
  function putPart(it, x, y, z, turn) {
    m.makeTranslation(x, y, z).multiply(m2.makeRotationY(turn)).multiply(m2.makeTranslation(-it.grab.x, -it.grab.y, -it.grab.z)).multiply(it.home);
    m2.copy(it.p.model.parent.matrixWorld).invert().multiply(m).decompose(it.p.model.position, it.p.model.quaternion, scale);
  }
  const goHome = it => { it.p.model.position.copy(it.pos); it.p.model.quaternion.copy(it.quat); it.p.model.visible = true; };
  function showWire(w, u) {
    const g = w.mesh.geometry, n = g.index?.count ?? 0, tube = g.parameters?.tubularSegments ?? 1;
    w.mesh.visible = u > 0;
    g.setDrawRange(0, u >= 1 ? Infinity : Math.floor(n / tube) * Math.ceil(tube * u));
    w.ends[0].visible = u > 0; w.ends[1].visible = u >= 1;
  }
  const neckA = V(), neckB = V(), go = V(), A = V(), B = V(), C = V(), elbow = V(), wrist = V(), shoulder = V(), basis = new THREE.Matrix4(), LONG = UPPER + FORE - 0.05;
  const GRIP = [V(0, -0.72, 1.98), V(0, -0.42, 1.5)];                                   // where a hand grips, from its wrist: between the fingertips, or flat against its palm
  /** turn o so that its y runs along up and its x stays near side */
  const aim = (o, up, side) => { B.copy(up).normalize(); A.copy(side).addScaledVector(B, -side.dot(B)).normalize(); C.crossVectors(A, B); o.quaternion.setFromRotationMatrix(basis.makeBasis(A, B, C)); };
  const swingDir = V(), swingBack = V(), rest = V();
  function pose(real) {
    const t = Math.min(real, built / rate) * rate + Math.max(0, real - built / rate);     // the dance at the end is always at an easy pace
    const x = T.x.at(t), z = T.z.at(t), y = T.y.at(t), az = T.az.at(t), open = T.open.at(t);
    const up = lerp(T.carry.at(t), T.tip.at(t) - y, T.work.at(t)), fun = clamp((t - built) * 2, 0, 1);
    tcp.set(x + R * Math.sin(az), y + up, z + R * Math.cos(az));
    duck.position.set(x, y, z); duck.rotation.y = az;
    // legs: they step in whatever direction it moves
    const speed = (T.x.at(t + 0.03) - T.x.at(t - 0.03)) ** 2 + (T.z.at(t + 0.03) - T.z.at(t - 0.03)) ** 2, v = Math.sqrt(speed) / 0.06 + 1.2 * Math.abs(T.az.at(t + 0.03) - T.az.at(t - 0.03)) / 0.06;
    const stride = clamp(v / 12, 0, 1), run = clamp(v / 70, 0, 1), phase = walked(t) * Math.PI * 2, reach = T.reach.at(t), hands = up / S;
    go.set(T.x.at(t + 0.03) - T.x.at(t - 0.03), 0, T.z.at(t + 0.03) - T.z.at(t - 0.03)); if (go.lengthSq() > 1e-6) spin(go.normalize(), -az); else go.set(0, 0, 1);
    // it bends its knees and its back for something low, and its back a little more when its arms do not reach
    const low = clamp((6.4 - hands) / 6, 0, 1.25) * reach, hipY = HIP - 0.25 - 1.55 * Math.min(1, low) - 0.3 * stride + 0.28 * stride * Math.abs(Math.sin(phase)), sideways = stride * 0.07 * Math.sin(phase);
    let lean = 0.62 * low + 0.2 * run * go.z;
    let past = holds.length - 1; while (past > 0 && holds[past].t > t) past--;
    const held = holds[past].held;
    arms.forEach((arm, i) => {
      const { side, grip, dir, back } = arm, h = held[i], s = Math.sin(phase + (side > 0 ? 0 : Math.PI)) * stride;
      // empty: the arms hang with bent elbows and swing along, and go up at the end
      swingDir.set(-side * 0.15, -0.35 + 0.5 * s * run, 0.9); swingBack.set(side * 0.9, 0.4, 0);
      rest.set(side * (3 - 0.3 * run), hipY + 0.5 + 0.8 * run + 0.5 * s, 1.5 + 1.9 * s * (0.5 + 0.5 * run));
      if (!h && reach) rest.lerp(A.set(side * 2.9, hipY + 1.7, 2.5), reach);
      if (fun) { rest.lerp(A.set(side * (3.9 + 0.35 * Math.sin(real * 9)), 11.4 + 0.3 * Math.cos(real * 9), 0.9), fun); swingDir.lerp(A.set(side * 0.3, 1, 0.1), fun); swingBack.lerp(A.set(0, 0.1, -1), fun); }
      const k = h ? reach : 0;
      arm.k = k; arm.flat = h ? h.flat * k : 0;
      dir.copy(swingDir); back.copy(swingBack); grip.copy(rest);
      if (h) { dir.lerp(h.dir, k); back.lerp(h.back, k); }
      dir.normalize(); back.addScaledVector(dir, -back.dot(dir)).normalize();
      C.crossVectors(back, dir); basis.makeBasis(C, back, dir); arm.hand.quaternion.setFromRotationMatrix(basis);
      if (h) { A.copy(h.at).divideScalar(S); A.y += hands; A.z += R / S; B.copy(GRIP[h.flat]).applyQuaternion(arm.hand.quaternion); grip.lerp(A.sub(B), k); }       // from here on: where the wrist is
    });
    const setBody = () => { body.position.set(sideways * 2, hipY, -1.5 * Math.max(0, lean)); body.rotation.set(lean, 0, -sideways); body.updateMatrix(); };
    const shoulderAt = (i, out) => out.set(arms[i].side * 3.2, 3.5, 0).applyMatrix4(body.matrix);
    setBody();
    for (let n = 0; n < 5; n++) { const miss = Math.max(...arms.map((a, i) => a.grip.distanceTo(shoulderAt(i, shoulder)) - LONG)); if (miss <= 0) break; lean += miss * 0.24; setBody(); }
    for (const { side, hip, knee, foot } of legs) {
      const p = phase + (side > 0 ? Math.PI : 0), s = Math.sin(p) * lerp(1.1, 2.1, run) * stride, lift = Math.max(0, Math.cos(p)) * lerp(0.7, 1.7, run) * stride;
      foot.position.set(side * 1.3 + go.x * s * 0.6, lift, go.z * s - 0.1); foot.rotation.x = lift * 0.3 * go.z;
      const hz = body.position.z, dx = foot.position.x - side * 1.3, dy = hipY - (lift + 0.95), dz = foot.position.z - hz, d = Math.min(Math.hypot(dy, dz), LEG * 2 - 0.02), bend = Math.acos(d / (2 * LEG));
      hip.position.set(side * 1.3 + sideways * 2, hipY, hz);
      hip.rotation.set(-Math.atan2(dz, dy) - bend, 0, dx * 0.15); knee.rotation.x = 2 * bend;
    }
    arms.forEach((arm, i) => {
      const { side, upper, fore, hand, fingers, thumb, grip } = arm;
      shoulderAt(i, shoulder); wrist.copy(grip).sub(shoulder);
      const d = clamp(wrist.length(), 0.6, LONG); wrist.setLength(d);
      // the elbow points down, out and back
      const along = (UPPER * UPPER - FORE * FORE + d * d) / (2 * d), off = Math.sqrt(Math.max(0, UPPER * UPPER - along * along));
      A.copy(wrist).normalize(); B.set(side * (0.55 + 0.5 * fun), -0.7, -0.6); B.addScaledVector(A, -B.dot(A)).normalize();
      elbow.copy(shoulder).addScaledVector(A, along).addScaledVector(B, off);
      const hinge = go.crossVectors(B, A).normalize().clone(); wrist.add(shoulder);
      upper.position.copy(shoulder); fore.position.copy(elbow); hand.position.copy(wrist);
      neckA.copy(shoulder).sub(elbow); aim(upper, neckA, hinge); neckA.copy(elbow).sub(wrist); aim(fore, neckA, hinge);
      const o = lerp(0.35, clamp(open / S / 3.2, 0, 1), arm.k), f = arm.flat;
      for (const [one, two] of fingers) { one.rotation.x = lerp(0.42 - 0.72 * o, 0.05, f); two.rotation.x = lerp(0.85 - 0.4 * o, 0.15, f); }
      thumb[0].rotation.x = lerp(0.42 + 0.6 * o, -0.02, f); thumb[1].rotation.x = lerp(-0.3 - 0.2 * o, 0, f);
    });
    // the head sits on the neck and looks at the work
    neckA.set(0, 4.45, 0).applyMatrix4(body.matrix); head.position.copy(neckA); head.position.y += 1.15; head.position.z += 0.25 + 0.5 * lean;
    const down = clamp(Math.atan2(head.position.y + 2 - hands, R / S - head.position.z - 1.5), -0.2, 0.75) * reach;
    head.rotation.set(down * 0.8 + 0.06 * run - 0.12 * fun, 0, fun * 0.12 * Math.sin(real * 5));
    const look = 0.85 * Math.sin(real * 2.4);
    scan.position.set(look * 0.68, 1.86, 1.965); glow.scale.y = 1 + 2.2 * T.quack.at(t);
    neckB.copy(head.position);
    neck.forEach((n, i) => { n.position.lerpVectors(neckA, neckB, (i + 0.4) / 3); n.rotation.x = lerp(lean, head.rotation.x, i / 2); });
    for (const it of items) {
      if (t >= it.t1) { goHome(it); continue; }
      it.p.model.visible = t > it.from;
      if (t < it.t0) putPart(it, it.hold.x, it.hold.y, it.hold.z, -it.a);
      else putPart(it, tcp.x, tcp.y, tcp.z, az - it.a);
    }
    for (const { g: pg, at: home } of pens.values()) pg.position.copy(home);
    for (const p of penRides) if (t >= p.t0 && t < p.t1) p.pen.g.position.copy(spot.copy(tcp).addScaledVector(UP, -TIP));
    for (const l of drawn) showWire(l.w, t <= l.t0 ? 0 : t >= l.t1 ? 1 : Math.max(0.001, l.u((t - l.t0) / (l.t1 - l.t0))));
    return tcp;
  }
  function settle() { items.forEach(goHome); for (const l of drawn) showWire(l.w, 1); }

  // everything, for the camera and the shadows
  const all = new THREE.Box3(V(X0, 0, BACK), V(X0 + width, last.y + 11, bounds.max.z)).union(bounds);
  const light = { pos: sun.position.clone(), aim: sun.target.position.clone(), cam: ['left', 'right', 'top', 'bottom', 'far'].map(k => [k, sun.shadow.camera[k]]) };
  const middle = all.getCenter(V()).setY(0), half = all.getSize(V()).length() / 2 + 6;
  sun.target.position.copy(middle); sun.target.updateMatrixWorld();
  sun.position.copy(light.pos).multiplyScalar(Math.max(1, half / 62)).add(middle);
  Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, far: 200 + half * 3 }); sun.shadow.camera.updateProjectionMatrix();
  scene.add(root);

  return {
    root, pose, settle,
    // what has to be in the picture: while it works, and at the end
    views: [[new THREE.Box3(V(X0, 0, BACK + 4), V(X0 + width, last.y + 8, FRONT)), bounds], [bounds.clone().union(new THREE.Box3(V(CX - 4, 0, bounds.min.z - 7), V(CX + 4, 10.5, bounds.min.z)))]],
    end: built / rate,
    /** how far the camera has moved in on the circuit: 0 shows the rack too, 1 only the finished circuit */
    closer(real) {
      const t = real * rate; let k = 0;
      for (const [t0, v] of focus) k = lerp(k, v, ease((t - t0) / (2.5 * rate)));
      return lerp(k, 1, ease((real - built / rate - 2.2) / 2.4));
    },
    remove() {
      settle();
      scene.remove(root);
      trash.forEach(o => o.dispose());
      sun.position.copy(light.pos); sun.target.position.copy(light.aim); sun.target.updateMatrixWorld();
      for (const [k, v] of light.cam) sun.shadow.camera[k] = v;
      sun.shadow.camera.updateProjectionMatrix();
    },
  };
}
