// Some models come as one solid piece, also where the real thing has a lever, a knob, a stick or keys. This takes those pieces loose, once for
// every kind of part, so that the editor can move them (see "working a part by hand" in main.js).

/** what comes loose: the separate pieces of the model for which `is` holds; at: the point around which they move */
const LOOSE = {
  toggle: { role: 'tumbler', at: [0, 1.9, 0.03], is: b => b.min[1] > 1.85 },
  rotary: { role: 'knob', at: [0, 2.6, 1.05], is: b => b.min[1] > 2.55 },
  rotaryencoder: { role: 'knob', at: [0, 2.66, 1.05], is: b => b.min[1] > 2.6 },
  supply: { role: 'knob', at: [3.6, 3.75, 5], is: b => b.min[2] > 4.99 && b.max[2] > 6 },          // on the front, with a scale around it
  isource: { role: 'knob', at: [3.6, 3.75, 5], is: b => b.min[2] > 4.99 && b.max[2] > 6 },
  joystick: { role: 'stick', at: [0, 1.9, 1.05], is: b => b.min[1] > 2.3 },
  keypad44: { role: 'key', each: true, is: b => b.min[1] > 1.05 && b.max[0] - b.min[0] < 2 },
};

/** the separate pieces of a mesh, each with its triangles and its size as seen from the root of the model */
function pieces(T, mesh, toRoot) {
  const pos = mesh.geometry.attributes.position, index = mesh.geometry.index, count = index ? index.count : pos.count, v = new T.Vector3();
  const seen = new Map(), up = [], at = [], own = new Int32Array(pos.count);
  const top = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(toRoot);
    const key = `${Math.round(v.x * 200)},${Math.round(v.y * 200)},${Math.round(v.z * 200)}`;
    if (!seen.has(key)) { seen.set(key, up.length); up.push(up.length); at.push(v.toArray()); }
    own[i] = seen.get(key);
  }
  const corner = i => (index ? index.getX(i) : i);
  for (let i = 0; i < count; i += 3) { const a = top(own[corner(i)]); up[top(own[corner(i + 1)])] = a; up[top(own[corner(i + 2)])] = top(a); }
  const found = new Map(), of = i => { const k = top(i); if (!found.has(k)) found.set(k, { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9], tris: [] }); return found.get(k); };
  at.forEach((p, i) => { const b = of(i); for (let j = 0; j < 3; j++) { b.min[j] = Math.min(b.min[j], p[j]); b.max[j] = Math.max(b.max[j], p[j]); } });
  for (let i = 0; i < count; i += 3) of(own[corner(i)]).tris.push(corner(i), corner(i + 1), corner(i + 2));
  return [...found.values()];
}
/** a geometry with only these triangles, and only the points they use */
function only(T, geometry, tris) {
  const g = new T.BufferGeometry(), now = new Map(), used = [];
  const index = tris.map(i => { if (!now.has(i)) { now.set(i, used.length); used.push(i); } return now.get(i); });
  for (const [name, a] of Object.entries(geometry.attributes)) {
    const out = new Float32Array(used.length * a.itemSize);
    used.forEach((i, n) => { for (let j = 0; j < a.itemSize; j++) out[n * a.itemSize + j] = a.getComponent(i, j); });
    g.setAttribute(name, new T.BufferAttribute(out, a.itemSize));
  }
  return g.setIndex(index);
}

