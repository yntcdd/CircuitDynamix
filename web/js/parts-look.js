// How a breadboard and an LED look. The home page and the editor both draw them with this, so they always match.
// T is the three.js module. One unit is the distance between two breadboard holes.

/** how thick a breadboard is */
export const BOARD_THICK = 3.3;

/** a box whose edges are rounded to radius r: split a cube at its middle and push each corner out along a sphere */
export function roundedBoxGeometry(T, w, h, d, seg, r) {
  const n = seg * 2 + 1, geo = new T.BoxGeometry(1, 1, 1, n, n, n);
  const p = geo.attributes.position, q = geo.attributes.normal, v = new T.Vector3(), half = [w / 2 - r, h / 2 - r, d / 2 - r];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const s = [Math.sign(v.x), Math.sign(v.y), Math.sign(v.z)];
    v.normalize();
    q.setXYZ(i, v.x, v.y, v.z);
    p.setXYZ(i, s[0] * half[0] + v.x * r, s[1] * half[1] + v.y * r, s[2] * half[2] + v.z * r);
  }
  return geo;
}

// =================================================================== breadboard
export const RAIL_RED = '#cf3a28', RAIL_BLUE = '#2b5bbd';

/**
 * The printed top of a breadboard, w by d units, its middle at 0,0.
 * holes: [x, z] · numbers and letters: [text, x, z] · lines: [z, color, half length] · grooves: z
 */
export function boardTexture(T, { w, d, holes, numbers = [], letters = [], lines = [], grooves = [], U = 88 }) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * U); c.height = Math.round(d * U);
  const g = c.getContext('2d'), X = x => (x + w / 2) * U, Y = z => (z + d / 2) * U, px = U / 88;
  g.fillStyle = '#f7f7f4'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#dcdcd6'; g.fillRect(0, Y(-.55), c.width, 1.1 * U);                 // the channel in the middle
  g.fillStyle = '#c4c4bd'; g.fillRect(0, Y(-.55), c.width, .14 * U);
  g.fillStyle = '#e2e2dc'; for (const z of grooves) g.fillRect(0, Y(z) - 3 * px, c.width, 6 * px);
  for (const [z, color, half] of lines) { g.fillStyle = color; g.fillRect(X(-half), Y(z) - 4 * px, 2 * half * U, 8 * px); }
  const s = .44 * U, rim = 5 * px;
  for (const [x, z] of holes) {
    const l = X(x) - s / 2, t = Y(z) - s / 2;
    g.fillStyle = '#d3d3cc'; g.fillRect(l - rim, t - rim, s + 2 * rim, s + 2 * rim);
    g.fillStyle = '#2c2d2d'; g.fillRect(l, t, s, s);
    g.fillStyle = '#0f1010'; g.fillRect(l, t, s, s * .4);
  }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `500 ${.52 * U}px sans-serif`;
  for (const [text, x, z, color = '#7b7d7a'] of [...numbers, ...letters]) { g.fillStyle = color; g.fillText(text, X(x), Y(z)); }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace; t.anisotropy = 16;
  return t;
}

/** the white block and its printed top; the top lies at `top`. Returns [body, face] */
export function boardMeshes(T, { w, d, top = 0, map }) {
  const body = new T.Mesh(roundedBoxGeometry(T, w, BOARD_THICK - .02, d, 3, .25), new T.MeshStandardMaterial({ color: '#f7f7f4', roughness: .6 }));
  body.position.y = top - .02 - (BOARD_THICK - .02) / 2;
  const face = new T.Mesh(new T.PlaneGeometry(w - .4, d - .4).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: '#fff', roughness: .65, map }));
  face.position.y = top;
  body.castShadow = body.receiveShadow = face.receiveShadow = true;
  return [body, face];
}

// =================================================================== LED
/** how high the underside of an LED sits above the board */
export const LED_BASE = 1.9;
const R = .97, RIM = 1.18, FLAT = 1.0;

/** the plastic: a dome on a rim, with the rim cut flat on the cathode's side (-x) */
export function ledLens(T) {
  const at = LED_BASE - 1.3, shape = [[0, 1.3], [1.14, 1.3], [RIM, 1.36], [RIM, 1.58], [1.12, 1.64], [1, 1.66], [R, 3.3]];
  for (let i = 1; i <= 12; i++) { const a = i / 12 * Math.PI / 2; shape.push([R * Math.cos(a), 3.3 + R * Math.sin(a)]); }
  const geo = new T.LatheGeometry(shape.map(([r, y]) => new T.Vector2(Math.max(r, 0), y + at)), 48), p = geo.attributes.position, q = geo.attributes.normal;
  for (let i = 0; i < p.count; i++) if (p.getX(i) < -FLAT) { p.setX(i, -FLAT); if (Math.abs(q.getY(i)) < .7) q.setXYZ(i, -1, 0, 0); }
  geo.computeBoundingBox();
  return geo;
}
/** clear coloured plastic you can look into */
export const ledPlastic = (T, color) => new T.MeshPhysicalMaterial({ color, roughness: .07, transparent: true, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: .9 });
/** inside it: the wide post with the cup that holds the chip on the cathode's side, and the thin one its wire goes to */
export function ledInside(T, steel) {
  const up = LED_BASE - 1.3, part = (geo, x, y) => { const m = new T.Mesh(geo, steel); m.position.set(x, y + up, 0); m.receiveShadow = true; return m; };
  return [part(new T.CylinderGeometry(.36, .2, .34, 20), -.16, 2.62), part(new T.BoxGeometry(.3, 1, .14), -.22, 1.95), part(new T.BoxGeometry(.13, 1.2, .14), .34, 2.05)];
}

