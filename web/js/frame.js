// The blue frame around whatever is selected: a box whose lines stay equally thick on screen, however near or far it is.
// It follows its part or wire by itself, so nothing has to tell it that something moved.
import * as THREE from 'three';

const BLUE = new THREE.Color(0x1e88e5), WIDTH = 2.5, AIR = 0.12;      // WIDTH in screen pixels, AIR between the part and its frame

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
