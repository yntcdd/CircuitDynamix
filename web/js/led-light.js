// The light of a glowing LED, the way a camera sees one: the plastic is lit from inside, deep in colour at its edges and warmer
// towards the middle, with the hot chip low in the body, a second glow under the tip and a darker band above the rim.
// Used by the editor and by the home page.

/** [edge, body, hot] colour of each kind of LED */
export const LED_GLOW = {
  red: ['#e00400', '#ff4000', '#ffe614'], yellow: ['#e87800', '#ffb300', '#fffbb4'], orange: ['#e23c00', '#ff7a00', '#fff27a'],
  green: ['#009422', '#1fe03a', '#e2ff8c'], blue: ['#0a1fe0', '#2b6cff', '#c9f4ff'], white: ['#9dbcff', '#e6eeff', '#ffffff'],
  amber: ['#e85a00', '#ff9500', '#fff39a'], cyan: ['#0089b8', '#12e0f0', '#dcffff'], violet: ['#4a00d8', '#9040ff', '#ecd2ff'], pink: ['#e0106e', '#ff5cae', '#ffe3f1'],
  warmwhite: ['#ff9d3c', '#ffdca4', '#fffaf0'], coolwhite: ['#6fa0ff', '#cfe2ff', '#ffffff'], ir: ['#1a0008', '#2a0010', '#3a0010'], uv: ['#3a00b8', '#6a28ff', '#c9a8ff'],
};

const VERT_HEAD = 'varying vec3 vLedAt;\nvarying vec3 vLedRay;\n';
const VERT = `
  vLedAt = position;
  vLedRay = isOrthographic ? (inverse(modelViewMatrix) * vec4(0., 0., -1., 0.)).xyz : position - (inverse(modelViewMatrix) * vec4(0., 0., 0., 1.)).xyz;`;
const FRAG_HEAD = `uniform float uLit;
uniform vec3 uEdge, uBody, uHot;
uniform vec4 uLed;                       // middle x, z · bottom · height
uniform float uLedR;
varying vec3 vLedAt;
varying vec3 vLedRay;
/** how near the line of sight passes to a point inside the lens, as a soft spot of the given width and height */
float ledSpot(vec3 at, vec3 ray, vec3 c, vec2 size) {
  vec3 s = vec3(size.x, size.y, size.x), p = (at - c) / s, d = normalize(ray / s);
  vec3 q = p - d * dot(p, d);
  return exp(-dot(q, q));
}
`;
const FRAG = `
  if (uLit > .002) {
    vec3 at = vec3((vLedAt.x - uLed.x) / uLedR, (vLedAt.y - uLed.z) / uLed.w, (vLedAt.z - uLed.y) / uLedR);
    vec3 ray = normalize(vec3(vLedRay.x / uLedR, vLedRay.y / uLed.w, vLedRay.z / uLedR));
    // halfway through the lens along the line of sight: where the light seen here comes from
    float flat2 = max(dot(ray.xz, ray.xz), .05), h = clamp(at.y - ray.y * clamp(dot(at.xz, ray.xz) / flat2, -1., 1.), 0., 1.);
    float facing = clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0., 1.);
    float body = smoothstep(.17, .34, h), rim = smoothstep(.04, .62, facing);
    float die = ledSpot(at, ray, vec3(0., .33, 0.), vec2(.46, .1)), wide = ledSpot(at, ray, vec3(0., .36, 0.), vec2(1., .24)), tip = ledSpot(at, ray, vec3(0., .99, 0.), vec2(.7, .3));
    float foot = smoothstep(.02, .05, at.y) * smoothstep(.1, .055, at.y);
    float heat = rim * (.26 * body + .4 * wide * body + .62 * tip) + die * 1.05 * smoothstep(.0, .3, facing) + .3 * foot;
    heat *= mix(.45, 1., uLit);
    vec3 glow = mix(uEdge * mix(.62, 1., rim), uBody, smoothstep(.05, .5, heat));
    glow = mix(glow, uHot, smoothstep(.5, 1.2, heat));
    vec3 shine = outgoingLight * .07;
    outgoingLight = mix(outgoingLight, glow * mix(.5, 1.08, uLit) + shine, smoothstep(0., .3, uLit));
    diffuseColor.a = mix(diffuseColor.a, .985, smoothstep(0., .4, uLit));
  }
  #include <opaque_fragment>`;