// ---- legs
/**
 * Every leg of an LED: x is the hole it stands in when it is not moved, root where it leaves the plastic, long how much wire there is
 * from the plastic to the tip (so how far it can reach), and loose how low its tip hangs when it is in no hole. The anode is the longer one.
 */
const PAIR = { anode: { x: .5, root: .5, long: 6.9, loose: -1.2 }, cathode: { x: -.5, root: -.5, long: 5.8, loose: -.3 } };
export const LED_LEGS = {
  led: PAIR, irled: PAIR, photodiode: PAIR,
  rgbled: { g: { x: -1.5, root: -.95, long: 5.8, loose: -.3 }, k: { x: -.5, root: -.5, long: 6.9, loose: -1.2 }, r: { x: .5, root: .5, long: 5.8, loose: -.3 }, b: { x: 1.5, root: .95, long: 5.8, loose: -.3 } },
};
/** other parts with wire legs: y is how high the leg leaves the body; root is given where it comes out sideways, like on a resistor */
export const WIRE_LEGS = {
  resistor: { y: 1.15, root: 1 }, diode: { y: 1, root: .9 }, zener: { y: 1, root: .8 }, schottky: { y: 1, root: .9 },
  capacitor: { y: .5 }, ceramic: { y: 1.3 }, inductor: { y: .5 }, ldr: { y: 1.3 }, thermistor: { y: 1.5 }, crystal: { y: .5 },
  npn: { y: 1 }, pnp: { y: 1 }, mosfet: { y: 1 }, ds18b20: { y: 1 }, regulator: { y: 1.35 }, lm317: { y: 1.35 }, buzzer: { y: .15 }, abuzzer: { y: .25 },
};
/** the legs of such a part, from where its pins are */
export function wireLegs(type, pins, loose) {
  const { y, root } = WIRE_LEGS[type], legs = {};
  for (const [pin, x] of Object.entries(pins)) {
    const leg = legs[pin] = { x, root: root ? Math.sign(x) * root : x, y, side: !!root, loose, long: 0 };
    leg.long = measure(route(leg, x, 0)) + 3.4;
  }
  return LED_LEGS[type] = legs;
}
const KNEE = .45, DEEP = -.6;                                  // where a leg turns straight down above its hole, and how far it goes in
const measure = pts => { let n = 0; for (let i = 1; i < pts.length; i++) n += Math.hypot(...pts[i].map((v, k) => v - pts[i - 1][k])); return n; };
const baseOf = leg => leg.y ?? LED_BASE, kneeOf = leg => (baseOf(leg) >= 1 ? KNEE : Math.max(.1, baseOf(leg) * .45));
const route = (leg, x, z, bend) => { const y = baseOf(leg), k = kneeOf(leg); return [[leg.root, leg.side ? y : y + .1, 0], bend ?? (leg.side ? [x, y, z] : [leg.root, Math.max(k, y - .35), 0]), [x, k, z], [x, DEEP, z]]; };
/** the point halfway along a leg that is not bent */
export const legHalf = (leg, x, z) => (leg.side ? [x, leg.y, z] : [(leg.root + x) / 2, baseOf(leg) >= 1.2 ? 1 : (baseOf(leg) + kneeOf(leg)) / 2, z / 2]);

/** is there enough wire for this leg to stand at x,z, going by way of `bend`? */
export const legFits = (leg, x, z, bend) => measure(route(leg, x, z, bend)) <= leg.long + 1e-6;

/** the bend closest to the one asked for that the leg is long enough for; null when it cannot even reach x,z straight */
export function legBend(leg, x, z, [bx, by, bz]) {
  const y = baseOf(leg), k = kneeOf(leg), want = [bx, Math.max(Math.min(.25, k), Math.min(leg.side ? y + .9 : Math.max(k, y - .1), by)), bz];
  if (legFits(leg, x, z, want)) return want;
  const near = [(leg.root + x) / 2, (y + k) / 2, z / 2];
  if (!legFits(leg, x, z, near)) return null;
  let lo = 0, hi = 1;
  const at = k => near.map((v, i) => v + (want[i] - v) * k);
  for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (legFits(leg, x, z, at(m))) lo = m; else hi = m; }
  return at(lo);
}

/** The points a leg runs through. It is straight until someone moves or bends it; out of the board you see which one is longer. */
export function legPoints(leg, { x = leg.x, z = 0, bend = null, inBoard = true } = {}) {
  const pts = route(leg, x, z, bend);
  if (!inBoard) pts[3][1] = leg.loose;
  return !bend && !z && x === leg.root ? [pts[0], pts[3]] : pts;
}

/** a bent steel leg through these points, with rounded corners */
export function legGeometry(T, points) {
  const pts = points.map(p => new T.Vector3(...p)), path = new T.CurvePath();
  let cur = pts[0];
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i], a = pts[i - 1].clone().sub(p), b = pts[i + 1].clone().sub(p), r = Math.min(.24, a.length() * .45, b.length() * .45);
    if (a.length() < 1e-4 || b.length() < 1e-4) continue;
    a.setLength(r).add(p); b.setLength(r).add(p);
    if (cur.distanceTo(a) > 1e-5) path.add(new T.LineCurve3(cur, a));
    path.add(new T.QuadraticBezierCurve3(a, p, b));
    cur = b;
  }
  path.add(new T.LineCurve3(cur, pts[pts.length - 1]));
  return new T.TubeGeometry(path, pts.length > 2 ? 64 : 1, .09, 8, false);
}
