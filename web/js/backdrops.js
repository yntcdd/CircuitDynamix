// What stands behind the circuit on the Animate screen: one plain colour, or a real place: a photo all round (web/assets/backdrops, made by
// tools/backdrops/make.py), the light that was there, and a table or a piece of ground under the circuit that catches its shadows.
import * as THREE from 'three';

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

/* The places. face: which part of the photo is straight ahead (0 to 1 from its left side); lift: how far the photo is moved up, in degrees; wider: how much wider the lens of the photo is than that of
   the circuit, so that more of the place is in the picture;
   ground: the picture on the table or the ground, tile: how many bench units it covers, soft: the ground goes over into the photo without an edge;
   plain: the colour while the photo loads; light: as in main.js; sun: its colour and where it comes from */
const SETS = {
  office: { face: .14, lift: 0, wider: 1.5, ground: 'wood', tile: 170, tint: [1.9, 1.75, 1.6], plain: '#cfc8be', light: { hemi: 0, sun: 2.1, env: .55, bg: 0, lamp: 0, rim: 0 }, sun: ['#fff4e6', -40, 44, -44] },
  workshop: { face: .5, lift: 0, wider: 1.8, ground: 'wood', tile: 150, tint: [1.3, 1.2, 1.1], plain: '#b3a88f', light: { hemi: 0, sun: 2.1, env: .55, bg: 0, lamp: 0, rim: 0 }, sun: ['#fff0d2', 30, 44, -46] },
  forest: { face: .55, lift: 0, wider: 1.6, ground: 'earth', tile: 110, tint: [.5, .47, .4], soft: true, plain: '#6d7a58', light: { hemi: 0, sun: 2.2, env: .5, bg: 0, lamp: 0, rim: 0 }, sun: ['#fff3d6', 44, 44, -40] },
  fantasy: { face: .4, lift: 0, wider: 1.7, ground: 'rock', tile: 130, tint: [.5, .5, .56], soft: true, plain: '#3f4468', light: { hemi: 0, sun: 1.1, env: .45, bg: .35, lamp: 0, rim: 0 }, sun: ['#c4ccff', 24, 42, -50], flies: 90 },
};
const FOLDER = 'assets/backdrops/';

/** the photo, always as far away as can be; its colours come through the tone mapping unchanged (see onScreen) */
function photoDome(map, spec) {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: { map: { value: map }, turn: { value: spec.face - .25 }, lift: { value: THREE.MathUtils.degToRad(spec.lift) }, wider: { value: spec.wider } },
    vertexShader: `uniform float lift, wider; varying vec3 way;
      void main() {
        way = position;
        vec3 p = mat3(viewMatrix) * position;
        p.yz = mat2(cos(lift), sin(lift), -sin(lift), cos(lift)) * p.yz;
        gl_Position = projectionMatrix * vec4(p, 1.0);
        gl_Position.xy /= wider; gl_Position.z = gl_Position.w * .99999;
      }`,
    fragmentShader: `uniform sampler2D map; uniform float turn; varying vec3 way;
      void main() {
        vec3 d = normalize(way);
        vec3 c = texture2D(map, vec2(fract(atan(d.z, d.x) * .15915494 + .5 + turn), .5 - asin(clamp(d.y, -1., 1.)) * .31830989)).rgb;
        float top = max(c.r, max(c.g, c.b));
        if (top > .76) c *= (.0576 / (1. - min(top, .96)) + .52) / top;
        float low = min(c.r, min(c.g, c.b));
        gl_FragColor = vec4(c + (low >= .04 ? .04 : sqrt(low / 6.25) - low), 1.);
      }`,
  }));
  dome.frustumCulled = false; dome.renderOrder = -10;
  return dome;
}

