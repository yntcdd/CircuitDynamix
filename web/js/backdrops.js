// What stands behind the circuit on the Animate screen: one plain colour, or a place built here out of simple shapes.
// A place is a stage set: it is seen from the front, so tall things stand behind the circuit and never in front of it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const COLORS = { '#ffc928': 'Yellow', '#ffffff': 'White', '#d3d8da': 'Grey', '#8ecbf0': 'Light blue', '#8fd0a0': 'Green', '#f6a9bd': 'Pink', '#8d78d8': 'Purple', '#1d2228': 'Black' };
export const PLACES = { office: 'Office', workshop: 'Electronics workshop', forest: 'Forest', fantasy: 'Fantasy' };
export const isLook = v => Object.hasOwn(PLACES, v) || /^#[0-9a-f]{6}$/.test(v ?? '');

/** the colour to draw with so that this one is on screen after the tone mapping (the reverse of three's NeutralToneMapping) */
export function onScreen(hex) {
  const c = new THREE.Color(hex), top = Math.max(c.r, c.g, c.b), start = 0.76, d = 1 - start;
  if (top > start) { const p = Math.min(top, 0.985); c.multiplyScalar((d * d / (1 - p) - d + start) / top); }
  const low = Math.min(c.r, c.g, c.b), add = low >= 0.04 ? 0.04 : Math.sqrt(low / 6.25) - low;
  return c.set(c.r + add, c.g + add, c.b + add);
}

/** puts shapes together into a few big meshes. y is where the underside of a shape is */
class Builder {
  lists = { near: [], far: [], glow: [] }; at = [new THREE.Matrix4()]; seed = 7;
  rnd(a = 0, b = 1) { this.seed = (this.seed * 16807) % 2147483647; return a + (b - a) * (this.seed / 2147483647); }
  put(geo, color, x, y, z, { rx = 0, ry = 0, rz = 0, to = 'near', shine = 1 } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(color);
    if (to === 'glow') { c.copy(onScreen(color)).multiplyScalar(shine); }
    g.deleteAttribute('uv');
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)).premultiply(this.at.at(-1)));
    const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    this.lists[to].push(g);
  }
  box(w, h, d, x, y, z, color, o) { this.put(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), color, x, y, z, o); }
  rod(top, foot, h, x, y, z, color, o = {}) { this.put(new THREE.CylinderGeometry(top, foot, h, o.n ?? 18).translate(0, h / 2, 0), color, x, y, z, o); }
  ball(r, x, y, z, color, o = {}) { this.put((o.rough ? new THREE.IcosahedronGeometry(r, 1) : new THREE.SphereGeometry(r, 18, 12)).scale(1, o.flat ?? 1, 1), color, x, y, z, o); }
  ring(r, tube, x, y, z, color, o = {}) { this.put(new THREE.TorusGeometry(r, tube, 8, 24, o.arc ?? Math.PI * 2), color, x, y, z, o); }
  /** everything `make` builds stands at this place, turned and scaled */
  group(x, y, z, ry, size, make) {
    this.at.push(this.at.at(-1).clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3().setScalar(size))));
    make(); this.at.pop();
  }
  /** a table top of boards, its upper side at 0 */
  planks(x, z1, z2, thick, colors) {
    for (let z = z1, i = 0; z < z2 - .01; i++) { const d = Math.min(9, z2 - z); this.box(2 * x, thick, d - .12, 0, -thick, z + d / 2, colors[(i * 5 + (i >> 1)) % colors.length]); z += d; }
    this.box(2 * x - .2, thick - .3, z2 - z1 - .2, 0, -thick, (z1 + z2) / 2, '#4d3826');
  }
  mesh() {
    const all = new THREE.Group();
    for (const [name, list] of Object.entries(this.lists)) {
      if (!list.length) continue;
      const m = new THREE.Mesh(mergeGeometries(list), name === 'glow' ? new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82 }));
      list.forEach(g => g.dispose());
      m.castShadow = name === 'near'; m.receiveShadow = name !== 'glow';
      all.add(m);
    }
    return all;
  }
}