/** takes the moving pieces of this model loose: they get a node of their own, with userData.role */
export function loosen(T, scene, type) {
  const rule = LOOSE[type]; if (!rule) return;
  scene.updateMatrixWorld(true);
  const toRoot = scene.matrixWorld.clone().invert(), meshes = []; scene.traverse(o => { if (o.isMesh) meshes.push(o); });
  const nodes = [];
  const node = at => { const n = new T.Group(); n.position.fromArray(at); n.userData.role = rule.role; n.name = `Loose_${rule.role}`; scene.add(n); nodes.push(n); return n; };
  let shared = null;
  for (const mesh of meshes) {
    const local = toRoot.clone().multiply(mesh.matrixWorld), all = pieces(T, mesh, local), loose = all.filter(rule.is); if (!loose.length) continue;
    const move = (to, list) => {
      const m = new T.Mesh(only(T, mesh.geometry, list.flatMap(b => b.tris)), mesh.material); m.name = `${mesh.name}_loose`;
      new T.Matrix4().makeTranslation(...to.position.toArray().map(q => -q)).multiply(local).decompose(m.position, m.quaternion, m.scale); to.add(m);
    };
    if (rule.each) for (const b of loose) move(node([0, 1, 2].map(j => (b.min[j] + b.max[j]) / 2)), [b]);
    else move(shared ??= node(rule.at), loose);
    const rest = all.filter(b => !loose.includes(b)); if (rest.length) mesh.geometry = only(T, mesh.geometry, rest.flatMap(b => b.tris)); else mesh.removeFromParent();
  }
  // keys are numbered as they are read: along the first row, then the next one
  if (rule.each) nodes.sort((a, b) => (Math.abs(a.position.z - b.position.z) > 0.5 ? a.position.z - b.position.z : a.position.x - b.position.x)).forEach((n, i) => { n.userData.key = i; });
}

/** which way the mark on the knob of a rotary switch points at each position */
export const ROTARY_AT = { 1: 1.83, 2: 1.08, 3: -1.08, 4: -1.83 };
export const DETENT = Math.PI / 8;                       // an encoder clicks this often: 16 steps a turn

/** what the knob on the front of a power supply sets: the property, and its value for how far the knob is turned (0 to 1, three quarters of a
 *  turn) and back. The voltage goes up evenly; the current goes from 1 mA to 4 A, so it grows by the same factor with every step */
export const DIALS = {
  supply: { prop: 'volts', at: k => Math.round(k * 300) / 10, from: v => v / 30 },
  isource: { prop: 'amps', at: k => +(0.001 * 4000 ** k).toPrecision(2), from: v => Math.log(Math.max(v, 0.001) / 0.001) / Math.log(4000) },
};
export const dialOf = p => Math.max(0, Math.min(1, DIALS[p.type].from(+p.props[DIALS[p.type].prop] || 0)));

const near = (v, to, k) => v + (to - v) * k;
/** moves the loose pieces of a part towards where they belong; k: 1 is at once */
export function poseLoose(p, k) {
  if (p.type === 'rotary' && p.knob) p.knob.rotation.y = near(p.knob.rotation.y, ROTARY_AT[Math.max(1, Math.min(4, Math.round(p.props.position ?? 1)))], k);
  else if (DIALS[p.type] && p.knob) p.knob.rotation.z = near(p.knob.rotation.z, (0.5 - dialOf(p)) * Math.PI * 1.5, k);
  else if (p.type === 'rotaryencoder' && p.knob) {
    const step = Math.max(0, Math.min(3, Math.round(p.props.turn ?? 0))), off = (((step - (p.dial ?? 0)) % 4) + 4) % 4;
    p.dial = (p.dial ?? 0) + (off === 3 ? -1 : off);     // set some other way than by hand: it takes the shortest way there
    p.knob.rotation.y = near(p.knob.rotation.y, -p.dial * DETENT, k);
    p.knob.position.y = near(p.knob.position.y, 2.66 - (p.props.pressed ? 0.12 : 0), k);
  } else if (p.type === 'joystick' && p.stick) {
    p.stick.rotation.z = near(p.stick.rotation.z, -((p.props.x ?? 50) - 50) / 50 * 0.42, k);
    p.stick.rotation.x = near(p.stick.rotation.x, -((p.props.y ?? 50) - 50) / 50 * 0.42, k);
    p.stick.position.y = near(p.stick.position.y, 1.9 - (p.props.pressed ? 0.14 : 0), k);
  } else if (p.type === 'toggle' && p.tumbler) p.tumbler.rotation.z = near(p.tumbler.rotation.z, p.props.slide === 'right' ? -0.6 : 0, k);
  else if (p.type === 'keypad44' && p.keys) p.keys.forEach((n, i) => {
    const down = !!p.props.keys[i]; n.position.y = near(n.position.y, n.userData.up - (down ? 0.045 : 0), k);
    const s = near(n.scale.x, down ? 0.9 : 1, k); n.scale.set(s, 1, s); n.children.forEach(m => m.material.color.setScalar(near(m.material.color.r, down ? 0.55 : 1, k)));
  });
}