/** the soft dark edge where something stands on the table; it comes as the piece lands */
function contact({ obj, box }) {
  const m = 4, w = (box.max.x - box.min.x) / 2, h = (box.max.z - box.min.z) / 2;
  const s = new THREE.Mesh(new THREE.PlaneGeometry(2 * (w + m), 2 * (h + m)).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { halfSize: { value: new THREE.Vector2(w, h) }, dark: { value: 0 } },
    vertexShader: 'varying vec2 at; void main() { at = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec2 halfSize; uniform float dark; varying vec2 at;
      void main() { float d = length(max(abs(at) - halfSize + .5, 0.)); float a = max(0., 1. - d / ${m.toFixed(1)}); gl_FragColor = vec4(0., 0., 0., dark * a * a); }`,
  }));
  s.position.set((box.min.x + box.max.x) / 2, -.02, (box.min.z + box.max.z) / 2); s.renderOrder = 1;
  s.userData = { obj, home: obj.position.clone() };
  return s;
}

/** small lights that float about */
function fireflies(n) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, '#fff'); r.addColorStop(.18, 'rgba(255,240,170,.95)'); r.addColorStop(.45, 'rgba(255,200,90,.22)'); r.addColorStop(1, 'rgba(255,180,60,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  let seed = 7; const rnd = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };
  // in units of a hundredth of the camera's distance; none in front of the circuit
  const from = new Float32Array(Array.from({ length: n }, () => [rnd(-110, 110), rnd(3, 46), rnd(-130, -28)]).flat()), geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(from.slice(), 3));
  const p = new THREE.Points(geo, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size: 3, color: new THREE.Color(2.2, 1.9, 1.2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  p.userData.from = from; p.frustumCulled = false;
  return p;
}

export function createBackdrop({ scene, sun, camera, pmrem }) {
  const was = { sun: sun.color.clone(), env: scene.environment, far: camera.far };
  const loaded = new Map();            // place -> promise of its pictures; the last place looked at stays in the memory of the graphics card
  let look = '#ffc928', set = null, files = null, spec = null, color = onScreen(look), time = 0, room = null, ready = Promise.resolve(true);

  async function photo(url) {
    const blob = await (await fetch(url).then(r => { if (!r.ok) throw new Error(url); return r; })).blob(), small = Math.min(innerWidth, innerHeight) < 700;      // phones have less memory
    const t = new THREE.Texture(await createImageBitmap(blob, small ? { resizeWidth: 4096, resizeHeight: 2048, resizeQuality: 'high' } : {}));
    t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
    return t;
  }
  async function lightOf(url, face) {
    const buf = await fetch(url).then(r => { if (!r.ok) throw new Error(url); return r.arrayBuffer(); }), from = new Uint16Array(buf), W = 128, H = 64, to = new Uint16Array(from.length), by = Math.round((face - .25) * W) + W;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let k = 0; k < 4; k++) to[((H - 1 - y) * W + x) * 4 + k] = from[(y * W + (x + by) % W) * 4 + k];      // turned like the photo
    const t = new THREE.DataTexture(to, W, H, THREE.RGBAFormat, THREE.HalfFloatType, THREE.EquirectangularReflectionMapping, undefined, undefined, THREE.LinearFilter, THREE.LinearFilter);
    t.needsUpdate = true;
    const env = pmrem.fromEquirectangular(t); t.dispose();
    return env;
  }
  async function texture(url, isColor) {
    const t = await new THREE.TextureLoader().loadAsync(url);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (isColor) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  function load(place) {
    if (!loaded.has(place)) {
      const s = SETS[place], g = FOLDER + s.ground;
      const all = Promise.all([photo(`${FOLDER}${place}-photo.webp`), lightOf(`${FOLDER}${place}-light.bin`, s.face), texture(`${g}-diff.webp`, true), texture(`${g}-nor.webp`), texture(`${g}-rough.webp`)]);
      loaded.set(place, all);
      all.catch(() => loaded.delete(place));      // tried again next time
    }
    return loaded.get(place);
  }
  function forget(place) {
    const p = loaded.get(place); if (!p) return;
    loaded.delete(place); p.then(l => l.forEach(x => x.dispose())).catch(() => {});
  }
  function clear() {
    if (set) { scene.remove(set); set.traverse(o => { if (o.isPoints) o.material.map.dispose(); o.geometry?.dispose(); o.material?.dispose(); }); }
    set = null; spec = null; scene.environment = was.env; sun.color.copy(was.sun);
    if (camera.far !== was.far) { camera.far = was.far; camera.updateProjectionMatrix(); }
  }

  function build() {
    clear();
    const { box, dist } = room, [map, env, diff, nor, rough] = files, mid = box.getCenter(new THREE.Vector3());
    spec = SETS[look]; set = new THREE.Group(); set.add(photoDome(map, spec));
    const mat = new THREE.MeshStandardMaterial({ map: diff, normalMap: nor, roughnessMap: rough, color: new THREE.Color(...spec.tint) });
    let geo;
    if (spec.soft) {
      const size = Math.max(dist, box.max.x - mid.x, box.max.z - mid.z);
      geo = new THREE.CircleGeometry(size * 1.5, 72).rotateX(-Math.PI / 2); mat.transparent = true;
      mat.onBeforeCompile = s => {
        s.uniforms.reach = { value: size };
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 fromMiddle;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfromMiddle = position.xz;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 fromMiddle; uniform float reach;')
          // the uneven edge follows the light and dark of the ground itself
          .replace('#include <map_fragment>', '#include <map_fragment>\nfloat away = length(fromMiddle) / reach + (dot(diffuseColor.rgb, vec3(.33)) - .2) * .5; diffuseColor.a *= 1. - smoothstep(.72, 1.25, away);');
      };
      geo.translate(mid.x, 0, mid.z);
    } else {                                    // a long table: its far edge is just behind the circuit
      const back = box.min.z - dist * .24, front = box.max.z + dist * .9, half = Math.max(dist * 2.2, box.max.x - box.min.x), thick = dist * .05;
      geo = new THREE.BoxGeometry(half * 2, thick, front - back).translate(mid.x, -thick / 2, (front + back) / 2);
    }
    const at = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;      // the picture lies on it at its real size, whatever the size of the table
    for (let i = 0; i < at.count; i++) uv.setXY(i, (n.getX(i) > .5 || n.getX(i) < -.5 ? at.getZ(i) : at.getX(i)) / spec.tile, (Math.abs(n.getY(i)) > .5 ? -at.getZ(i) : at.getY(i)) / spec.tile);
    const ground = new THREE.Mesh(geo, mat); ground.position.y = -.03; ground.receiveShadow = true; set.add(ground);
    if (spec.flies) { const f = fireflies(spec.flies), k = dist / 100; f.scale.setScalar(k); f.position.set(mid.x, 0, mid.z); f.material.size = 3 * k; set.add(f); }
    for (const f of room.feet) set.add(contact(f));
    scene.add(set); scene.environment = env.texture; sun.color.set(spec.sun[0]);
    camera.far = Math.max(was.far, dist * 8); camera.updateProjectionMatrix();
  }

  return {
    get look() { return look; },
    set look(v) { if (v === look) return; clear(); if (PLACES[look]) forget(look); files = null; look = v; ready = Promise.resolve(true); color = onScreen(PLACES[v] ? SETS[v].plain : v); },
    /** a place, not a colour */
    get place() { return Object.hasOwn(PLACES, look); },
    /** the colour behind the circuit: also of a place, until its photo is there; null when it is */
    get color() { return set ? null : color; },
    get light() { return spec?.light ?? null; },
    /** where the light comes from in this place */
    get sunAt() { return this.place ? new THREE.Vector3(...SETS[look].sun.slice(1)) : null; },
    /** true once everything is there, false if it could not be loaded */
    get ready() { return ready; },
    clear() { clear(); room = null; },
    /** put the place around a circuit. box: everything that must stay free; dist: how far away the camera is; feet: what stands on the table */
    fit(box, dist, feet) {
      if (!this.place) return;
      if (set && room?.dist === dist && room.box.equals(box)) return;
      room = { box: box.clone(), dist, feet };
      if (files) { build(); return; }
      const want = look;
      ready = load(want).then(l => { if (look === want) { files = l; if (room) build(); } return true; }, e => { console.warn('[background]', e); return look !== want; });
    },
    tick(dt) {
      time += dt;
      for (const s of set?.children ?? []) if (s.userData.home) s.material.uniforms.dark.value = s.userData.obj.visible ? .85 * Math.max(0, 1 - s.userData.obj.position.distanceTo(s.userData.home) / 5) : 0;
      const p = set?.children.find(o => o.isPoints); if (!p) return;
      const at = p.geometry.attributes.position, from = p.userData.from;
      for (let i = 0; i < at.count; i++) at.setXYZ(i, from[i * 3] + 2.5 * Math.sin(time * .5 + i), from[i * 3 + 1] + 1.8 * Math.sin(time * .8 + i * 2.1), from[i * 3 + 2] + 2.5 * Math.cos(time * .4 + i * 1.7));
      at.needsUpdate = true;
    },
  };
}