/**
 * Give the clear plastic of an LED (a MeshPhysicalMaterial) this light. `box` is the box of the lens geometry, axis along y.
 * Returns { color(name | [edge, body, hot] THREE.Color), lit(0…1) }.
 */
export function ledLight(T, mat, box) {
  const hue = n => LED_GLOW[n].map(c => new T.Color(c));
  const [e, b, h] = hue('red'), r = Math.min(box.max.x - box.min.x, box.max.z - box.min.z) / 2;
  const u = { uLit: { value: 0 }, uEdge: { value: e }, uBody: { value: b }, uHot: { value: h }, uLedR: { value: r }, uLed: { value: new T.Vector4((box.min.x + box.max.x) / 2, (box.min.z + box.max.z) / 2, box.min.y, box.max.y - box.min.y) } };
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = VERT_HEAD + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + VERT);
    sh.fragmentShader = FRAG_HEAD + sh.fragmentShader.replace('#include <opaque_fragment>', FRAG);
  };
  mat.customProgramCacheKey = () => 'led-light';
  return {
    color(c) { const [x, y, z] = typeof c === 'string' ? hue(LED_GLOW[c] ? c : 'red') : c; u.uEdge.value.copy(x); u.uBody.value.copy(y); u.uHot.value.copy(z); },
    lit(v) { u.uLit.value = Math.max(0, Math.min(1, v)); },
  };
}

let halo = null;
/** the soft, tight glow in the air around a lit LED; set its material's colour and opacity */
export function ledHalo(T, size) {
  if (!halo) {
    const c = document.createElement('canvas'), n = c.width = c.height = 128, g = c.getContext('2d'), q = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    for (const [k, a] of [[0, .62], [.24, .5], [.36, .24], [.5, .1], [.72, .03], [1, 0]]) q.addColorStop(k, `rgba(255,255,255,${a})`);
    g.fillStyle = q; g.fillRect(0, 0, n, n); halo = c;
  }
  const map = new T.CanvasTexture(halo); map.colorSpace = T.SRGBColorSpace;
  const s = new T.Sprite(new T.SpriteMaterial({ map, transparent: true, opacity: 0, depthWrite: false }));
  s.scale.setScalar(size); s.raycast = () => { }; s.visible = false;
  s.boundingBox = new T.Box3();                       // light has no size: the box around a picked LED fits the LED itself
  return s;
}

let pool = null;
/** the light an LED throws on what lies under it: it colours that, strongest right under the LED, and leaves dark holes dark. Lies flat; set its material's colour and opacity */
export function ledPool(T, size) {
  if (!pool) {
    const c = document.createElement('canvas'), n = c.width = c.height = 256, g = c.getContext('2d'), q = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    for (const [k, a] of [[0, 1], [.12, .86], [.25, .52], [.42, .24], [.65, .08], [1, 0]]) q.addColorStop(k, `rgba(255,255,255,${a})`);
    g.fillStyle = q; g.fillRect(0, 0, n, n); pool = c;
  }
  const map = new T.CanvasTexture(pool); map.colorSpace = T.SRGBColorSpace;
  const m = new T.Mesh(new T.PlaneGeometry(size, size), new T.MeshBasicMaterial({ map, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, premultipliedAlpha: true, blending: T.CustomBlending, blendSrc: T.DstColorFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor }));
  m.rotation.x = -Math.PI / 2; m.raycast = () => { };
  return m;
}
