// The blue frame around whatever is selected: a box around a part, an outline along a wire. Its lines stay equally thick on screen, however near or far it is.
// It follows its part or wire by itself, so nothing has to tell it that something moved.
import * as THREE from 'three';

const BLUE = new THREE.Color(0x1e88e5), WIDTH = 1.5, AIR = 0.12;      // WIDTH in screen pixels, AIR between the part and its frame

const geometry = (() => {
  const from = [], to = [], k = [], index = [];
  for (const axis of [0, 1, 2]) for (const u of [0, 1]) for (const v of [0, 1]) {
    const a = [0, 0, 0], b = [0, 0, 0], n = from.length / 3;
    a[(axis + 1) % 3] = b[(axis + 1) % 3] = u; a[(axis + 2) % 3] = b[(axis + 2) % 3] = v; b[axis] = 1;
    for (const [end, side] of [[0, -1], [0, 1], [1, -1], [1, 1]]) { from.push(...a); to.push(...b); k.push(end, side); }
    index.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(from, 3));
  g.setAttribute('to', new THREE.Float32BufferAttribute(to, 3));
  g.setAttribute('k', new THREE.Float32BufferAttribute(k, 2));
  g.setIndex(index);
  return g;
})();

export class Frame extends THREE.Mesh {
  /** @param targets  the objects it goes around */
  constructor(targets) {
    const u = { lo: { value: new THREE.Vector3() }, hi: { value: new THREE.Vector3() }, size: { value: new THREE.Vector2() }, near: { value: 0.1 }, color: { value: BLUE }, wide: { value: WIDTH } };
    super(geometry, new THREE.ShaderMaterial({
      uniforms: u, depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide,
      vertexShader: `
        attribute vec3 to; attribute vec2 k;
        uniform vec3 lo, hi; uniform vec2 size; uniform float near, wide;
        void main() {
          vec4 a = viewMatrix * vec4(mix(lo, hi, position), 1.0), b = viewMatrix * vec4(mix(lo, hi, to), 1.0);
          float z = -near * 1.01;                      // a line that passes the camera stops just in front of it
          if (a.z > z && b.z < z) a = mix(b, a, (z - b.z) / (a.z - b.z));
          else if (b.z > z && a.z < z) b = mix(a, b, (z - a.z) / (b.z - a.z));
          vec4 p = projectionMatrix * a, q = projectionMatrix * b, here = k.x < 0.5 ? p : q;
          vec2 way = (q.xy / q.w - p.xy / p.w) * size;
          way = length(way) > 1e-3 ? normalize(way) : vec2(1.0, 0.0);
          vec2 off = vec2(-way.y, way.x) * k.y + way * (k.x * 2.0 - 1.0);      // sideways, and a little past the corner so corners are closed
          here.xy += off * wide / size * here.w;
          gl_Position = here;
        }`,
      fragmentShader: 'uniform vec3 color; void main() { gl_FragColor = vec4(color, 1.0); }',
    }));
    this.frustumCulled = false;
    this.renderOrder = 4;
    this.raycast = () => {};
    const box = new THREE.Box3();
    this.onBeforeRender = (renderer, scene, camera) => {
      box.makeEmpty();
      for (const o of targets) box.expandByObject(o);
      if (box.isEmpty()) box.set(u.lo.value, u.lo.value);
      u.lo.value.copy(box.min).addScalar(-AIR); u.hi.value.copy(box.max).addScalar(AIR);
      renderer.getSize(u.size.value); u.near.value = camera.near; this.material.uniformsNeedUpdate = true;
    };
  }
  dispose() { this.material.dispose(); }
}

const HUG = 1.5;                // screen pixels between a wire and its outline
/** the outline of a wire: a ribbon along it that always faces the camera, of which only the edge is drawn */
export class WireFrame extends THREE.Mesh {
  /** @param wire  its curve is drawn afresh whenever the wire moves; thick: how thick it is at a distance from its nearest end */
  constructor(wire, thick) {
    const u = { size: { value: new THREE.Vector2() }, near: { value: 0.1 }, color: { value: BLUE }, wide: { value: WIDTH }, hug: { value: HUG } };
    super(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
      uniforms: u, depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide,
      vertexShader: `
        attribute vec3 before, after; attribute vec3 k;      // k: which side, how far past the end (-1, 0 or 1), how thick the wire is here
        uniform vec2 size; uniform float near, wide, hug;
        varying vec2 at; varying float edge;
        vec2 onScreen(vec3 p) { vec4 v = viewMatrix * vec4(p, 1.0); v.z = min(v.z, -near); vec4 q = projectionMatrix * v; return q.xy / q.w * size * 0.5; }
        void main() {
          vec4 here = projectionMatrix * viewMatrix * vec4(position, 1.0);
          vec2 way = onScreen(after) - onScreen(before);
          way = length(way) > 1e-3 ? normalize(way) : vec2(1.0, 0.0);
          edge = k.z * projectionMatrix[1][1] * size.y * 0.5 / max(here.w, near) + hug + wide;
          float reach = edge + 1.0;
          at = vec2(k.y, k.x) * reach;
          here.xy += (way * k.y + vec2(-way.y, way.x) * k.x) * reach / (size * 0.5) * here.w;
          gl_Position = here;
        }`,
      fragmentShader: `
        uniform vec3 color; uniform float wide; varying vec2 at; varying float edge;
        void main() {
          float d = length(at), a = clamp(edge - d + 0.5, 0.0, 1.0) * clamp(d - edge + wide + 0.5, 0.0, 1.0);
          if (a <= 0.0) discard;
          gl_FragColor = vec4(color, a);
        }`,
    }));
    this.wire = wire; this.thick = thick; this.drawn = null;
    this.frustumCulled = false;
    this.renderOrder = 4;
    this.raycast = () => {};
    this.onBeforeRender = (renderer, scene, camera) => { renderer.getSize(u.size.value); u.near.value = camera.near; this.material.uniformsNeedUpdate = true; };
  }
  updateMatrixWorld(force) {                  // once a frame, before drawing
    if (this.wire.curve && this.wire.curve !== this.drawn) this.follow();
    super.updateMatrixWorld(force);
  }
  follow() {
    const { curve, length } = this.wire, n = Math.max(48, Math.min(400, Math.round(length * 5)));
    this.drawn = curve;
    const pts = Array.from({ length: n + 1 }, (_, i) => curve.getPointAt(i / n)), pos = [], before = [], after = [], k = [], index = [];
    const put = (i, past) => { for (const side of [-1, 1]) { pos.push(...pts[i]); before.push(...pts[Math.max(0, i - 1)]); after.push(...pts[Math.min(n, i + 1)]); k.push(side, past, this.thick(Math.min(i, n - i) / n * length)); } };
    put(0, -1); for (let i = 0; i <= n; i++) put(i, 0); put(n, 1);
    for (let i = 0; i < n + 2; i++) { const a = 2 * i; index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    const g = new THREE.BufferGeometry();
    for (const [name, list] of [['position', pos], ['before', before], ['after', after], ['k', k]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
    g.setIndex(index);
    this.geometry.dispose(); this.geometry = g;
  }
  dispose() { this.geometry.dispose(); this.material.dispose(); }
}
