(function (CF) {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(k => k != null)); return n; };
  const icon = id => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('class', 'ico'); s.setAttribute('aria-hidden', 'true'); const u = document.createElementNS(s.namespaceURI, 'use'); u.setAttribute('href', '#' + id); s.append(u); return s; };
  const fill = r => r.style.setProperty('--p', (r.value - r.min) / (r.max - r.min) * 100 + '%');
  const copyParts = id => structuredClone(CF.byId(id).parts);
  let toastT; const toast = (m, link) => { const t = $('#toast'); t.replaceChildren(m, ...(link ? [' ', el('a', { href: link.href, textContent: link.text })] : [])); t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), link ? 6000 : 2600); };

  /* ---- things rise into place the first time they are scrolled to ---- */
  const still = matchMedia('(prefers-reduced-motion:reduce)');
  const riseIO = new IntersectionObserver(es => {
    es.filter(e => e.isIntersecting).forEach((e, i) => {          // those that arrive together follow one another
      riseIO.unobserve(e.target); e.target.style.opacity = '';
      if (!still.matches) e.target.animate([{ opacity: 0, transform: `translateY(${e.target.dataset.rise}px)` }, { opacity: 1, transform: 'none' }], { duration: 750, delay: i * 90, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' });
    });
  }, { rootMargin: '0px 0px -7% 0px' });
  const rise = (nodes, by = 44) => { if (!still.matches) nodes.forEach(n => { n.dataset.rise = by; n.style.opacity = 0; riseIO.observe(n); }); };
  rise($$('.band .head')); if (!CSS.supports('animation-timeline:view()')) rise($$('.pals > *'));      // others push and flip in with the scroll, see .pals in style.css
  rise($$('.turn figure, .duo figure')); rise($$('.lesson'), 60);

  /* ---- what this browser remembers ---- */
  const KEY = 'circuitforge3d.landing';
  let me = { saved: [], lessons: [] };
  try { const m = JSON.parse(localStorage.getItem(KEY)); if (m) for (const k in me) if (Array.isArray(m[k])) me[k] = m[k]; } catch { }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(me)); } catch { } };

  /* ---- header ---- */
  const top = $('#top'), links = $('#links'), menu = $('.menu');
  const setMenu = o => { links.classList.toggle('open', o); menu.setAttribute('aria-expanded', o); };
  menu.onclick = () => setMenu(!links.classList.contains('open'));
  links.addEventListener('click', e => e.target.closest('a') && setMenu(false));
  addEventListener('keydown', e => { if (e.key === 'Escape' && links.classList.contains('open')) { setMenu(false); menu.focus(); } });
  const navSections = $$('[data-nav]');
  const onScroll = () => {
    top.classList.toggle('off', scrollY > $('.hero').offsetHeight - 20);
    const now = navSections.filter(s => s.getBoundingClientRect().top < innerHeight * .4).pop() || navSections[0];
    $$('.links a:not(.only)').forEach(a => a.getAttribute('href') === '#' + now.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* ---- 3D views load when they are about to be seen ---- */
  // one switch shows or hides the moving current on every board, and the choice is remembered
  const FLOW_KEY = 'circuitforge3d.landing.current', benches = new Set();
  let showCurrent = true; try { showCurrent = localStorage.getItem(FLOW_KEY) !== '0'; } catch { }
  const setCurrent = (on, keep = true) => {          // keep: remember it for the next visit
    showCurrent = on; $('#current').setAttribute('aria-checked', on); benches.forEach(b => b.setFlow(on));
    if (keep) try { localStorage.setItem(FLOW_KEY, on ? '1' : '0'); } catch { }
  };
  // with the first circuit switched off there is no current to show, so the switch is greyed out until it is back on
  $('#current').onclick = () => setCurrent(!showCurrent); $('#current').setAttribute('aria-checked', showCurrent);
  function mount(canvas, opts, ready) {
    const host = canvas.closest('.view3,.stage');
    const go = () => CF.createBench(canvas, opts).then(b => { canvas.classList.add('on'); benches.add(b); b.setFlow(showCurrent); ready?.(b); }).catch(e => { console.warn('3D view unavailable:', e); host.classList.add('failed'); canvas.style.display = 'none'; });
    const io = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting)) { io.disconnect(); go(); } }, { rootMargin: '500px' }); io.observe(host);
  }

  /* the robot that walks down the page (see "the robot" below); null where nothing moves by itself */
  let robotIsHere; const walking = new Promise(ok => { robotIsHere = ok; }), turner = { grip: () => null, turn() { }, whirl() { } };

  /* ---- hero ---- */
  {
    const parts = copyParts('wigwag'), rt = parts.find(p => p.id === 'rt'), bat = parts.find(p => p.type === 'battery'), tempo = $('#tempo');
    const narrow = matchMedia('(max-width:760px)');
    const view = () => narrow.matches ? { target: [8.5, 0, -.5], az: -.32, el: .74, w: 58, h: 34, shift: [0, .02] }
      : innerWidth < 1100 ? { target: [8, 0, 0], az: -.36, el: .72, w: 82, h: 54.3, shift: [.13, .11] } : innerWidth < 1360 || innerHeight < 780 ? { target: [8, 0, 0], az: -.42, el: .7, w: 80, h: 51.9, shift: [.18, .07] } : { target: [8, 0, 0], az: -.42, el: .7, w: 72, h: 44, shift: [.155, .04] };
    let bench;
    const show = () => { fill(tempo); $('#tempoOut').textContent = CF.fmtOhms(rt.ohms); $('#rate').textContent = bat.off ? '–' : (1 / CF.blinkRate(rt.ohms)).toFixed(1); };
    tempo.oninput = () => { rt.ohms = +tempo.value; bench?.refresh(); show(); };
    const power = on => { bat.off = !on; $('#power').setAttribute('aria-checked', on); $('#current').disabled = !on; $('#current').setAttribute('aria-checked', on && showCurrent); bench?.refresh(); show(); };
    $('#power').onclick = () => { const on = $('#power').getAttribute('aria-checked') !== 'true'; bench?.endIntro(); power(on); };
    show();
    const draw = $('#draw'); let avg = 0;
    mount($('#heroCanvas'), { parts, view: view(), interactive: true, traces: true, bleed: { top: innerWidth <= 760 ? .45 : 0, bottom: innerWidth <= 760 ? .7 : .3, under: true }, onTick: s => { avg = bat.off ? 0 : avg + (s.supply() - avg) * .25; draw.textContent = CF.fmtAmps(avg < 1e-5 ? 0 : avg); } }, b => { bench = b; bat.off = true; b.refresh(); show(); /* the switch says on; the power waits for the parts to land */ b.setView(view()); /* the window may have changed size while this was loading */ b.dropIn(() => power(true)); let w = innerWidth; addEventListener('resize', () => { if (innerWidth !== w) { w = innerWidth; b.setView(view()); } });
      const canvas = $('#heroCanvas'), main = $('#main');
      turner.grip = atRest => { const p = b.corner(atRest), c = canvas.getBoundingClientRect(), m = main.getBoundingClientRect(); return { x: p.x + c.left - m.left, y: p.y + c.top - m.top, az: p.az }; };
      turner.turn = angle => { b.endIntro(); b.spin(angle); }; turner.whirl = () => b.whirl();
    });
  }

  /* ---- when nobody does anything for a while, the robot plays with the switches and the slider under the first circuit ---- */
  walking.then(w => {
    if (!w) return;
    const WAIT = 15000, power = $('#power'), current = $('#current'), tempo = $('#tempo'), main = $('#main'), nap = ms => new Promise(ok => setTimeout(ok, ms));
    let since = performance.now(), pause = 0, turn = 0, playing = false, last = '';
    const isOn = b => b.getAttribute('aria-checked') === 'true', seen = n => { const r = n.getBoundingClientRect(), y = r.top + r.height / 2; return r.width && y > 110 && y < innerHeight - 8; };
    const place = n => { const r = n.getBoundingClientRect(), m = main.getBoundingClientRect(); return { x: r.left + r.width / 2 - m.left, y: r.top + r.height / 2 - m.top }; };
    const knob = () => { const r = tempo.getBoundingClientRect(), m = main.getBoundingClientRect(), k = (tempo.value - tempo.min) / (tempo.max - tempo.min); return { x: r.left + 7 + k * (r.width - 14) - m.left, y: r.top + r.height / 2 - m.top }; };
    const flip = (b, on) => { if (isOn(b) !== on) b === current ? setCurrent(on, false) : b.click(); };
    let owed = null;                                  // the switch it has turned off, and must turn on again
    // whatever the reader does stops it, and what it had switched off comes back on
    const stop = e => {
      since = performance.now(); pause = 0; if (!playing) return;
      playing = false; turn++; w.free(); if (owed && !(e.target instanceof Node && owed.contains(e.target))) flip(owed, true); owed = null;
    };
    for (const type of ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll']) addEventListener(type, stop, { passive: true, capture: true });
    async function press(b, on, mine) {
      const i = b.querySelector('i'), side = () => place(i).x < 110 ? -1.2 : 1.2;
      if (!await w.visit(() => place(i), { push: side }) || mine !== turn) return false;
      flip(b, on); owed = on ? null : b; await nap(350); return mine === turn;
    }
    async function slide(mine) {
      const lo = +tempo.min, hi = +tempo.max, from = +tempo.value, far = (hi - lo) * .25; let to; do to = lo + Math.random() * (hi - lo); while (Math.abs(to - from) < far);
      if (!await w.visit(knob, { push: () => to > from ? 1.2 : -1.2 }) || mine !== turn) return;
      const t0 = performance.now(), secs = 900 + 1500 * Math.abs(to - from) / (hi - lo);
      await new Promise(ok => requestAnimationFrame(function step() {
        if (mine !== turn) return ok();
        const k = Math.min(1, (performance.now() - t0) / secs); tempo.value = from + (to - from) * k * k * (3 - 2 * k); tempo.oninput(); k < 1 ? requestAnimationFrame(step) : ok();
      }));
      await nap(250);
    }
    async function play() {
      const can = [isOn(power) && seen(tempo) && 'slide', isOn(power) && isOn(current) && seen(current) && 'current', seen(power) && 'power'].filter(Boolean), some = can.length > 1 ? can.filter(c => c !== last) : can;
      if (!some.length) return;
      const mine = ++turn, what = last = some[Math.floor(Math.random() * some.length)]; playing = true;
      if (what === 'slide') await slide(mine);
      else {
        const b = what === 'power' ? power : current;
        if (!isOn(b)) await press(b, true, mine);
        else if (await press(b, false, mine)) { await nap(1800); if (mine === turn) { await press(b, true, mine); if (mine === turn) { flip(b, true); owed = null; } } }
      }
      if (mine === turn) { w.free(); playing = false; since = performance.now(); pause = 4000 + Math.random() * 6000; }
    }
    setInterval(() => {
      if (playing || document.hidden || performance.now() - since < (pause || WAIT) || !(seen(power) || seen(tempo))) return;
      if (w.ready()) play(); else w.comeDown();
    }, 500);
  });

  /* ---- schematic to 3D: the phone takes the picture, the parts it found pop up one by one, then the board is built ---- */
  {
    // resolves once the element is in view, or has been scrolled past
    const reached = (n, threshold, foot = 0) => new Promise(ok => { const io = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting)) { io.disconnect(); ok(); } }, { threshold, rootMargin: `99999px 0px -${foot}% 0px` }); io.observe(n); });
    const shot = $('.phone .shot'), rows = [...$$('.bill li'), $('.bill p')], board = $('#diagramCanvas');
    // six blades close over the picture and open again; each is a wedge whose tip slides to the middle, so they always meet edge to edge
    async function shutter(pressed) {              // pressed: the robot has its hand on the button already
      const OPEN = 190, blade = i => `<g transform="rotate(${i * 60})"><path d="M0 0 250 433H-250Z" fill="${i % 2 ? '#1c2022' : '#272c2f'}" stroke="#596064" stroke-width="1.2"/></g>`;
      shot.insertAdjacentHTML('beforeend', `<svg class="iris" viewBox="-118 -102 236 204" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g>${[0, 1, 2, 3, 4, 5].map(blade).join('')}</g></svg>`);
      const iris = shot.lastElementChild, away = `translate(${OPEN}px,0px)`, t = { duration: 820, delay: pressed ? 90 : 480, fill: 'both' };
      $('.phone .shutter').animate([{ scale: 1 }, { scale: .8, offset: .35 }, { scale: 1 }], { duration: 380, delay: pressed ? 0 : 350, easing: 'ease-out' });
      iris.querySelectorAll('path').forEach(p => p.animate([{ transform: away, easing: 'cubic-bezier(.5,0,.8,.6)' }, { transform: 'none', offset: .36 }, { transform: 'none', offset: .48, easing: 'cubic-bezier(.2,.5,.3,1)' }, { transform: away }], t));
      shot.firstElementChild.animate([{ scale: 1 }, { scale: 1, offset: .42 }, { scale: 1.07, offset: .43, easing: 'cubic-bezier(.16,1,.3,1)' }, { scale: 1 }], { ...t, duration: 1150 });
      await iris.firstElementChild.animate([{ transform: 'none', easing: 'ease-in' }, { transform: 'rotate(55deg)', offset: .42, easing: 'ease-out' }, { transform: 'none' }], t).finished.catch(() => { });
      iris.remove();
    }
    /* the robot takes the picture, and then goes along with it: to the list of parts, and to the board */
    const nap = ms => new Promise(ok => setTimeout(ok, ms)), page = n => { const r = n.getBoundingClientRect(), m = $('#main').getBoundingClientRect(); return { x: r.left + r.width / 2 - m.left, y: r.top + r.height / 2 - m.top, right: r.right - m.left, bottom: r.bottom - m.top }; };
    const robot = () => Promise.race([walking, nap(1500)]);
    async function photo() {
      const w = await robot(), button = $('.phone .shutter');
      if (w) await w.visit(h => { const b = page(button); return { x: b.x - h * .28, y: b.y + h * .55 }; }, { tap: true });
      await shutter(!!w);
    }
    const goTo = async (n, cheer) => (await robot())?.visit(h => { const b = page(n); return { x: b.right - h * .42, y: b.bottom - h * .08 }; }, { cheer });
    // the picture itself flies over to the list, when both can be seen
    async function hand() {
      const a = shot.getBoundingClientRect(), bill = $('.bill'), b = bill.getBoundingClientRect(); if (still.matches || a.bottom < 80 || b.top > innerHeight * .9) return;
      const m = $('#main').getBoundingClientRect(), fly = el('div', { className: 'flying', ariaHidden: 'true' }, shot.firstElementChild.cloneNode()), dx = b.left + b.width / 2 - a.left - a.width / 2, dy = b.top + b.height / 2 - a.top - a.height / 2;
      fly.style.cssText = `left:${a.left - m.left}px;top:${a.top - m.top}px;width:${a.width}px;height:${a.height}px`; $('#main').append(fly);
      await fly.animate([{ transform: 'none', opacity: 1, easing: 'cubic-bezier(.4,0,.2,1)' }, { transform: `translate(${dx * .55}px,${dy * .55 - 50}px) scale(.72) rotate(6deg)`, opacity: 1, offset: .55, easing: 'cubic-bezier(.4,0,.6,1)' }, { transform: `translate(${dx}px,${dy}px) scale(.35)`, opacity: 0 }], { duration: 780, fill: 'both' }).finished.catch(() => { });
      fly.remove();
    }
    const popUp = () => Promise.all(rows.map(async (n, i) => {
      await new Promise(ok => setTimeout(ok, i * 130)); n.classList.remove('wait');
      await n.animate([{ opacity: .3, transform: 'translateY(14px) scale(.7)' }, { opacity: 1, offset: .4 }, { opacity: 1, transform: 'none' }], { duration: 440, easing: 'cubic-bezier(.34,1.5,.64,1)' }).finished.catch(() => { });
    }));
    // grey stand-ins hold each row's place, and the board's, until the real thing is ready
    const holes = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map(y => [2, 5].includes(y) || y === 8 || y === 11 ? '' : `<path d="M16 ${14 + y * 11}H284"/>`).join('');
    board.insertAdjacentHTML('beforebegin', `<svg class="ghost" viewBox="0 0 300 171" aria-hidden="true"><rect width="300" height="171" rx="8"/>${holes}</svg>`);
    const ghost = board.previousElementSibling;
    let listed = Promise.resolve();
    if (!still.matches) {
      rows.forEach(n => n.classList.add('wait')); board.style.opacity = 0;
      listed = reached(shot, .9, 22).then(photo).then(() => reached($('.bill'), .35)).then(() => { goTo($('.found')); return hand(); }).then(popUp);
    }
    const parts = copyParts('parallel'), bat = parts.find(p => p.type === 'battery'); parts.forEach(p => { if (p.type === 'led') p.color = 'red'; });
    mount(board, { parts: [], view: { target: [9, 0, -1], w: 62, h: 38, az: -.62, el: .98, fit: .07 }, interactive: true, bleed: {} }, b => {
      if (still.matches) ghost.remove();
      Promise.all([listed, reached(board, .6)]).then(() => {
        board.style.opacity = ''; ghost.animate([{ opacity: 0 }], { duration: 130, fill: 'forwards' }).finished.then(() => ghost.remove(), () => { });
        if (!still.matches) board.animate([{ opacity: 0, transform: 'translateY(60px)' }, { opacity: 1, transform: 'none' }], { duration: 700, easing: 'cubic-bezier(.16,1,.3,1)' });
        bat.off = true; b.setParts(parts); b.setView({}); b.dropIn(() => { bat.off = false; b.refresh(); });
        if (!still.matches) goTo($('.made'), true).then(() => nap(3200)).then(async () => (await robot())?.free());
      });
    });
  }

  /* ---- the robot walks down the page with the reader, and builds a circuit at the end of its way ---- */
  {
    const canvas = $('#robotCanvas'), again = $('#robotAgain'), main = $('#main'), view = canvas.parentElement;
    let stage = null, tall = 0, walker = null, here = still.matches;          // here: it has arrived
    const spot = () => { if (!stage) return null; const p = stage.spot(tall), c = canvas.getBoundingClientRect(), m = main.getBoundingClientRect(); return { x: p.x + c.left - m.left, y: p.y + c.top - m.top, h: p.h }; };
    // what it has built stays, also when the reader scrolls away; and halfway it goes on where it stopped
    const begin = afresh => { if (!stage || !here) return; stage.visible(true); if (still.matches) stage.finish(); else if (stage.begun && !afresh) { again.disabled = !stage.done; stage.resume(); } else { again.disabled = true; stage.start(); } };
    again.onclick = () => begin(true);
    mount(canvas, { parts: copyParts('switched'), view: { target: [9, 0, -1], w: 70, h: 40, az: -.34, el: .56 }, interactive: false, bleed: { top: .06, bottom: .1 } }, async b => {
      try {
        const [{ createRobot }, { TALL }, { INFO }, { t }] = await Promise.all([import('../../js/robot.js'), import('../../js/robot-figure.js'), import('../../js/parts-catalog.js'), import('../../js/i18n.js')]);
        tall = TALL; stage = b.robotShow(createRobot, { nameOf: type => t(INFO[type]?.name ?? type), pace: 1.7, longest: 18, onBuilt: () => { again.disabled = !here; } });
        stage.visible(here); walker?.plan(); begin();
      } catch (e) { console.warn('[landing] robot:', e); again.hidden = true; }
    });
    if (still.matches) robotIsHere(null); else import('./walker.js').then(({ createWalker }) => {
      walker = createWalker({ main, turner, title: $('#title'), sections: ['#home', '#diagram', '#together', '#robot'].map(s => $(s)), stage: view, spot, busy: () => !!stage?.busy,
        onArrive() { here = true; begin(); }, onLeave() { here = false; again.disabled = true; stage?.pause(); stage?.visible(false); } });
      robotIsHere(walker);
    }).catch(e => { robotIsHere(null); console.warn('[landing] walking robot:', e); here = true; begin(); });
  }

  /* ---- gallery: three circuits to look at; searching, sorting and likes are on gallery.html ---- */
  {
    const small = matchMedia('(max-width:760px)');                // a phone gets just two
    let all = [], still = {};
    const href = c => `app.html?${c.builtin ? 'example' : 'c'}=${encodeURIComponent(c.id)}`;
    // what a circuit is built around, for the small line above its name
    const BOARDS = { arduino: 'Arduino Uno', m2560: 'Arduino Mega', nano: 'Arduino Nano', leonardo: 'Arduino Leonardo', esp32: 'ESP32', esp8266: 'ESP8266', pico: 'Raspberry Pi Pico' };
    const kind = c => BOARDS[c.state?.parts?.find(p => BOARDS[p.type])?.type] ?? c.category ?? '';
    const ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h16M14 6l6 6-6 6"/></svg>';
    function card(c) {
      const src = still[c.id] || (c.thumb ? (/^\s*</.test(c.thumb) ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(c.thumb) : c.thumb) : '');
      const go = el('span', { className: 'go' }, el('span', { textContent: 'Build this' })); go.insertAdjacentHTML('beforeend', ARROW);
      return el('article', { className: 'card' }, el('div', { className: 'pic' }, src ? el('img', { src, alt: '', loading: 'lazy' }) : null),
        el('p', { className: 'kind', textContent: kind(c) }), el('h3', {}, el('a', { textContent: c.title, href: href(c) })), el('p', { className: 'about', textContent: c.brief ?? c.description ?? '' }), go);
    }
    const draw = () => ($('#grid').replaceChildren(...[...all].sort((a, b) => !!still[b.id] - !!still[a.id] || b.publishedAt - a.publishedAt).slice(0, small.matches ? 2 : 3).map(card)), rise($$('#grid .card')));      // 3D pictures first
    small.addEventListener('change', () => all.length && draw());
    async function start() {
      try {
        const [ex, map, { thumbSvg }] = await Promise.all([import('../../js/gallery_examples.js'), import('../../js/gallery-3d-map.js'), import('../../js/schematic/layout.js')]);
        still = map.PREBUILT_3D;
        const own = ex.GALLERY_EXAMPLES.map(e => ({ ...e, builtin: true, thumb: thumbSvg(e.state) }));
        let published = [];
        try { published = await (await import('../../js/platform/gallery.js')).listPublished(); } catch (e) { console.warn('[landing] gallery offline:', e); }      // the built-in examples still show
        all = [...published, ...own]; draw();
      } catch (e) { console.warn('[landing] gallery:', e); $('#explore').hidden = true; }
    }
    const io = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting)) { io.disconnect(); start(); } }, { rootMargin: '900px' }); io.observe($('#explore'));
  }

  /* ---- a picture of a diagram: chosen here, read in the editor ---- */
  {
    const send = async file => {
      if (!file) return;
      try {
        await new Promise((ok, no) => {
          const q = indexedDB.open('circuitforge-handoff', 1);
          q.onupgradeneeded = () => q.result.createObjectStore('files'); q.onerror = () => no(q.error);
          q.onsuccess = () => { const t = q.result.transaction('files', 'readwrite'); t.objectStore('files').put(file, 'diagram'); t.oncomplete = () => { q.result.close(); ok(); }; t.onerror = () => no(t.error); };
        });
        location.href = 'app.html?diagram=file';
      } catch (e) { console.warn('[landing] could not hand the picture over:', e); location.href = 'app.html?diagram=open'; }      // the editor asks for it again
    };
    for (const id of ['#takeFileIn', '#takePhotoIn']) $(id).onchange = e => { send(e.target.files[0]); e.target.value = ''; };
    $('#takeFile').onclick = () => $('#takeFileIn').click();
    // a phone hands over to its own camera; a computer's camera is shown in the editor
    $('#takePhoto').onclick = () => { if (matchMedia('(pointer:coarse)').matches) $('#takePhotoIn').click(); else location.href = 'app.html?diagram=camera'; };
  }

  /* ---- lessons ---- */
  // the whole circuit in the middle, with the same space on every side
  const lessonView = l => ({ ...l.view, fit: .09 });
  let les = CF.lessons[0], step = 0, parts = [], pulled = new Set(), lb = null, lastTick = null;
  const label = (c, v) => c.unit === 'Ω' ? CF.fmtOhms(v) : c.unit === '%' ? Math.round(v * 100) + '%' : v + ' ' + c.unit;
  function apply() { if (!lb) return; lb.setParts(parts.filter(p => !pulled.has(p.id))); }
  function loadLesson(l, s = 0, focus) {
    les = l; step = s; pulled.clear(); parts = l.circuit ? copyParts(l.circuit) : []; apply(); lb?.setView(lessonView(l), true); drawStep(focus);
  }
  function drawStep(focus) {
    const st = les.steps[step], last = step === les.steps.length - 1;
    $('#lWhere').textContent = `${les.title} · ${les.level}`; $('#lTitle').textContent = st.t; $('#lText').textContent = st.p; $('#lProg').textContent = `Step ${step + 1} of ${les.steps.length}`;
    $('#lBack').disabled = !step; const nxt = CF.lessons[CF.lessons.indexOf(les) + 1]; $('#lNext').textContent = !last ? 'Next' : nxt ? 'Next lesson' : 'Finish';
    $('#lCtl').replaceChildren(...(st.ctl || []).map((c, i) => {
      const p = parts.find(x => x.id === c.part);
      if (c.kind === 'range') {
        const out = el('span', { className: 'num', textContent: label(c, p[c.key]) }), r = el('input', { type: 'range', id: 'lr' + i, min: c.min, max: c.max, step: c.step, value: p[c.key] });
        r.oninput = () => { p[c.key] = +r.value; out.textContent = label(c, p[c.key]); fill(r); lb?.refresh(); }; fill(r);
        return el('div', {}, el('label', { className: 'lab', htmlFor: 'lr' + i }, el('span', { textContent: c.label }), out), r);
      }
      if (c.kind === 'pick') {
        const row = el('div', { className: 'row' }), paint = () => [...row.children].forEach(b => b.setAttribute('aria-pressed', +b.value === p.ohms));
        if (!c.opts.includes(p.ohms)) { p.ohms = c.opts[0]; lb?.refresh(); }
        c.opts.forEach(o => row.append(el('button', { className: 'pick', value: o, textContent: CF.fmtOhms(o), onclick() { p.ohms = o; paint(); lb?.refresh(); showReads(); } }))); paint(); return row;
      }
      const isFlip = c.kind === 'flip', b = el('button', { className: 'tog' }, el('i', {}), c.label); b.setAttribute('role', 'switch');
      const flipped = () => isFlip ? p.a !== CF.byId(les.circuit).parts.find(x => x.id === p.id).a : !pulled.has(p.id);
      b.setAttribute('aria-checked', flipped());
      b.onclick = () => { if (isFlip) [p.a, p.b] = [p.b, p.a]; else pulled.has(p.id) ? pulled.delete(p.id) : pulled.add(p.id); apply(); b.setAttribute('aria-checked', flipped()); };
      return b;
    }));
    lb?.mark(st.hi || []); showReads();
    if (focus) $('#lTitle').focus({ preventScroll: true });
  }
  const NAMES = { supply: 'from the battery', r1: 'through the resistor', led1: 'first LED', led2: 'second LED', led3: 'back LED', led4: 'front LED' };
  function showReads(sim = lb?.sim) {
    const st = les.steps[step], box = $('#lReads'), out = [];
    (st.read || []).forEach(k => {
      let v, n = NAMES[k];
      if (k === 'bands') {
        const o = parts.find(p => p.id === 'r1').ohms, b = CF.bands(o);
        out.push(el('div', { className: 'bandsrow' }, ...[...b, 'gold'].map((d, i) => { const s = el('i'); s.style.background = d === 'gold' ? '#c9a13b' : CF.BANDHEX[d]; return el('span', {}, s, d === 'gold' ? 'gold, ±5%' : CF.BAND[d] + (i < 2 ? `, ${d}` : `, ×${(10 ** d).toLocaleString('en')}`)); }))); return;
      }
      if (!sim) return;
      if (k === 'warn') { const w = sim.warnings()[0]; if (w) out.push(el('p', { className: 'warn', textContent: w })); return; }
      if (k === 'supply') v = CF.fmtAmps(sim.supply());
      else if (k === 'rate') { v = CF.blinkRate(parts.find(p => p.id === 'rt').ohms).toFixed(2); n = 'cycles a second'; }
      else if (k.startsWith('v:')) { v = (sim.voltageAt(k.slice(2)) ?? 0).toFixed(1) + ' V'; n = les.id === 'timer' ? 'on the capacitor' : 'at the tap'; }
      else { if (les.id === 'divider') n = 'through the LED'; v = pulled.has(k) ? 'Removed' : CF.fmtAmps(sim.state[k]?.i || 0); }
      out.push(el('div', { className: 'read' }, el('b', { className: 'num', textContent: v }), el('span', { textContent: n })));
    });
    box.replaceChildren(...out);
  }
  $('#lBack').onclick = () => { if (step) { step--; drawStep(true); } };
  $('#lNext').onclick = () => {
    if (step < les.steps.length - 1) { step++; drawStep(true); return; }
    if (!me.lessons.includes(les.id)) { me.lessons.push(les.id); save(); }
    const n = CF.lessons[CF.lessons.indexOf(les) + 1];
    if (n) loadLesson(n, 0, true); else toast('That was the last one. The full course picks up from here.', { text: 'Open the course', href: 'course.html' });
  };
  loadLesson(CF.lessons.find(l => !me.lessons.includes(l.id)) || CF.lessons[0]);
  let hov = null;
  mount($('#lessonCanvas'), { parts, view: lessonView(les), interactive: true, bleed: { top: .2, bottom: .2 }, onTick: s => showReads(s),
    onHover: h => { const st = les.steps[step]; if (!st.probe || h === hov) return; hov = h; lb?.mark(h ? [CF.net(h)] : st.hi, h ? [h] : []); } },
    b => { lb = b; apply(); b.setView(lessonView(les)); b.mark(les.steps[step].hi || []); });

})(window.CF);