/** a dome with one colour at the horizon and another above it */
function sky(low, high, reach = .45) {
  const geo = new THREE.SphereGeometry(900, 24, 32), p = geo.attributes.position, a = new Float32Array(p.count * 3), one = onScreen(low), two = onScreen(high), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) c.lerpColors(one, two, THREE.MathUtils.smoothstep(p.getY(i) / 900, 0, reach)).toArray(a, i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false, fog: false }));
  m.renderOrder = -1;
  return m;
}
/** little lights that hang in the air and drift */
function sparks(b, n, color, size, area) {
  const at = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) at.set([b.rnd(-area.x, area.x), b.rnd(3, area.y), b.rnd(-area.back, area.front)], i * 3);
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(at, 3));
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d'), fade = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  fade.addColorStop(0, '#fff'); fade.addColorStop(.35, 'rgba(255,255,255,.7)'); fade.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = fade; g.fillRect(0, 0, 32, 32);
  const m = new THREE.Points(geo, new THREE.PointsMaterial({ color: new THREE.Color(color).multiplyScalar(1.8), size, map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  m.userData.drift = at.slice();
  return m;
}

// ---- things that more than one place has
function plant(b, x, y, z, size) {
  b.group(x, y, z, 0, size, () => {
    b.rod(4, 3, 7, 0, 0, 0, '#e9e4da'); b.rod(3.6, 3.6, .3, 0, 6.8, 0, '#4a3626');
    for (let i = 0; i < 15; i++) b.put(new THREE.SphereGeometry(1, 8, 6).scale(1.5, 6, .3).translate(0, 5.5, 0), ['#3f8f57', '#2f7a49', '#58a86a'][i % 3], 0, 6.5, 0, { ry: i * 2.4, rx: .25 + (i % 5) * .19 });
  });
}
function books(b, x, y, z, width, tall, to) {
  const C = ['#c94f3d', '#2f6f9f', '#e2b13c', '#3f8f6b', '#76508f', '#e6e0d2', '#30394a', '#d97b3a'];
  for (let k = x - width / 2; k < x + width / 2 - 2.4;) { const w = b.rnd(1.3, 2.7), h = tall * b.rnd(.68, .98); b.box(w - .12, h, 7, k + w / 2, y, z, C[Math.floor(b.rnd(0, C.length))], { to }); k += w; }
}
function mug(b, x, z, color) { b.rod(2.9, 2.6, 6, x, 0, z, color); b.rod(2.5, 2.5, .1, x, 5.96, z, '#3b2417'); b.ring(1.8, .42, x + 3, 3.1, z, color); }
function deskLamp(b, x, z, turn, color) {
  b.group(x, 0, z, turn, 1, () => {
    b.rod(5, 5.4, 1.2, 0, 0, 0, color); b.rod(.5, .5, 22, 0, 1, 0, '#8b9196', { rz: .35 }); b.rod(.5, .5, 21, -7.5, 21.6, 0, '#8b9196', { rz: -.95 });
    b.rod(1.6, 5.4, 6, 9.8, 29.2, 0, color, { rz: .25 }); b.ball(2.2, 10.2, 29.6, 0, '#fff0c4', { to: 'glow', shine: 1.6 });
  });
}
/** walls behind and at the sides, and a floor below the table */
function room(b, { back, side, front, floor, high, wall, wall2, ground }) {
  b.box(2 * side + 40, 2, back + front + 40, 0, floor - 2, (front - back) / 2, ground, { to: 'far' });
  b.box(2 * side, high, 4, 0, floor, -back - 2, wall, { to: 'far' });
  for (const s of [-1, 1]) b.box(4, high, back + front, s * (side + 2), floor, (front - back) / 2, wall2, { to: 'far' });
  b.box(2 * side, 5, 1, 0, floor, -back + .5, '#f4f2ec', { to: 'far' });
}

// ---- the places. x and z: how far the circuit reaches from the middle to the sides and to the back and front
const BUILD = {
  office(b, x, z) {
    const back = z + 120, side = x + 150, floor = -48, F = { to: 'far' };
    room(b, { back, side, front: 260, floor, high: 175, wall: '#dfe6e6', wall2: '#cfdadb', ground: '#8d97a0' });
    b.planks(x + 46, -z - 40, z + 26, 3, ['#d6ab78', '#cfa26d', '#dcb385', '#c99b66']);
    for (const s of [-1, 1]) for (const k of [-z - 36, z + 22]) b.box(3.5, 45, 3.5, s * (x + 42), floor, k, '#3a4046');
    // three tall windows with a town outside
    for (const k of [-1, 0, 1]) {
      const w = 74, cx = k * 88, y = -8;
      b.box(w + 6, 106, 1.5, cx, y - 3, -back + .8, '#fbfaf7', F);
      b.box(w, 100, .6, cx, y, -back + 1.8, '#bfe2f6', { to: 'glow' });
      for (let i = 0; i < 7; i++) { const h = b.rnd(16, 58), bw = b.rnd(8, 15); b.box(bw, h, .3, cx - w / 2 + 6 + i * 10, y, -back + 2.2 + (i % 3) * .2, ['#9fbdd1', '#8aabc3', '#b3cddd'][i % 3], { to: 'glow' }); }
      b.box(1.6, 100, 1.2, cx, y, -back + 3, '#fbfaf7', F); b.box(w, 1.6, 1.2, cx, y + 62, -back + 3, '#fbfaf7', F);
    }
    // a second desk behind this one, with a screen on it
    b.group(-x * .5 - 4, 0, -z - 82, 0, 1, () => {
      b.box(120, 3, 38, 0, -14, 0, '#eceae4', F); for (const s of [-1, 1]) b.box(3, 34, 34, s * 55, floor, 0, '#c9ccca', F);
      for (const s of [-1, 1]) { b.box(46, 27, 2, s * 25, -4, -6, '#23282d', { ...F, ry: -s * .16 }); b.box(43, 24, .4, s * 25 - s * .2, -2.4, -4.8, s < 0 ? '#2f6fb5' : '#24303a', { to: 'glow', ry: -s * .16 }); b.box(4, 8, 3, s * 25, -11, -7, '#3a4046', F); }
      for (let i = 0; i < 7; i++) b.box(b.rnd(8, 26), 1, .3, 14, 16 - i * 2.6, -4.2, ['#7fd1a0', '#f2c14e', '#8fc7f0', '#e98a7a'][i % 4], { to: 'glow', ry: -.16 });
      b.box(30, 1, 9, 0, -11, 11, '#3a4046', F);
    });
    // shelves with books and boxes at both sides
    for (const s of [-1, 1]) b.group(s * (side - 16), floor, -back + 70, -s * Math.PI / 2, 1, () => {
      b.box(90, 122, 2, 0, 0, -8, '#b98d5d', F);
      for (let i = 0; i < 6; i++) { b.box(90, 2, 17, 0, i * 24, 0, '#caa06f', F); if (i < 5) { books(b, -21, i * 24 + 2, 1, 42, 19, 'far'); if (i % 2) books(b, 24, i * 24 + 2, 1, 38, 18, 'far'); else b.box(24, 14, 12, 24, i * 24 + 2, 1, ['#e2b13c', '#5b8fae', '#c9695a'][i / 2], F); } }
      for (const k of [-45, 0, 45]) b.box(2, 122, 17, k, 0, 0, '#caa06f', F);
    });
    plant(b, side - 45, floor, -back + 26, 5.2); plant(b, -side + 45, floor, -back + 26, 5.2);
    // on the desk
    deskLamp(b, -x - 25, -z - 23, -.5, '#e0573e');
    mug(b, x + 20, -z - 12, '#2f6f9f');
    b.group(x + 30, 0, -z - 28, .2, 1, () => { b.box(17, 2.4, 12, 0, 0, 0, '#c94f3d'); b.box(16, 2, 11.4, .4, 2.4, .2, '#e6e0d2', { ry: .1 }); b.box(15, 2.6, 11, 0, 4.4, 0, '#30394a', { ry: -.12 }); plant(b, 0, 7, 0, .7); });
    b.group(-x - 26, 0, 2, .22, 1, () => { b.box(17, .9, 23, 0, 0, 0, '#30394a'); b.box(16, .3, 22, .3, .9, 0, '#fbfaf5'); for (let i = 0; i < 8; i++) b.box(12, .04, .25, 0, 1.2, -8 + i * 2.3, '#9fb3c4'); b.rod(.45, .45, 15, 5, 1.65, -6, '#e2b13c', { rx: Math.PI / 2, rz: .3, n: 8 }); });
    b.group(-x - 9, 0, -z - 27, 0, 1, () => { b.rod(3.4, 3.2, 8, 0, 0, 0, '#5d666d'); for (let i = 0; i < 6; i++) b.rod(.42, .42, 13, 0, 1.5, 0, ['#e2b13c', '#c94f3d', '#2f6f9f', '#3f8f6b'][i % 4], { rx: .17 * Math.cos(i), rz: .17 * Math.sin(i), n: 8 }); });
    return { sky: ['#dfe6e6', '#eef2f2'], hemi: ['#ffffff', '#cbb9a0'] };
  },

  workshop(b, x, z) {
    const wall = z + 38, side = x + 150, floor = -52, F = { to: 'far' }, W = x + 74;
    room(b, { back: wall + 8, side, front: 260, floor, high: 170, wall: '#7f8f94', wall2: '#74848a', ground: '#6d7072' });
    b.planks(W, -wall, z + 28, 4, ['#a97c4f', '#9f7347', '#b38659', '#966b41']);
    for (const s of [-1, 1]) for (const k of [-wall + 4, z + 22]) b.box(5, 48, 5, s * (W - 5), floor, k, '#4a5157');
    b.box(2 * W - 12, 3, wall + z + 10, 0, floor + 12, -5, '#8a6238', F);
    // the mat under the circuit, with its lines
    b.box(2 * x + 22, .16, 2 * z + 20, 0, -.14, 0, '#2c6e8f');
    // a board full of holes, with tools hanging on it
    b.box(2 * W, 92, 2, 0, 4, -wall - 1, '#d9b98a', F);
    for (let i = 0; i < 2 * W / 6 - 1; i++) for (let k = 0; k < 14; k++) b.put(new THREE.CircleGeometry(.45, 6), '#a5875c', -W + 6 + i * 6, 9 + k * 6, -wall + .06, F);
    b.box(2 * W + 4, 3, 4, 0, 94, -wall - 1, '#8a6238', F);
    const hang = (k, make) => b.group(k, -33, -wall + 1.6, 0, 1, make), H = { rz: Math.PI };
    ['#d8402f', '#e2a21c', '#2f6f9f', '#3f8f6b', '#d8402f'].forEach((c, i) => hang(-12 + i * 8, () => { const l = 13 + i * 2.4; b.rod(1.5, 1.8, 10, 0, 74, 0, c, H); b.rod(.45, .45, l, 0, 64.5, 0, '#c9ced1', { ...H, n: 8 }); }));
    [['#d8402f', 0], ['#2f6f9f', 14], ['#e2a21c', 28]].forEach(([c, k]) => hang(36 + k, () => { for (const s of [-1, 1]) { b.rod(.9, 1.2, 17, s * .8, 60, 0, c, { rz: Math.PI + s * .16 }); b.rod(1.3, .4, 9, s * .5, 60, 0, '#8f979c', { rz: s * .07, n: 8 }); } b.rod(2, 2, 1.6, 0, 60, .8, '#8f979c', { rx: Math.PI / 2 }); }));
    [16, 20, 24, 28].forEach((l, i) => hang(80 + i * 7, () => { b.box(1.8, l, .8, 0, 74 - l, 0, '#b4bbbf'); b.ring(2, .8, 0, 74, 0, '#b4bbbf'); b.ring(1.9, .8, 0, 72.5 - l, 0, '#b4bbbf', { arc: 4.6, rz: -.75 }); }));
    ['#d8402f', '#1f2327', '#2f7fd0', '#38a04c', '#e8c21c'].forEach((c, i) => hang(-94 + (i % 2) * 14 - (i > 3 ? -7 : 0), () => { const y = 80 - Math.floor(i / 2) * 15; b.rod(5.4, 5.4, .7, 0, y, -1, '#e9e4da', { rx: Math.PI / 2 }); b.rod(4.4, 4.4, 4.6, 0, y, -.3, c, { rx: Math.PI / 2 }); b.rod(5.4, 5.4, .7, 0, y, 4.3, '#e9e4da', { rx: Math.PI / 2 }); }));
    // drawers for small parts
    b.group(-44, 0, -wall + 7, 0, .78, () => {
      b.box(56, 34, 14, 0, 0, 0, '#3a4a55');
      for (let r = 0; r < 5; r++) for (let c = 0; c < 8; c++) { const cx = -24 + c * 6.86, y = 1.4 + r * 6.5; b.box(6, 5.6, 1, cx, y, 7, ['#e8edf0', '#f0c34a', '#7fb7dc', '#e8edf0', '#e58a72', '#e8edf0', '#8fcf9b'][(r * 3 + c * 5) % 7]); b.box(2, .8, .8, cx, y + 1.2, 7.8, '#59656d'); }
    });
    // an oscilloscope that shows a wave
    b.group(x + 34, 0, -z - 18, -.32, 1, () => {
      b.box(42, 25, 18, 0, 1.4, 0, '#e4e7e4'); b.box(40, 23, .6, 0, 2.4, 9, '#39434a'); b.box(25, 18, .4, -6, 5, 9.3, '#0b2a22', { to: 'glow' });
      for (let i = 1; i < 6; i++) b.box(.12, 18, .1, -18.5 + i * 4.17, 5, 9.5, '#1f5a49', { to: 'glow' }); for (let i = 1; i < 4; i++) b.box(25, .12, .1, -6, 5 + i * 4.5, 9.5, '#1f5a49', { to: 'glow' });
      const wave = new THREE.CatmullRomCurve3(Array.from({ length: 41 }, (_, i) => new THREE.Vector3(-18 + i * .6, 14 + 5.5 * Math.sin(i * .47), 9.8)));
      b.put(new THREE.TubeGeometry(wave, 90, .26, 5), '#5dff9b', 0, 0, 0, { to: 'glow', shine: 1.7 });
      for (let i = 0; i < 6; i++) b.rod(1.3, 1.5, 1.6, 10.5 + (i % 2) * 5.4, 19.5 - Math.floor(i / 2) * 5, 9.3, '#cfd5d6', { rx: Math.PI / 2 });
      for (const k of [-15, -9, -3]) b.rod(.9, .9, 1.4, k, 3.4, 9.3, '#d9b13c', { rx: Math.PI / 2 }); b.box(16, 1.6, 2, 0, 30, 0, '#39434a'); for (const s of [-1, 1]) b.box(1.6, 4.4, 2, s * 8, 26, 0, '#39434a');
    });
    // a soldering iron in its stand, with its station
    b.group(-x - 30, 0, -z - 8, .42, 1, () => {
      b.box(20, 14, 17, -7, 0, -10, '#2d4f7c'); b.box(17, 10, .4, -7, 2, -1.4, '#1e2830'); b.box(9, 4, .3, -9, 6.4, -1.1, '#4a1210', { to: 'glow' });
      for (const k of [-11.8, -9, -6.2]) { b.box(.5, 3, .1, k + .7, 7, -.9, '#ff5a3d', { to: 'glow', shine: 1.8 }); b.box(1.6, .5, .1, k, 9.5, -.9, '#ff5a3d', { to: 'glow', shine: 1.8 }); b.box(1.6, .5, .1, k, 7, -.9, '#ff5a3d', { to: 'glow', shine: 1.8 }); }
      b.rod(1.8, 2, 1.8, -2.4, 6.8, -1.2, '#d3d8da', { rx: Math.PI / 2 });
      b.box(13, 1.6, 12, 12, 0, 4, '#3a4046'); for (let i = 0; i < 9; i++) b.ring(2.6 - i * .12, .3, 12, 5 + i * 1.05, 2 - i * .95, '#b4bbbf', { rx: .85 });
      b.rod(1.3, 1.1, 13, 12, 13, -5, '#e2a21c', { rx: -.72 }); b.rod(.5, .5, 9, 12, 7.2, .2, '#c9ced1', { rx: -.72, n: 8 }); b.box(6, 1.6, 5, 9, 1.6, 8, '#e8d35a');
    });
    // a meter and open boxes with parts
    b.group(-x - 25, 0, z * .3 + 14, .35, 1, () => { b.box(13, 4, 22, 0, 0, 0, '#e8b81c'); b.box(11, .5, 20, 0, 3.9, 0, '#2b3035'); b.box(9, .3, 5.6, 0, 4.4, -6.4, '#b9cfae', { to: 'glow' }); b.rod(3.2, 3.2, 1.2, 0, 4.3, 2.4, '#4c555b'); b.box(.6, .3, 4.4, 0, 5.5, 2.4, '#f4f2ec', { ry: .6 }); for (const [k, c] of [[-3, '#1f2327'], [3, '#d8402f']]) b.rod(.9, .9, 1, k, 4.3, 8, c); });
    b.group(x + 26, 0, z * .3 + 10, -.25, 1, () => { ['#d8402f', '#2f7fd0', '#e2a21c'].forEach((c, i) => { const k = (i - 1) * 11.5; b.box(10.6, 1, 14, k, 0, 0, c); for (const s of [-1, 1]) { b.box(.8, 5, 14, k + s * 4.9, 0, 0, c); b.box(10.6, s > 0 ? 3 : 6.5, .8, k, 0, s * 6.6, c); } for (let n = 0; n < 24; n++) b.rod(.5, .5, 2.4, k + b.rnd(-3.6, 3.6), 1.4 + b.rnd(0, 1.6), b.rnd(-5, 5), ['#d9b98a', '#c9ced1', '#1f2327', '#d8402f'][n % 4], { rz: 1.57, ry: b.rnd(0, 6), n: 7 }); }); });
    deskLamp(b, x + 12, -wall + 12, 2.6, '#3f8f6b');
    // racks along the side walls
    for (const s of [-1, 1]) b.group(s * (side - 14), floor, 30, -s * Math.PI / 2, 1, () => {
      for (let i = 0; i < 5; i++) { b.box(120, 2, 24, 0, i * 28, 0, '#59656d', F); if (i < 4) for (let k = 0; k < 5; k++) b.box(18, b.rnd(12, 21), 18, -47 + k * 23, i * 28 + 2, 0, ['#c79a62', '#2f6f9f', '#b98a50', '#d8402f', '#6f7d86', '#e2a21c'][(i * 2 + k * 5) % 6], F); }
      for (const k of [-59, 59]) for (const d of [-11, 11]) b.box(2.4, 126, 2.4, k, 0, d, '#3a4046', F);
    });
    return { sky: ['#7f8f94', '#93a2a6'], hemi: ['#ffffff', '#b79f80'] };
  },

  forest(b, x, z) {
    const F = { to: 'far' }, g = -7, a = (x + 9) * 1.36, c = (z + 9) * 1.36;
    b.put(new THREE.CircleGeometry(900, 48).rotateX(-Math.PI / 2), '#6f9f4d', 0, g, 0, F);
    // the circuit stands on the stump of a very old tree
    b.put(new THREE.CylinderGeometry(1, 1.05, 8, 40).scale(a, 1, c), '#6b4a30', 0, -4.2, 0);
    ['#d9b27c', '#c99d66', '#dcb884', '#cda470', '#dfbd8c'].forEach((col, i) => b.put(new THREE.CylinderGeometry(1, 1, .04, 48).scale(a * (.985 - i * .17), 1, c * (.985 - i * .17)), col, 0, -.19 + i * .035, 0));
    for (let i = 0; i < 9; i++) { const t = i * .7 + .3; b.rod(1.4, 4.2, 8, Math.cos(t) * (a + 5), g - 1, Math.sin(t) * (c + 5), '#5f412a', { rz: Math.cos(t) * 1.05, rx: -Math.sin(t) * 1.05, n: 7 }); }
    const pine = (px, pz, s) => b.group(px, g, pz, b.rnd(0, 6), s, () => { b.rod(1.8, 2.8, 16, 0, 0, 0, '#6b4a30', { ...F, n: 7 }); const col = ['#2f6b3f', '#397a49', '#2a5f3b'][Math.floor(b.rnd(0, 3))]; for (let i = 0; i < 4; i++) b.put(new THREE.ConeGeometry(13 - i * 2.7, 17, 8).translate(0, 8.5, 0), col, 0, 10 + i * 9.5, 0, { ...F, ry: i }); });
    const oak = (px, pz, s) => b.group(px, g, pz, b.rnd(0, 6), s, () => { b.rod(2.2, 3.6, 26, 0, 0, 0, '#7a5638', { ...F, n: 8 }); const col = ['#5f9a3f', '#74ad48', '#4f8a3c'][Math.floor(b.rnd(0, 3))]; for (const [u, v, w, r] of [[0, 34, 0, 13], [9, 28, 3, 9], [-9, 29, -2, 9.5], [1, 28, 9, 8.5], [-2, 43, -1, 8.5]]) b.ball(r, u, v, w, col, { ...F, rough: true }); });
    for (let row = 0; row < 6; row++) for (let i = 0; i < 24; i++) {
      const ang = -Math.PI + (i + b.rnd(.1, .9)) / 24 * Math.PI, r = 74 + row * 38 + b.rnd(-10, 10), px = Math.cos(ang) * (r + x * .7), pz = Math.sin(ang) * r - z * .5;
      if (row < 2 && b.rnd() < .35 || Math.abs(ang + 1.25) < .2) continue;      // a clearing, with a view of the hills
      (b.rnd() < .62 ? pine : oak)(px, pz, b.rnd(.85, 1.35) + row * .14);
    }
    // hills far away
    for (let i = 0; i < 11; i++) b.ball(b.rnd(90, 150), -520 + i * 104, g - 34, -430 - (i % 3) * 50, ['#7fa98a', '#8fb59a', '#76a07e'][i % 3], { ...F, flat: .75 });
    // stones, mushrooms, flowers and grass around the stump
    const spot = (from, to) => { const t = b.rnd(0, Math.PI * 2), k = b.rnd(from, to); return [Math.cos(t) * (a + k), Math.sin(t) * (c + k), t]; };
    for (let i = 0; i < 16; i++) { const [u, v] = spot(9, 46), r = b.rnd(1.6, 4.6); b.ball(r, u, g + r * .25, v, ['#8d9290', '#a0a5a1', '#7c827f'][i % 3], { rough: true, flat: .7 }); }
    for (let i = 0; i < 20; i++) { const [u, v] = spot(7, 34), s = b.rnd(.6, 1.35); b.group(u, g, v, 0, s, () => { b.rod(.8, 1.1, 5, 0, 0, 0, '#f1e8d6', { n: 9 }); b.put(new THREE.SphereGeometry(3.2, 14, 7, 0, 6.3, 0, 1.6), '#cf3d2e', 0, 4.2, 0); for (let k = 0; k < 5; k++) b.ball(.42, 2.2 * Math.cos(k * 1.26), 6.4, 2.2 * Math.sin(k * 1.26), '#fbf6ea'); }); }
    for (let i = 0; i < 80; i++) { const [u, v] = spot(5, 70), col = ['#f4d13d', '#f7f4ec', '#e27fa6', '#8d78d8'][i % 4]; b.rod(.16, .2, 3.4, u, g, v, '#4f8a3c', { n: 5 }); b.ball(.95, u, g + 3.7, v, col, { flat: .5 }); }
    for (let i = 0; i < 700; i++) { const [u, v] = spot(3, 95); b.put(new THREE.ConeGeometry(.42, b.rnd(2.4, 5.4), 4).translate(0, 1.6, 0), ['#5c8f3e', '#7fb257', '#69a048'][i % 3], u, g, v, { rx: b.rnd(-.3, .3), rz: b.rnd(-.3, .3) }); }
    b.group(-a - 26, g, -c - 8, .5, 1, () => { b.rod(5, 5.6, 42, 0, 4.6, -20, '#7a5638', { rx: Math.PI / 2, n: 12 }); b.rod(4.2, 4.2, .2, 0, 4.6, 22, '#dcb884', { rx: Math.PI / 2, n: 12 }); });
    return { sky: ['#e2f1ea', '#79bdec'], fog: '#dcebdc', hemi: ['#f3fbff', '#7d9a55'], sun: '#fff1d2', sparks: sparks(b, 40, '#fff3b0', 1.5, { x: a + 60, y: 34, back: c + 70, front: c + 20 }) };
  },

  fantasy(b, x, z) {
    const F = { to: 'far' }, G = { to: 'glow' }, g = -6, a = (x + 9) * 1.36, c = (z + 9) * 1.36;
    b.put(new THREE.CircleGeometry(900, 48).rotateX(-Math.PI / 2), '#3f5f78', 0, g, 0, F);
    // a round stone floor with a ring of light set into it
    b.put(new THREE.CylinderGeometry(1, 1.04, 7, 48).scale(a, 1, c), '#8b86ab', 0, -3.6, 0);
    b.put(new THREE.RingGeometry(.93, .955, 64).rotateX(-Math.PI / 2).scale(a, 1, c), '#6ff0e4', 0, -.05, 0, { ...G, shine: 1.5 });
    for (let i = 0; i < 20; i++) { const t = i / 20 * Math.PI * 2; b.box(3, .5, 1.2, Math.cos(t) * a * 1.05, -4.2, Math.sin(t) * c * 1.05, '#6ff0e4', { ...G, ry: -t + Math.PI / 2, shine: 1.4 }); }
    // the castle on its hill
    b.group(-22, g - 3, -190, .1, .56, () => {
      b.ball(110, 0, -92, -10, '#4d6a72', { ...F, flat: 1 });
      const tower = (u, v, r, h, roof) => { b.rod(r, r * 1.08, h, u, 14, v, '#c9bfe0', F); b.rod(r * 1.22, r * 1.1, 3, u, 14 + h, v, '#b5a9d2', F); b.put(new THREE.ConeGeometry(r * 1.35, r * 3, 18).translate(0, r * 1.5, 0), roof, u, 17 + h, v, F); for (let k = 0; k < h / 14 - 1; k++) b.box(1.8, 4, .6, u, 22 + k * 13, v + r * 1.02, '#ffd977', { ...G, shine: 1.6 }); b.rod(.25, .25, 7, u, 16 + h + r * 3, v, '#e8dff5', F); b.box(5, 2.6, .2, u + 2.6, 20 + h + r * 3, v, '#f07aa8', F); };
      b.box(66, 26, 26, 0, 14, 0, '#bdb2d8', F); for (let i = 0; i < 11; i++) b.box(3.4, 3.6, 27, -31 + i * 6.2, 40, 0, '#c9bfe0', F);
      tower(-34, 10, 7, 40, '#5b4bb0'); tower(34, 10, 7, 40, '#5b4bb0'); tower(-15, -4, 8, 60, '#7a4fb8'); tower(17, -6, 9, 50, '#7a4fb8'); tower(2, -14, 7, 78, '#5b4bb0');
      b.box(11, 15, 1, 0, 14, 13.2, '#3a2c55', F); b.put(new THREE.CylinderGeometry(5.5, 5.5, 1, 18).rotateX(Math.PI / 2), '#3a2c55', 0, 29, 13.2, F);
    });
    // the moon, and islands that float
    b.ball(27, 92, 56, -520, '#fff3cf', { ...G, shine: 1.05 }); for (const [u, v, r] of [[82, 62, 5], [101, 48, 7], [88, 42, 3.6]]) b.ball(r, u, v, -496, '#eadcae', { ...G, flat: 1 });
    for (const [u, v, w, s] of [[-128, 26, -150, 1.1], [112, 34, -165, 1.25], [168, 14, -92, .8], [-176, 12, -70, .75]]) b.group(u, v, w, u, s, () => {
      b.put(new THREE.ConeGeometry(21, 28, 9).rotateX(Math.PI).translate(0, -14, 0), '#6f6590', 0, 0, 0, F); b.rod(21.5, 21, 3.4, 0, -.4, 0, '#58a88c', { ...F, n: 9 });
      b.rod(1.3, 2, 13, -5, 3, 0, '#7a5a78', { ...F, n: 7 }); b.ball(8.4, -5, 20, 0, '#e58bc0', { ...F, rough: true }); b.ball(6, 1, 16, 3, '#d977b4', { ...F, rough: true });
      b.put(new THREE.OctahedronGeometry(3).scale(1, 2.3, 1), '#7de8ff', 9, 8, 2, { ...G, shine: 1.3 });
    });
    const spot = (from, to, half) => { const t = half ? b.rnd(-Math.PI, 0) : b.rnd(0, Math.PI * 2), k = b.rnd(from, to); return [Math.cos(t) * (a + k), Math.sin(t) * (c + k)]; };
    // trees with strange colours
    for (let i = 0; i < 46; i++) { const t = -Math.PI + (i + b.rnd()) / 46 * Math.PI, r = b.rnd(95, 190), s = b.rnd(.8, 1.5); if (Math.abs(t + 1.5) < .42) continue; b.group(Math.cos(t) * (r + x * .6), g, Math.sin(t) * r, 0, s, () => { b.rod(1.5, 3, 24, 0, 0, 0, '#5b4468', { ...F, n: 7 }); const col = ['#8a5fc0', '#c667a8', '#5a78c8', '#4aa39a'][i % 4]; for (const [u, v, w, r2] of [[0, 32, 0, 12], [8, 26, 3, 8], [-8, 27, -2, 8.5], [0, 41, 0, 7.5]]) b.ball(r2, u, v, w, col, { ...F, rough: true }); }); }
    // tall mushrooms that glow, behind and at the sides
    for (let i = 0; i < 15; i++) { const [u, v] = spot(16, 52, true), s = Math.abs(u) < 40 ? .6 : b.rnd(.7, 1.9), col = ['#ff8fd0', '#7de8ff', '#b79bff'][i % 3]; b.group(u, g, v, 0, s, () => { b.rod(1, 1.7, 15, 0, 0, 0, '#e8dff5', { n: 10 }); b.put(new THREE.SphereGeometry(7, 18, 8, 0, 6.3, 0, 1.5).scale(1, .75, 1), ['#c24d95', '#2f8fb5', '#6f52c0'][i % 3], 0, 13.5, 0); b.rod(6.3, 6.3, .3, 0, 13.8, 0, col, { ...G, shine: 1.2 }); for (let k = 0; k < 6; k++) b.ball(.8, 4.6 * Math.cos(k * 1.05), 17.3, 4.6 * Math.sin(k * 1.05), col, { ...G, shine: 1.5 }); }); }
    for (let i = 0; i < 20; i++) { const [u, v] = spot(8, 44, i < 14), col = ['#7de8ff', '#b79bff', '#ff8fd0', '#8dffc4'][i % 4]; b.group(u, g, v, b.rnd(0, 6), i < 14 ? b.rnd(.8, 1.7) : .5, () => { for (const [k, h, l] of [[0, 1, 0], [2.3, .62, .35], [-2, .55, -.4]]) b.put(new THREE.OctahedronGeometry(1.7).scale(1, 4.4 * h, 1).translate(0, 5 * h, 0), col, k, 0, k * .3, { ...G, rz: -l, shine: k ? .8 : 1.05 }); }); }
    for (let i = 0; i < 420; i++) { const [u, v] = spot(3, 80); b.put(new THREE.ConeGeometry(.42, b.rnd(2.4, 5), 4).translate(0, 1.6, 0), ['#4a8a8f', '#5f9fa0', '#6f7fc0'][i % 3], u, g, v, { rx: b.rnd(-.3, .3), rz: b.rnd(-.3, .3) }); }
    // stars
    for (let i = 0; i < 260; i++) { const t = b.rnd(-Math.PI, Math.PI), y = b.rnd(.01, .5), r = 860 * Math.sqrt(1 - y * y); b.ball(b.rnd(.7, 2), Math.cos(t) * r, y * 860, Math.sin(t) * r, '#ffffff', { ...G, rough: true, shine: 1.3 }); }
    return { sky: ['#c583c0', '#2b2466'], reach: .32, fog: '#c583c0', hemi: ['#cfc4ff', '#5f7fa8'], sun: '#e6dcff', light: { hemi: .55, sun: 1.75, env: .34, bg: 0, lamp: 0, rim: 0 }, sparks: sparks(b, 90, '#9dfff0', 1.8, { x: a + 60, y: 46, back: c + 80, front: c + 24 }) };
  },
};

/** `scene` gets the place; the lights are coloured for it and given back by clear() */
export function createBackdrop({ scene, sun, hemi, camera }) {
  const was = { sun: sun.color.clone(), hemi: hemi.color.clone(), ground: hemi.groundColor.clone(), far: camera.far };
  let look = '#ffc928', set = null, key = '', spec = null, color = onScreen(look), time = 0;
  function clear() {
    if (set) { scene.remove(set); set.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); }); }
    set = null; key = ''; spec = null; scene.fog = null;
    sun.color.copy(was.sun); hemi.color.copy(was.hemi); hemi.groundColor.copy(was.ground);
    if (camera.far !== was.far) { camera.far = was.far; camera.updateProjectionMatrix(); }
  }
  return {
    get look() { return look; },
    set look(v) { if (v === look) return; clear(); look = v; if (!PLACES[v]) color = onScreen(v); },
    /** a place, not a colour */
    get place() { return Object.hasOwn(PLACES, look); },
    get color() { return color; },
    get light() { return spec?.light ?? null; },
    clear,
    /** stand the place around a circuit. box: everything that must stay free; dist: how far away the camera is */
    fit(box, dist) {
      if (!this.place) return;
      const size = dist / 100, mid = box.getCenter(new THREE.Vector3()), x = Math.ceil((box.max.x - box.min.x) / 2 / size), z = Math.ceil((box.max.z - box.min.z) / 2 / size), now = [look, x, z].join();
      if (now !== key) {
        clear(); key = now;
        const b = new Builder();
        spec = BUILD[look](b, x, z);
        set = b.mesh(); set.add(sky(...spec.sky, spec.reach)); if (spec.sparks) set.add(spec.sparks);
        scene.add(set);
        hemi.color.set(spec.hemi[0]); hemi.groundColor.set(spec.hemi[1]); if (spec.sun) sun.color.set(spec.sun);
      }
      set.scale.setScalar(size); set.position.set(mid.x, -.03, mid.z);
      if (spec.sparks) spec.sparks.material.size = 1.6 * size;
      if (spec.fog) scene.fog = new THREE.Fog(onScreen(spec.fog), 150 * size, 620 * size);
      camera.far = Math.max(was.far, 1300 * size); camera.updateProjectionMatrix();
    },
    tick(dt) {
      time += dt;
      const p = spec?.sparks; if (!p) return;
      const at = p.geometry.attributes.position, from = p.userData.drift;
      for (let i = 0; i < at.count; i++) at.setXYZ(i, from[i * 3] + 2.5 * Math.sin(time * .5 + i), from[i * 3 + 1] + 1.8 * Math.sin(time * .8 + i * 2.1), from[i * 3 + 2] + 2.5 * Math.cos(time * .4 + i * 1.7));
      at.needsUpdate = true;
    },
  };
}
