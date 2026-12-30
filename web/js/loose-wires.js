// Loose jumper wires lying around the page. They are only decoration: they look for empty space, never cover words, pictures or
// buttons, take no clicks, and move out of the way when the page changes.
const main = document.querySelector('main');
const COLORS = ['#c9301f', '#218650', '#2358c5', '#26282b', '#e8701a'];
const KEEP_OUT = 'img,svg,canvas,video,picture,button,input,select,textarea,summary,pre,table,.stage,.panel,.pals,[data-no-wires]';

if (main) {
  const layer = document.createElement('div');
  layer.className = 'loose-wires notranslate'; layer.setAttribute('aria-hidden', 'true');
  layer.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:1';
  if (getComputedStyle(main).position === 'static') main.style.position = 'relative';
  main.append(layer);
  let lying = [];                                                      // { points, el, band }

  const random = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  /** everything a wire has to stay clear of, in coordinates of <main> */
  function taken() {
    const o = main.getBoundingClientRect(), wide = o.width, out = []; let left = Infinity, right = -Infinity;
    const add = (r, pad) => { if (r.width > 1 && r.height > 1) out.push([r.left - o.left - pad, r.top - o.top - pad, r.right - o.left + pad, r.bottom - o.top + pad]); };
    for (const e of main.querySelectorAll('*')) {
      if (layer.contains(e) || e.matches('.bench-sheet') || e.closest('svg') !== (e.matches('svg') ? e : null)) continue;
      if (e.matches(KEEP_OUT)) { add(e.getBoundingClientRect(), 14); continue; }
      const s = getComputedStyle(e), r = e.getBoundingClientRect();
      if (s.position === 'sticky' && e.parentElement) { const p = e.parentElement.getBoundingClientRect(); add({ left: r.left, right: r.right, top: p.top, bottom: p.bottom, width: r.width, height: p.height }, 14); }
      else if (r.width < wide * .94 && (s.backgroundColor !== 'rgba(0, 0, 0, 0)' || s.backgroundImage !== 'none' || parseFloat(s.borderTopWidth) + parseFloat(s.borderLeftWidth) > 0)) add(r, 12);
    }
    const walk = document.createTreeWalker(main, NodeFilter.SHOW_TEXT), range = document.createRange();
    while (walk.nextNode()) { const n = walk.currentNode; if (!n.data.trim() || layer.contains(n)) continue; range.selectNodeContents(n); for (const r of range.getClientRects()) { add(r, 16); if (r.width > 1) { left = Math.min(left, r.left - o.left); right = Math.max(right, r.right - o.left); } } }
    // the column that everything on the page is in: the widest of its text and its boxes
    for (const b of out) if (b[2] - b[0] > wide * .15 && b[2] - b[0] < wide * .94) { left = Math.min(left, b[0] + 14); right = Math.max(right, b[2] - 14); }
    return { boxes: out, left: Math.max(0, left), right: Math.min(wide, right) };
  }
  const hits = (points, boxes) => points.some(([x, y]) => boxes.some(b => x > b[0] && x < b[2] && y > b[1] && y < b[3]));

  /** a soft bent wire: points along it, with its first and last stretch straight where the plugs are */
  function bend(rnd, size) {
    const long = (190 + rnd() * 190) * size, turn = rnd() * Math.PI * 2, sway = (rnd() < .5 ? -1 : 1) * (.16 + rnd() * .2) * long, back = -(.4 + rnd() * .9) * sway;
    const c = Math.cos(turn), s = Math.sin(turn), points = [];
    for (let i = 0; i <= 44; i++) {
      const t = i / 44, u = 1 - t, x = (3 * u * u * t * .3 + 3 * u * t * t * .7 + t * t * t - .5) * long, y = 3 * u * u * t * sway + 3 * u * t * t * back;
      points.push([x * c - y * s, x * s + y * c]);
    }
    return points;
  }

  function draw(points, color, size) {
    const xs = points.map(p => p[0]), ys = points.map(p => p[1]), pad = 44, x0 = Math.min(...xs) - pad, y0 = Math.min(...ys) - pad, w = Math.max(...xs) - x0 + pad, h = Math.max(...ys) - y0 + pad;
    const at = points.map(([x, y]) => [x - x0, y - y0]), d = 'M' + at.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L');
    const plug = (a, b) => `<g transform="translate(${a[0].toFixed(1)} ${a[1].toFixed(1)}) rotate(${(Math.atan2(a[1] - b[1], a[0] - b[0]) * 180 / Math.PI).toFixed(1)}) scale(${size})"><rect x="24" y="-1.6" width="15" height="3.2" rx="1.6" fill="#9ba1a4"/><rect x="24" y="-1.6" width="14" height="1.2" rx=".6" fill="#e4e7e8"/><rect x="-5" y="-4" width="8" height="8" rx="2.5" fill="#1b1d1f"/><rect x="0" y="-5.5" width="26" height="11" rx="2.5" fill="#26292c"/><rect x="2" y="-4" width="22" height="2" rx="1" fill="#fff" opacity=".2"/></g>`;
    const ends = plug(at[0], at[2]) + plug(at.at(-1), at.at(-3)), line = (extra) => `<path d="${d}" fill="none" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
    const box = document.createElement('div');
    box.style.cssText = `position:absolute;left:${x0.toFixed(1)}px;top:${y0.toFixed(1)}px;width:${w.toFixed(1)}px;height:${h.toFixed(1)}px`;
    box.innerHTML = `<svg width="100%" height="100%" viewBox="0 0 ${w.toFixed(1)} ${h.toFixed(1)}" focusable="false" style="display:block;overflow:visible"><g opacity=".2" transform="translate(${3 * size} ${6 * size})" style="filter:blur(${2.5 * size}px)">${line(`stroke="#000" stroke-width="${7 * size}"`)}</g>${line(`stroke="${color}" stroke-width="${6.5 * size}"`)}<g transform="translate(${-.8 * size} ${-1.4 * size})">${line(`stroke="#fff" stroke-opacity=".34" stroke-width="${1.6 * size}"`)}</g>${ends}</svg>`;
    return box;
  }

  let height = 0, width = 0;
  function tidy() {
    const o = main.getBoundingClientRect(), W = o.width, H = o.height, { boxes, left, right } = taken(), step = W < 760 ? 1500 : 1250, size = W < 760 ? .72 : W < 1200 ? .9 : 1, lane = 250 * size;      // lane: how far from the content a wire may lie
    if (W !== width) { lying.forEach(l => l.el.remove()); lying = []; }
    width = W; height = H;
    // keep the ones that are still out of the way, so nothing jumps
    lying = lying.filter(l => { const ok = l.bottom < H && !hits(l.reach, boxes); if (!ok) l.el.remove(); return ok; });
    for (let band = 0; band * step < H - 120; band++) {
      if (lying.some(l => l.band === band)) continue;
      const rnd = random(band * 977 + location.pathname.length * 31), top = band * step, near = boxes.filter(b => b[3] > top - 420 && b[1] < top + step + 420);
      let first = null;
      for (let tries = 0, want = 1; tries < 260 && want; tries++) {
        const shape = bend(rnd, size * (tries > 130 ? .72 : 1)), side = rnd();
        // right beside the content, on its left or its right; where there is little room a wire may run out of sight
        const cx = first ? first[0] + (rnd() - .5) * 90 : side < .5 ? left - rnd() * Math.min(left, lane) : right + rnd() * Math.min(W - right, lane), cy = first ? first[1] + (rnd() - .5) * 90 : top + rnd() * step;
        const points = shape.map(([x, y]) => [x + cx, y + cy]), tip = (a, b) => { const l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return [20, 40].map(k => [a[0] + (a[0] - b[0]) / l * k * size, a[1] + (a[1] - b[1]) / l * k * size]); };
        const reach = [...points, ...tip(points[0], points[2]), ...tip(points.at(-1), points.at(-3))], seen = reach.filter(([x]) => x > 0 && x < W).length;
        if (seen < reach.length * .55 || reach.some(([, y]) => y < 8 || y > H - 12) || reach.some(([x]) => x < left - lane || x > right + lane) || hits(reach, near)) continue;
        if (!first && lying.some(l => Math.hypot(l.x - cx, l.y - cy) < 260 * size)) continue;
        const el = draw(points, COLORS[(band * 2 + (first ? 1 : 0)) % COLORS.length], size);
        layer.append(el); lying.push({ el, band, reach, x: cx, y: cy, bottom: Math.max(...reach.map(p => p[1])) });
        first = [cx, cy]; want--; tries = Math.max(tries, 120);
      }
    }
  }

  let timer = 0;
  const soon = (ms = 250) => { clearTimeout(timer); timer = setTimeout(() => (window.requestIdleCallback ?? setTimeout)(tidy), ms); };
  new ResizeObserver(() => { const r = main.getBoundingClientRect(); if (Math.abs(r.width - width) > 1 || Math.abs(r.height - height) > 1) soon(); }).observe(main);
  new MutationObserver(() => soon()).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  for (const kind of ['click', 'input']) main.addEventListener(kind, () => soon(500));
  document.fonts?.ready.then(() => soon(50));
}
