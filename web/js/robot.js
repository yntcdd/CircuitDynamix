// The robot of the "Animate with robot" screen: a tiny duck on two legs. It takes every part of the circuit in its bill from
// a low set of steps behind the table, waddles over, puts it in its place, and draws each wire with a wire pen. It works for any
// circuit: the whole performance is planned first (the plan), and then shown for any moment (pose).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), { clamp, lerp } = THREE.MathUtils;
const ease = u => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * u * (u * (u * 6 - 15) + 10));
const LONGEST = 60;                 // seconds, however large the circuit is
const PACE = 1.25;                  // how much quicker than the plan a small circuit is built
const R = 7;                        // from the middle of the duck to the tip of its bill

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
    shell: paint('#f1e8d8', 0.45), ink: paint('#1d2023', 0.55), orange: paint('#ff7417', 0.42), sole: paint('#ffab1c', 0.5), face: paint('#b7b5ae', 0.6),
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
  const CX = (bounds.min.x + bounds.max.x) / 2, FRONT = bounds.min.z - 5, STEP = 2.2, AISLE = 10;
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
    g.scale.setScalar(0.72);
    add(g, M.steel, rod(0.12, 1.8, 0, 0.9, 0, 'y', 0.45), rod(0.5, 2.2, 0, 2.9));
    add(g, M.white, rod(1, 1, 0, 4.3), rod(1, 0.8, 0, 8.4));
    add(g, paint(c, 0.4), rod(1.12, 3.4, 0, 6.4));
    g.position.copy(at);
    return [c, { g, at }];
  }));

  // ---- the duck: 15 high, looking along z
  const duck = node(root), body = node(duck), head = node(duck), jaw = node(head, 0, -0.75, 0.2), HIP = 5.4, LEG = 2.75;
  const narrow = g => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * lerp(1, 0.7, clamp((p.getZ(i) - 2.5) / 3.7, 0, 1))); return g; };
  add(body, M.shell, box(5.2, 3.3, 6, 0, 1.7, -0.5, 1.15), box(2.2, 1, 2.4, 0, 0, 0, 0.45).rotateX(0.6).translate(0, 3, -3.9));
  add(body, M.ink, box(3.6, 1.5, 3.8, 0, -0.1, -0.2, 0.4), rod(1.25, 0.7, 0, 3.3, 1));
  add(body, M.steel, rod(0.8, 4.7, 0, -0.1, 0, 'x'));
  const legs = [-1, 1].map(side => {
    const hip = node(duck), knee = node(hip, 0, -LEG, 0), foot = node(duck);
    add(hip, M.shell, box(1.3, 3.7, 2.7, side * 0.75, -1.2, 0, 0.6));
    add(hip, M.ink, box(1.1, 3.2, 1.5, -side * 0.2, -1.3, 0, 0.35), rod(0.75, 1.7, 0, -LEG, 0, 'x'));
    add(knee, M.ink, box(1.1, LEG + 0.4, 1.2, 0, -LEG / 2, 0, 0.35));
    add(knee, M.steel, rod(0.5, 1.5, 0, -LEG, 0, 'x'));
    add(foot, M.orange, box(2.7, 1.2, 4, 0, 0.75, 0.6, 0.5), box(1.9, 1, 1.7, 0, 1.3, -0.1, 0.4));
    add(foot, M.sole, box(2.9, 0.6, 4.2, 0, 0.3, 0.6, 0.28));
    return { side, hip, knee, foot };
  });
  const neck = [0, 1, 2, 3].map(i => { const n = node(duck); add(n, M.ink, box(2.3 - i * 0.1, 1.25, 2.1, 0, 0, 0, 0.35)); add(n, M.steel, rod(0.42, 2.5, 0, 0, 0, 'x')); return n; });
  add(head, M.shell, box(6.8, 5.6, 7.2, 0, 2.4, 0.5, 2.3), box(6.8, 2.4, 6.4, 0, 0.9, 0.3, 0.7));
  add(head, M.face, box(5.5, 3.7, 0.5, 0, 2.05, 3.95, 0.24));
  add(head, M.orange, narrow(box(7.1, 0.75, 7.6, 0, -0.3, 2.4, 0.33)), rod(0.75, 7.4, 0, 0, -0.2, 'x'));
  add(jaw, M.orange, narrow(box(6.7, 0.6, 5.9, 0, -0.3, 3, 0.28)));
  add(head, M.shell, ...[-0.5, 0, 0.5].map(k => new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V(k * 0.5, 4.9, -0.4), V(k * 0.9, 6.3, -0.5), V(k * 2, 6.6 - Math.abs(k), -1.7)), 10, 0.2, 8)));
  const eye = node(head, -0.35, 2.25, 4.2);
  add(eye, M.orange, new THREE.TorusGeometry(1.2, 0.42, 18, 40));
  add(eye, M.glass, rod(1.15, 0.5, 0, 0, 0, 'z'));
  add(eye, M.spark, new THREE.SphereGeometry(0.3, 16, 12).translate(-0.4, 0.45, 0.22), new THREE.SphereGeometry(0.14, 12, 8).translate(0.35, -0.35, 0.24)).castShadow = false;
  add(head, M.glass, box(0.75, 0.42, 0.3, 1.85, 2.25, 4.15, 0.14));
  const BILL = V(0, -0.75, 6.2), hand = node(head, BILL.x, BILL.y, BILL.z);
  hand.name = 'robot-hand';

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
      it.grab = V(mid.x, Math.max(b.min.y + 0.35, b.max.y - 1.4), mid.z);
    }
    it.up = it.grab.y - b.min.y;                                                     // the tip of the bill is this far above the part's underside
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
  const RING = [[0, 0], ...[0, 1, 2, 3, 4, 5, 6, 7].map(k => [2.3 * Math.sin(k * Math.PI / 4), 2.3 * Math.cos(k * Math.PI / 4)])];
  const ground = (x, z) => Math.max(...RING.map(([a, c]) => under(x + a, z + c)));

  // ================================================================ the plan
  const HIGH = 9;                                                                    // how high the bill is while the duck walks
  const T = { x: new Track(CX), z: new Track(FRONT - 5), y: new Track(tiers[0].y), az: new Track(0), tip: new Track(0), work: new Track(0), carry: new Track(HIGH), open: new Track(0) };
  T.y.first = T.y.end = ground(CX, FRONT - 5);
  const drawn = [], penRides = [], focus = [[0, 0]];
  let now = 0.7, top = 0;
  const near = (a, to) => a + Math.round((to - a) / (2 * Math.PI)) * 2 * Math.PI;    // the same direction, without a needless full turn
  const stand = (tip, a) => [tip.x - R * Math.sin(a), tip.z - R * Math.cos(a)];
  /** the height of the feet along a way: up in good time before every step, and down after it */
  function climb(way) {
    const raw = way.map(([x, z]) => ground(x, z)), n = raw.length, up = raw.map((_, i) => Math.max(...raw.slice(Math.max(0, i - 2), i + 3)));
    const soft = up.map((_, i) => { const l = up.slice(Math.max(0, i - 2), i + 3); return sum(l, v => v) / l.length; }), from = T.y.end;
    return soft.map((y, i) => (i === n - 1 ? raw[i] : lerp(from, y, Math.min(1, i / 3))));
  }
  /** walk until the bill is over tip, looking along a; steady: without turning on the way, for something large in the bill */
  function walk(tip, a, { open = null, steady = false, end = true } = {}) {
    const [x1, z1] = stand(tip, a), x0 = T.x.end, z0 = T.z.end, dist = Math.hypot(x1 - x0, z1 - z0), a0 = T.az.end, n = Math.max(10, Math.ceil(dist));
    const turn = !steady && dist > 9, a1 = turn ? near(Math.atan2(x1 - x0, z1 - z0), a0) : a0, a2 = near(a, a1);
    const dur = 0.42 + dist / 44 + 0.22 * (Math.abs(a1 - a0) + Math.abs(a2 - a1)) / Math.PI, us = Array.from({ length: n + 1 }, (_, i) => i / n), k = u => ease(u) * 0.6 + u * 0.4;
    const way = us.map(u => [lerp(x0, x1, k(u)), lerp(z0, z1, k(u))]), t0 = now + 0.12, t1 = t0 + dur;
    T.x.path(t0, t1, way.map(w => w[0])); T.z.path(t0, t1, way.map(w => w[1])); T.y.path(t0, t1, climb(way));
    T.az.path(t0, t1, us.map(u => (turn ? (u < 0.5 ? lerp(a0, a1, ease(u / 0.28)) : lerp(a1, a2, ease((u - 0.68) / 0.32))) : lerp(a0, a2, ease(u)))));
    T.work.go(now, now + 0.28, 0);
    if (end) { T.tip.go(now + 0.285, now + 0.29, tip.y); T.work.go(t1 - 0.2, t1 + 0.12, 1); }
    if (open != null) T.open.go(t1 - 0.3, t1, open);
    now = t1 + 0.14;
  }
  const bite = v => { T.open.go(now, now + 0.12, v); now += 0.14; };
  for (const it of items) {
    // stand where the floor is lowest, and rather not with the back to the viewer
    const sides = it.edge ? [it.place] : [it.place, it.place + Math.PI], cost = a => ground(...stand(it.grab, a)) + (Math.cos(a) < -0.5 ? 2.5 : 0);
    it.a = sides.reduce((b, a) => (cost(a) < cost(b) ? a : b));
    it.hold = spin(it.grab.clone().sub(it.mid), -it.a).add(it.store).setY(it.store.y + it.up);
    const wide = Math.min(2.2, it.gap + 0.9);
    T.carry.go(now, now + 0.2, HIGH);
    walk(it.hold, 0, { open: wide });
    bite(it.gap);
    it.t0 = now; waiting.delete(it);
    T.carry.go(now, now + 0.2, it.edge ? clamp(it.up + top + 1, HIGH, 14) : HIGH + clamp(it.up - 5, 0, 5));
    walk(it.grab, it.a, { steady: it.edge });
    it.t1 = now;
    bite(wide);
    solid(it); top = Math.max(top, it.b.max.y);
    for (const next of items) if (next.before === it) waiting.add(next);
  }
  for (const it of items) it.from = it.before ? it.before.t1 : -1;                    // a shared place on the steps is filled up again
  if (lines.length) focus.push([now, 0.2]);
  const TIP = 4;                                                                     // the bill holds a pen this far above its tip
  T.carry.go(now, now + 0.2, HIGH);
  for (const c of colors) {
    const pen = pens.get(c), ride = { pen, t0: 0, t1: 0 }, home = pen.at.clone().setY(pen.at.y + TIP);
    walk(home, 0, { open: 1.9 });
    bite(1.1);
    ride.t0 = now;
    // the wire that starts nearest goes next
    const todo = lines.filter(l => l.w.color === c).map(l => l.w); let here = null;
    while (todo.length) {
      const far = w => (here ? w.curve.getPointAt(0).distanceTo(here) : w.curve.getPointAt(0).x);
      const w = todo.splice(todo.reduce((b, x, i) => (far(x) < far(todo[b]) ? i : b), 0), 1)[0];
      const n = clamp(Math.round(w.length / 1.5), 12, 60), pts = Array.from({ length: n + 1 }, (_, i) => w.curve.getPointAt(i / n)), nib = pts.map(p => V(p.x, p.y + TIP, p.z));
      // look one way for the whole wire: the way with the lowest floor behind the pen
      const cost = a => sum(pts, p => ground(...stand(p, a))) / pts.length + 2 * (1 - Math.cos(a + 0.35)) + Math.abs(near(a, T.az.end) - T.az.end) * 0.6;
      const a = near([0, 1, 2, 3, 4, 5, 6, 7].map(k => k * Math.PI / 4).reduce((b, x) => (cost(x) < cost(b) ? x : b)), T.az.end);
      const way = pts.map(p => stand(p, a));
      if (!here || pts[0].distanceTo(here) > 20) walk(nib[0], a);
      else {                                                                         // a few steps from one wire to the next
        const dur = Math.max(0.3, Math.hypot(way[0][0] - T.x.end, way[0][1] - T.z.end) / 44 + 0.2), us = Array.from({ length: 11 }, (_, i) => ease(i / 10)), x0 = T.x.end, z0 = T.z.end;
        const step = us.map(u => [lerp(x0, way[0][0], u), lerp(z0, way[0][1], u)]);
        T.y.path(now, now + dur, climb(step)); T.x.path(now, now + dur, step.map(s => s[0])); T.z.path(now, now + dur, step.map(s => s[1])); T.az.go(now, now + dur, a);
        T.tip.go(now, now + dur * 0.4, Math.max(T.tip.end, nib[0].y) + 2.5); T.tip.go(now + dur * 0.6, now + dur + 0.08, nib[0].y);
        now += dur + 0.1;
      }
      const took = 0.28 + w.length / 40, k = i => ease(i / n) * 0.5 + i / n * 0.5, sample = list => Array.from({ length: n + 1 }, (_, i) => { const u = k(i) * n, j = Math.min(n - 1, Math.floor(u)); return lerp(list[j], list[j + 1], u - j); });
      for (const [track, list] of [[T.x, way.map(s => s[0])], [T.z, way.map(s => s[1])], [T.y, climb(way)], [T.tip, nib.map(p => p.y)]]) track.path(now, now + took, sample(list));
      drawn.push({ w, t0: now, t1: now + took, u: u => ease(u) * 0.5 + u * 0.5 });
      now += took + 0.04;
      here = pts[n];
    }
    walk(home, 0);
    ride.t1 = now;
    bite(1.9);
    penRides.push(ride);
  }
  // done: it stands behind the finished circuit, hops for joy and quacks
  const END = V(CX, 0, bounds.min.z - 4.5 + R);
  T.open.go(now, now + 0.2, 0);
  walk(END, 0, { end: false });
  const built = now, floor = T.y.end;
  let at = now + 0.15;
  for (const h of [2.6, 2.6, 1.6]) { T.y.go(at, at + 0.17, floor + h); T.open.go(at, at + 0.15, 2.4); T.y.go(at + 0.17, at + 0.34, floor); T.open.go(at + 0.2, at + 0.34, 0); at += 0.42; }
  for (const t of [at + 1, at + 1.3, at + 2.6]) { T.open.go(t, t + 0.1, 2); T.open.go(t + 0.12, t + 0.24, 0); }
  const rate = Math.max(PACE, built / LONGEST);
  // the steps it has taken by any moment, for its legs
  const TICK = 1 / 40, steps = [0];
  for (let i = 1, x = T.x.at(0), z = T.z.at(0), a = T.az.at(0); i < (built + 1) / TICK; i++) {
    const X = T.x.at(i * TICK), Z = T.z.at(i * TICK), A = T.az.at(i * TICK);
    steps.push(steps[i - 1] + Math.hypot(X - x, Z - z) + 1.6 * Math.abs(A - a)); x = X; z = Z; a = A;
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
  const neckA = V(), neckB = V(), joint = V(), pull = V(), go = V();
  function pose(real) {
    const t = Math.min(real, built / rate) * rate + Math.max(0, real - built / rate);     // the dance at the end is always at an easy pace
    const x = T.x.at(t), z = T.z.at(t), y = T.y.at(t), az = T.az.at(t), open = T.open.at(t);
    const up = lerp(T.carry.at(t), T.tip.at(t) - y, T.work.at(t)), fun = clamp((t - built) * 2, 0, 1);
    tcp.set(x + R * Math.sin(az), y + up, z + R * Math.cos(az));
    duck.position.set(x, y, z); duck.rotation.y = az;
    // legs: one step for every few units it moves, in whatever direction that is
    const speed = (walked(t + 0.03) - walked(t - 0.03)) / 0.06, stride = clamp(speed / 14, 0, 1), phase = walked(t) / 7.5 * Math.PI * 2;
    go.set(T.x.at(t + 0.03) - T.x.at(t - 0.03), 0, T.z.at(t + 0.03) - T.z.at(t - 0.03)); if (go.lengthSq() > 1e-6) spin(go.normalize(), -az); else go.set(0, 0, 1);
    const low = clamp((8 - up) / 8, 0, 1.4), lean = 0.3 * low, hipY = HIP - 1.5 * Math.min(1, low) - 0.25 * stride * Math.abs(Math.sin(phase)), sideways = stride * 0.13 * Math.sin(phase);
    body.position.set(sideways * 3, hipY, 0); body.rotation.set(lean, 0, -sideways + fun * 0.05 * Math.sin(real * 5));
    for (const { side, hip, knee, foot } of legs) {
      const p = phase + (side > 0 ? Math.PI : 0), s = Math.sin(p) * 1.8 * stride, lift = Math.max(0, Math.cos(p)) * 1.3 * stride;
      foot.position.set(side * 1.95 + go.x * s * 0.7, lift, go.z * s - 0.1); foot.rotation.x = lift * 0.18;
      const dx = foot.position.x - side * 1.95, dy = hipY - 0.1 - (lift + 1.1), dz = foot.position.z, d = Math.min(Math.hypot(dy, dz), LEG * 2 - 0.02), bend = Math.acos(d / (2 * LEG));
      hip.position.set(side * 1.95 + sideways * 3, hipY - 0.1, 0);
      hip.rotation.set(-Math.atan2(dz, dy) - bend, 0, dx * 0.15); knee.rotation.x = 2 * bend;
    }
    // the head goes where the bill has to be, and the neck follows
    const nod = up > 8.5 ? -0.05 * (up - 8.5) : clamp((8.5 - up) / 7.5, 0, 1.2) * 1.0;
    head.rotation.set(nod, 0, 0);
    joint.copy(BILL).applyEuler(head.rotation); head.position.set(-joint.x, up - joint.y, R - joint.z);
    jaw.rotation.x = open / 6;
    neckA.set(0, 3.4, 1).applyEuler(body.rotation).add(body.position); neckB.set(0, 0.2, -1).applyEuler(head.rotation).add(head.position); pull.copy(neckA).lerp(neckB, 0.5); pull.z -= 1.1;
    neck.forEach((n, i) => {
      const u = (i + 0.35) / 3.6, v = 1 - u;
      n.position.set(0, 0, 0).addScaledVector(neckA, v * v).addScaledVector(pull, 2 * u * v).addScaledVector(neckB, u * u);
      n.rotation.x = Math.atan2(neckB.z - neckA.z, Math.max(0.5, neckB.y - neckA.y)) * 0.6 + lerp(lean, nod, u) * 0.4;
    });
    eye.scale.y = real % 3.4 > 3.25 ? 0.12 : 1;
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
  const all = new THREE.Box3(V(X0, 0, BACK), V(X0 + width, last.y + 18, bounds.max.z)).union(bounds);
  const light = { pos: sun.position.clone(), aim: sun.target.position.clone(), cam: ['left', 'right', 'top', 'bottom', 'far'].map(k => [k, sun.shadow.camera[k]]) };
  const middle = all.getCenter(V()).setY(0), half = all.getSize(V()).length() / 2 + 6;
  sun.target.position.copy(middle); sun.target.updateMatrixWorld();
  sun.position.copy(light.pos).multiplyScalar(Math.max(1, half / 62)).add(middle);
  Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, far: 200 + half * 3 }); sun.shadow.camera.updateProjectionMatrix();
  scene.add(root);

  return {
    root, pose, settle,
    // what has to be in the picture: while it works, and at the end
    views: [[new THREE.Box3(V(X0, 0, BACK + 4), V(X0 + width, last.y + 10, FRONT)), bounds], [bounds.clone().union(new THREE.Box3(V(CX - 4, 0, bounds.min.z - 9), V(CX + 4, 17, bounds.min.z)))]],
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
