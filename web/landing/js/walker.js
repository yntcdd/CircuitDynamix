// The robot that walks down the home page with the reader: from the top of the page, through the empty space between the sections and
// along the edge, to the board where it then builds a circuit (see "robot" in main.js). It is only drawn; it takes no clicks.
import * as THREE from 'three';
import { createFigure, S, TALL } from '../../js/robot-figure.js';

const { clamp, lerp } = THREE.MathUtils, EL = 0.42;                     // how far the camera looks down on it

/**
 * sections: the sections it passes, in order, the last one being where it works; spot(): { x, y, h } its place there, in pixels from the
 * top left of the page's <main>, once that is known; onArrive(), onLeave(): it hands over to the robot of that section and back; busy(): that robot is at work
;
 * turner: { grip(atRest): { x, y, az } the corner of the first circuit that it pushes (now, or when the circuit does not turn), or null, turn(angle): turns that circuit, whirl(): lets it spin on by itself }
 * title: the heading it sits on until the reader scrolls
 */
export function createWalker({ main, sections, stage, spot, onArrive, onLeave, busy, turner, title }) {
  const layer = document.createElement('div'), canvas = document.createElement('canvas');
  layer.className = 'walker notranslate'; layer.setAttribute('aria-hidden', 'true'); layer.append(canvas); main.append(layer);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 200), sun = new THREE.DirectionalLight('#fff', 2.5), figure = createFigure();
  sun.position.set(-10, 30, 22); cam.position.set(0, 60 * Math.sin(EL), 60 * Math.cos(EL)); cam.lookAt(0, 0, 0);
  const shade = new THREE.Mesh(new THREE.CircleGeometry(3.1, 40), new THREE.MeshBasicMaterial({ color: '#17191b', transparent: true, opacity: 0.2 })); shade.rotation.x = -Math.PI / 2; shade.scale.y = 0.8;
  scene.add(sun, new THREE.HemisphereLight('#fff', '#d9d5c8', 0.6), shade);
  const MID = TALL * 0.46, roll = new THREE.Group(), side = new THREE.Vector3(); roll.position.y = MID; scene.add(roll); const inner = new THREE.Group(); inner.position.y = -MID; roll.add(inner); inner.add(figure.duck);      // it turns over around its middle

  const held = [-1, 1].map(k => ({ at: new THREE.Vector3(k * 1.5 * S, 0, 0), dir: new THREE.Vector3(0, 0.9, 0.45), back: new THREE.Vector3(0, 0.45, -0.9), flat: 1 }));      // both palms against the board
  const PX = 1 / 16.6 / Math.cos(EL), HANDS = 3.2, NEAR = 5.8;                              // one of its own measures, as a share of its height on the page
  /** where it stands when its hands are at a place on the page */
  const behind = (p, a) => ({ x: p.x - Math.sin(a) * NEAR * PX * size, y: p.y + (HANDS * Math.cos(EL) - Math.cos(a) * NEAR * Math.sin(EL)) * PX * size, h: size, az: a });
  /** the same for the corner of the board */
  function pushing(atRest) {
    const g = turner?.grip(atRest); if (!g) return null;
    return behind(g, g.az);
  }
  /** beside the board, out of its way: here it lands, and here it watches */
  const watching = () => { const p = pushing(true); return p && { x: Math.max(size * 0.42, p.x - size * 1.5), y: p.y, h: size }; };
  /** its seat on the heading: on top of an o or the widest low letter of the first line, or else on its last letter */
  const pen = document.createElement('canvas').getContext('2d'), range = document.createRange(); let seat = null, seatFor = 0;
  function sitting(now) {
    if (seat && now < seatFor) return seat;
    seatFor = now + 400; seat = null;
    const m = main.getBoundingClientRect(), all = document.createTreeWalker(title, NodeFilter.SHOW_TEXT); let first = null;
    for (let n; (n = all.nextNode());) {
      if (!n.data.trim() || n.parentElement.closest('.vh, svg, script')) continue;
      range.selectNodeContents(n); const r = range.getBoundingClientRect(); if (r.width && (!first || r.top < first.top - r.height * 0.4)) first = { n, top: r.top };
    }
    if (!first) return null;
    const { n } = first, css = getComputedStyle(n.parentElement), low = n.data.search('o') + 1 || n.data.search('m') + 1 || n.data.search(/[aenu]/) + 1, from = (low || n.data.trimEnd().length) - 1, text = n.data[from];
    range.setStart(n, from); range.setEnd(n, from + text.length); const r = range.getBoundingClientRect(), em = parseFloat(css.fontSize);
    pen.font = `${css.fontWeight} ${em}px ${css.fontFamily}`; const k = pen.measureText(text);
    const y = r.top + (r.height - k.fontBoundingBoxAscent - k.fontBoundingBoxDescent) / 2 + k.fontBoundingBoxAscent - k.actualBoundingBoxAscent + em * 0.025;      // it sinks in a little: the top of a letter is round
    return seat = { x: r.left + r.width / 2 - m.left, y: y - m.top, h: clamp((y + scrollY - 76) / 0.74, 50, size * 0.66) };
  }
  let errand = null;
  const drop = () => { errand?.ok(); errand = null; };
  /** it goes somewhere by itself for a while. at(h): where, for its height h; tap: it presses something there;
   *  push: it puts its hands on what is there and faces this way (a function), until it is sent on. Resolves with true when that is done, or at once if the reader has moved on */
  const visit = (at, { tap = false, cheer = false, push = null } = {}) => new Promise(ok => { drop(); errand = { at, tap, cheer, push, ok, t: 0, age: 0 }; });

  let way = [], size = 0, drawn = 0, wide = 0;
  /** the way it goes: places on the page, each with the scroll position at which it should be there */
  function plan() {
    const m = main.getBoundingClientRect(), H = innerHeight, at = e => { const r = e.getBoundingClientRect(); return { top: r.top - m.top, bottom: r.bottom - m.top }; }, off = scrollY + m.top;
    wide = m.width; size = clamp(wide * 0.09, 82, 132);
    const gut = Math.max((wide - 1360) / 2, clamp(wide * 0.044, 18, 72)), slim = clamp(gut * 1.35, 60, size);          // smaller where it walks beside the text, so it covers nothing
    const phone = wide <= 760, edge = Math.min(gut / 2, 130), side = phone ? [edge, wide - edge] : [Math.max(edge, slim * 0.62 + 12), wide - edge], hero = at(sections[0]);
    const go = (x, y, seen, h) => way.push({ x, y, h, s: y + off - seen * H });
    way = [];
    way.push({ x: phone ? wide - size * 0.5 : gut + size * 0.55, y: at(sections[0].querySelector('.panel')).top - size * 0.1, s: 0 });
    let now = phone ? 1 : 0;
    // through the gap between the text and the buttons of the last section, if there is one
    const text = sections.at(-1).querySelector('.head p').getBoundingClientRect(), buttons = sections.at(-1).querySelector('.take').getBoundingClientRect(), gap = buttons.left - text.right > slim * 1.1 ? (buttons.left + text.right) / 2 - m.left : null;
    sections.slice(1).forEach((el, i) => {
      if (el === sections.at(-1) && gap) return;
      const { top } = at(el), pad = parseFloat(getComputedStyle(el).paddingTop), y = i ? top + 26 : top + pad - 20;
      go(i || phone ? side[now] : gut + size * 0.55, y, 0.95); now = 1 - now; go(side[now], y, 0.66, slim); go(side[now], y + 90, 0.62, slim);
    });
    const end = spot(), box = at(stage);
    if (gap) go(gap, at(sections.at(-1)).top - 10, 0.95);
    go(gap ?? side[now], box.top - 20, 0.88, slim);
    go(end?.x ?? wide / 2, end?.y ?? box.top + (box.bottom - box.top) * 0.4, 0.76); way.at(-1).h = end?.h;
    way.reduce((a, b) => { b.s = Math.max(b.s, a.s + 20); return b; });
    const most = document.documentElement.scrollHeight - H; if (way.at(-1).s > most) way.at(-1).s = most;
  }
  function wanted() {
    const s = scrollY; let i = 1; while (i < way.length - 1 && way[i].s < s) i++;
    const a = way[i - 1], b = way[i], k = clamp((s - a.s) / (b.s - a.s || 1), 0, 1), h = lerp(a.h ?? size, b.h ?? size, k);
    return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), h, end: i === way.length - 1 && k === 1 };
  }

  let reach = 0, tap = 0, fun = 0, seated = 0;
  // at the top of the page: sit on the heading, flip down beside the board, land, run to it, shove it, done (it watches the board spin); way: it goes along with the reader
  let act = scrollY < innerHeight * 0.03 ? 'sit' : 'way', actT = 0, hop = null, home = act === 'sit', down = false;
  const PULL = 0.24, SHOVE = 0.28, turning = t => t < PULL ? -0.16 * Math.sin(t / PULL * Math.PI / 2) : -0.16 + 0.6 * ((t - PULL) / SHOVE) ** 2;      // it swings back first
  /** one step of that. Returns where it should go, or null; it has moved by itself if `still` is set */
  function top(now, dt) {
    // once it has left the first screen it stays away until that is well in view again, or it would run to and fro
    const H = innerHeight, up = scrollY < H * 0.03 && !down, near = home = scrollY <= H * (home ? 0.56 : 0.4), become = a => { act = a; actT = 0; };
    actT += dt;
    const leap = (to, then) => { hop = { from: { ...me }, to, then, t: 0, way: Math.sign(to().x - me.x) }; };
    if (hop) {
      const b = near && hop.to(); if (!b) { hop = null; become('way'); return null; }
      hop.t = Math.min(1, hop.t + dt / 0.95); const u = hop.t, a = hop.from;
      me.x = lerp(a.x, b.x, u); me.y = lerp(a.y, b.y, u) - Math.sin(u * Math.PI) * size * 1.15; me.h = lerp(a.h, b.h, u);
      if (u === 1) { become(hop.then); hop = null; }
      return { ...me, still: true };
    }
    if (act === 'sit') {
      const p = sitting(now); if (!p) { become('way'); return null; }
      if (up) { Object.assign(me, p); return { ...p, still: true }; }
      if (near && watching()) leap(watching, 'land'); else if (!near) become('way');
      return { ...me, still: true };
    }
    if (act === 'land') {                                                          // deep in its knees for a moment, arms up
      if (!near) { become('way'); return null; }
      if (actT > 0.45) become('run');
      return { ...me, still: true };
    }
    if (act === 'shove') {
      const over = actT >= PULL + SHOVE || !near; turner.turn(turning(Math.min(actT, PULL + SHOVE)));
      const p = pushing(); if (p) Object.assign(me, { x: p.x, y: p.y, h: p.h });
      if (over) { turner.whirl(); become('done'); }
      return { ...p, still: true, push: true };
    }
    if (!near) { if (act !== 'way') become('way'); return null; }
    const beside = watching(); if (!beside) return null;
    if (act === 'run') {
      const p = pushing(); if (Math.hypot(p.x - me.x, p.y - me.y) < size * 0.1) become('shove');
      return { ...p, push: true };
    }
    // it does not go up on the heading again: it would only jump up and down there
    return beside;
  }
  let me = null, gone = false, az = 0, phase = 0, stride = 0, run = 0, idle = 2, wave = 0, vx = 0, vy = 0, turned = 0, tuck = 0, last = 0, raf = 0, moved = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    if (!way.length) return;
    let to = wanted(); me ??= { ...(act === 'sit' && sitting(now) || to) };
    // busy further down the page: whatever it did at the top is over, or it would go on with that from here
    if (errand || gone) { if (act === 'shove') turner.whirl(); act = 'way'; hop = null; }
    if (errand && !gone) {
      const spot = errand.at(size), p = errand.push ? behind(spot, errand.push()) : spot, y = p.y + main.getBoundingClientRect().top;
      if (y < 90 || y > innerHeight + 60) drop(); else { errand.age += dt; to = { h: size, ...p, end: false }; }
    }
    const own = !errand && !gone ? top(now, dt) : null; if (own) to = { end: false, ...own };
    if (gone) {
      if (to.end || busy() && stage.getBoundingClientRect().top < innerHeight || scrollY > way.at(-1).s - innerHeight * 0.2) return;
      gone = false; onLeave(); plan(); me = { ...way.at(-1), h: way.at(-1).h ?? size }; to = wanted(); canvas.style.opacity = 1;       // the reader goes up again, so it goes along
    }
    // it is never left far behind
    const far = innerHeight * 0.7; if (Math.abs(to.y - me.y) > far) me.y = to.y - Math.sign(to.y - me.y) * far;
    const k = 1 - Math.exp(-dt * (errand?.push && errand.t ? 18 : own?.push ? 9 : 6)), dx = own?.still ? 0 : (to.x - me.x) * k, dy = own?.still ? 0 : (to.y - me.y) * k, d = Math.hypot(dx, dy), speed = d / dt / me.h;                 // in its own heights a second
    me.x += dx; me.y += dy; if (!own?.still) me.h += (to.h - me.h) * k;
    const ramp = (v, on, rate) => v + ((on ? 1 : 0) - v) * Math.min(1, dt * rate), there = !!(own?.push || errand?.push) && (own?.still || Math.hypot(to.x - me.x, to.y - me.y) < size * 0.3), sit = act === 'sit' && !hop, cheers = act === 'done' && actT > 0.3 && actT < 4;
    // which way it goes, evened out, so that uneven scrolling does not make it turn to and fro
    const even = 1 - Math.exp(-dt * 10); vx += (dx / dt / me.h - vx) * even; vy += (dy / dt / me.h - vy) * even; const pace = Math.hypot(vx, vy);
    reach = ramp(reach, there, 16); seated = ramp(seated, sit, 14); shade.visible = !hop && !turned; shade.scale.set(sit ? 0.62 : 1, sit ? 0.6 : 0.8, 1);
    let face = sit ? 0.45 : 0, pressing = false, glad = false;
    if (errand) {
      if (Math.hypot(to.x - me.x, to.y - me.y) < 8) errand.t += dt;
      pressing = errand.tap && errand.t < 0.75; if (pressing) face = 0.12;
      if (errand.t > (errand.tap ? 0.5 : errand.push ? 0.3 : 0.05) || errand.age > 3) errand.ok(true);
      glad = errand.cheer && errand.t > 0.2 || errand.tap && errand.t > 0.95;
    }
    tap = ramp(tap, pressing && errand.t > 0.12, 12); fun = ramp(fun, glad || cheers || hop || act === 'land', hop ? 14 : 8);
    if (there) { idle = 0; az += Math.atan2(Math.sin(to.az - az), Math.cos(to.az - az)) * Math.min(1, dt * 12); }
    else if (hop) { idle = 0; const a = hop.way * 1.15; az += Math.atan2(Math.sin(a - az), Math.cos(a - az)) * Math.min(1, dt * 9); }
    else {
      // it looks where it goes, more so the faster it is, but its face always stays towards the reader: up the page it walks backwards
      const quick = pressing && errand.t > 0 ? 0 : THREE.MathUtils.smoothstep(pace, 0.1, 0.9), a = lerp(face, clamp(Math.atan2(vx, Math.abs(vy)), -1.15, 1.15), quick);
      idle = pace > 0.12 ? 0 : idle + dt; az += Math.atan2(Math.sin(a - az), Math.cos(a - az)) * Math.min(1, dt * (face ? 14 : 8));
    }
    az = Math.atan2(Math.sin(az), Math.cos(az));
    phase += d / me.h / (0.34 + speed / 4.2) * Math.PI * 2;                                             // longer steps when it is quicker
    const ease = Math.min(1, dt * 10); stride += (clamp(speed / 0.7, 0, 1) - stride) * ease; run += (clamp(speed / 4, 0, 1) - run) * ease;
    const hello = !errand && !cheers && idle > 1.2 && (idle - 1.2) % 7 < 2.2; wave += ((hello ? 1 : 0) - wave) * Math.min(1, dt * 7);
    if (to.end && Math.hypot(to.x - me.x, to.y - me.y) < 3 && Math.abs(az) < 0.3) { gone = true; canvas.style.opacity = 0; onArrive(); return; }
    // on a phone there is no empty edge to walk on, so it steps aside once the page stands still
    moved = d > 0.4 ? 0 : moved + dt; canvas.style.opacity = wide <= 760 && !errand && !own && moved > 1.1 && scrollY > 40 ? 0 : 1;
    // the flip; if the reader scrolls on in the middle of it, it quickly turns the rest of the way and is upright again
    if (hop) { const u = hop.t, { smoothstep } = THREE.MathUtils; turned = smoothstep(u, 0.1, 0.9) * Math.PI * 2; tuck = smoothstep(u, 0.12, 0.34) * (1 - smoothstep(u, 0.66, 0.92)); }
    else { turned = turned && turned + dt * 16 < Math.PI * 2 ? turned + dt * 16 : 0; tuck = turned ? Math.min(tuck, (Math.PI * 2 - turned) / 2) : 0; }
    if (me.y - me.h * 1.3 + main.getBoundingClientRect().top > innerHeight || me.y + main.getBoundingClientRect().top < -me.h) return;
    const crouch = act === 'land' ? Math.sin(Math.min(1, actT / 0.4) * Math.PI) : 0, ahead = Math.atan2(vx, vy) - az, go = pace > 0.05 ? new THREE.Vector3(Math.sin(ahead), 0, Math.cos(ahead)) : undefined;
    roll.quaternion.setFromAxisAngle(side.set(Math.cos(az), 0, -Math.sin(az)), turned);
    figure.stand({ az, tuck, crouch, go, phase, stride, run: run * (1 - reach), wave, tap, fun, sit: seated, reach, hands: HANDS, held: reach > 0.01 ? held : undefined, real: now / 1000 });
    const W = Math.round(me.h * 1.9), H = Math.round(me.h * 1.75);
    if (Math.abs(W - drawn) > 1) { drawn = W; renderer.setSize(W, H); const u = TALL * Math.cos(EL) / me.h; Object.assign(cam, { left: -W / 2 * u, right: W / 2 * u, top: H * 0.76 * u, bottom: -H * 0.24 * u }); cam.updateProjectionMatrix(); }
    canvas.style.transform = `translate(${me.x - W / 2}px,${me.y - H * 0.76}px)`;
    renderer.render(scene, cam);
  }
  plan(); new ResizeObserver(plan).observe(main); addEventListener('resize', plan);
  raf = requestAnimationFrame(frame);
  return { plan, visit, free: drop,
    /** it has nothing to do at the top of the page */
    ready: () => !gone && !errand && !hop && (act === 'way' || act === 'done' && actT > 4),
    /** down from the heading, also when the reader does not scroll */
    comeDown() { down = true; } };
}
export { TALL };
