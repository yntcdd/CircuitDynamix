// Draws the labelled pinout of a part as an SVG, from the same pin positions the editor uses.
import { PINS } from './schematic/geom-data.js';
import { SYMBOLS, LIGHT, outward } from './schematic/symbols.js';
import { PINOUT, NUMBERED } from './pinouts.js';

const INK = '#17191b', DIM = '#4d5357', YELLOW = '#ffc928', RED = '#d92d20', BODY = '#f4f5f5';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const wide = (s, size) => [...String(s)].reduce((w, c) => w + (c.codePointAt(0) > 0x2e80 ? 1 : /[ilj.,|1 ]/.test(c) ? .36 : /[A-ZMW]/.test(c) ? .72 : .6), 0) * size + 2;
const word = (x, y, s, { size = 13, anchor = 'middle', fill = INK, weight = 600 } = {}) =>
  `<text x="${+x.toFixed(1)}" y="${+y.toFixed(1)}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" dominant-baseline="central" fill="${fill}">${esc(s)}</text>`;
const line = (x1, y1, x2, y2, extra = '') => `<path d="M${x1} ${y1}L${x2} ${y2}" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round" ${extra}/>`;
const path = (d, extra = '') => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const box = (x, y, w, h, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${BODY}" stroke="${INK}" stroke-width="1.8" ${extra}/>`;

/** + is red, ground is black and every other pin is yellow */
const color = (id, name) => (/^(vcc|5v|3v3|vin|pos|center)$/.test(id) || /^(VCC\d?|AVCC|V\+)$/.test(name) ? RED : /^(gnd|neg|sleeve)$/.test(id) || /^(GND|V−)$/.test(name) ? INK : YELLOW);
const pad = (x, y, id, name) => `<rect x="${x - 5}" y="${y - 5}" width="10" height="10" fill="${color(id, name)}" stroke="${INK}" stroke-width="1.4"/>`;

const svg = (x, y, w, h, inside) => ({ w, h, html: `<svg viewBox="${[x, y, w, h].map(n => +n.toFixed(1)).join(' ')}" width="${Math.round(w)}" height="${Math.round(h)}" aria-hidden="true">${inside}</svg>` });

// ---------------------------------------------------------------- the seven bars
const BARS = { a: [[14, 0], [56, 0]], b: [[60, 4], [54, 46]], c: [[53, 54], [47, 96]], d: [[2, 100], [44, 100]], e: [[5, 54], [-1, 96]], f: [[12, 4], [6, 46]], g: [[10, 50], [50, 50]] };
function digit(x, y, k, letters) {
  let s = '';
  for (const [name, [[x1, y1], [x2, y2]]] of Object.entries(BARS)) {
    const d = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / d, uy = (y2 - y1) / d, r = 6.4, at = (t, n) => `${(x + (x1 + ux * t - uy * n) * k).toFixed(1)} ${(y + (y1 + uy * t + ux * n) * k).toFixed(1)}`;
    s += `<path d="M${at(1, 0)}L${at(r, r)}L${at(d - r, r)}L${at(d - 1, 0)}L${at(d - r, -r)}L${at(r, -r)}Z" fill="#fff" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>`;
    if (letters) s += word(x + (x1 + x2) / 2 * k, y + (y1 + y2) / 2 * k, name.toUpperCase(), { size: 11 });
  }
  return s + `<circle cx="${x + 64 * k}" cy="${y + 100 * k}" r="${5.4 * k}" fill="#fff" stroke="${INK}" stroke-width="1.6"/>` + (letters ? word(x + 64 * k, y + 100 * k - 17, 'DP', { size: 11 }) : '');
}

/** the seven segment display: its LEDs on the left, the bars with their letters on the right */
function sevenseg() {
  const names = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'DP'], top = 22, step = 25;
  let s = '';
  names.forEach((n, i) => {                                           // the LEDs inside, all joined on one side
    const y = top + i * step;
    s += line(26, y, 48, y) + `<path d="M48 ${y - 6}V${y + 6}L58 ${y}Z" fill="${YELLOW}" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>` + line(59, y - 6, 59, y + 6) + line(59, y, 86, y)
      + path(`M54 ${y - 8}l5 -5m-3.5 .3l3.5 -.3l-.3 3.5`, 'stroke-width="1.1"') + word(12, y, n, { size: 12 });
  });
  const foot = top + 8 * step + 2;
  s += line(86, top, 86, foot) + word(86, foot + 13, 'COM', { size: 12 });
  const x = 200, right = x + 176, bottom = foot - 8;
  s += box(x, 6, 176, bottom - 6);
  names.forEach((n, i) => { const y = top + i * step; s += line(x - 24, y, x, y) + pad(x - 28, y, n.toLowerCase(), n) + word(x + 10, y, n, { size: 12, anchor: 'start' }); });
  s += digit(x + 52, 36, 1.36, true);
  s += line(x + 88, bottom, x + 88, foot + 2) + `<rect x="${x + 83}" y="${foot - 2}" width="10" height="10" fill="${INK}"/>` + word(x + 102, foot + 5, 'COM', { size: 12, anchor: 'start' });
  return svg(0, 0, right + 4, foot + 24, s);
}

// ---------------------------------------------------------------- two rows of pins: chips and boards
/** the part turned so that pin 1 is at the top left */
function sides(type) {
  const all = Object.entries(PINS[type]);
  if (new Set(all.map(([, p]) => p[0])).size === 2 && type !== 'pushbutton' && type !== 'optocoupler') return [-1, 1].map(s => all.filter(([, p]) => Math.sign(p[0]) === s).sort((a, b) => a[1][1] - b[1][1]).map(e => e[0]));
  return [1, -1].map(s => all.filter(([, p]) => Math.sign(p[1]) === s).sort((a, b) => a[1][0] - b[1][0]).map(e => e[0]));
}
function dual(type, title, names) {
  const [L, R] = sides(type), chip = NUMBERED.has(type), gates = type === 'ic14', dip = type.startsWith('dipswitch');
  const step = gates ? 28 : type === 'pushbutton' ? 52 : 23, n = Math.max(L.length, R.length), w = gates || type === 'atmega328p' ? 150 : dip ? 104 : 128, h = n * step + 14;
  const lab = side => Math.max(...side.map(id => wide(names[id], 13)));
  const x0 = lab(L) + 26, y = i => 14 + step / 2 + i * step - 7;
  let s = box(x0, 0, w, h);
  if (chip && !dip) s += `<path d="M${x0 + w / 2 - 9} 0a9 9 0 0 0 18 0" fill="#fff" stroke="${INK}" stroke-width="1.8"/>`;
  const at = {};
  L.forEach((id, i) => { at[id] = y(i); s += line(x0 - 12, y(i), x0, y(i)) + pad(x0 - 12, y(i), id, names[id]) + word(x0 - 22, y(i), names[id], { anchor: 'end' }) + (chip ? word(x0 + 7, y(i), id, { size: 11, anchor: 'start', fill: DIM }) : ''); });
  R.forEach((id, i) => { at[id] = y(i); s += line(x0 + w, y(i), x0 + w + 12, y(i)) + pad(x0 + w + 12, y(i), id, names[id]) + word(x0 + w + 22, y(i), names[id], { anchor: 'start' }) + (chip ? word(x0 + w - 7, y(i), id, { size: 11, anchor: 'end', fill: DIM }) : ''); });
  if (gates) {
    const gate = (a, b, out, edge, dir) => {                           // two inputs from above, the output below
      const g1 = edge + dir * 48, g2 = edge + dir * 34, m = (g1 + g2) / 2, t = at[b] + 7;
      s += path(`M${edge + dir * 24} ${at[a]}H${g1}V${t}M${edge + dir * 24} ${at[b]}H${g2}V${t}M${m - 12} ${t}H${m + 12}V${t + 5}A12 9 0 0 1 ${m - 12} ${t + 5}Z`)
        + `<circle cx="${m}" cy="${t + 16.5}" r="2.5" fill="${BODY}" stroke="${INK}" stroke-width="1.4"/>` + path(`M${m} ${t + 19}V${at[out]}H${edge + dir * 24}`);
    };
    gate(1, 2, 3, x0, 1); gate(4, 5, 6, x0, 1); gate(13, 12, 11, x0 + w, -1); gate(10, 9, 8, x0 + w, -1);
  } else if (dip) {
    L.forEach((id, i) => { const c = x0 + w / 2; s += line(x0 + 22, y(i), c - 13, y(i)) + line(c - 13, y(i), c + 11, y(i) - 8) + line(c + 13, y(i), x0 + w - 22, y(i)) + [-13, 13].map(d => `<circle cx="${c + d}" cy="${y(i)}" r="2.6" fill="${INK}"/>`).join(''); });
  } else if (type === 'pushbutton') {
    const c = x0 + w / 2;
    s += line(x0, y(0), x0 + w, y(0)) + line(x0, y(1), x0 + w, y(1)) + line(c, y(0), c, y(0) + 14) + line(c, y(1), c, y(1) - 14) + line(c, y(1) - 14, c + 13, y(0) + 16) + [y(0) + 14, y(1) - 14].map(v => `<circle cx="${c}" cy="${v}" r="2.8" fill="${INK}"/>`).join('');
  } else {
    s += title.split(' ').map((t, i, a) => word(x0 + w / 2, h / 2 + (i - (a.length - 1) / 2) * 18, t, { size: 14, weight: 700 })).join('');
  }
  return svg(-2, -2, x0 + w + 26 + lab(R), h + 4, s);
}

// ---------------------------------------------------------------- one row of pins along the bottom
const LONG = { led: 'anode', irled: 'anode', photodiode: 'anode', capacitor: 'pos', buzzer: 'pos', abuzzer: 'pos', rgbled: 'k' };
function row(type, title, names) {
  const ids = PINOUT[type].map(p => p[0]);
  const step = Math.max(24, Math.max(...ids.map(id => wide(names[id], 13))) + 11), legs = LONG[type];
  const w = Math.max(ids.length * step + 8, wide(title, 14) + 28, 96), h = type === 'matrix8x8' ? 128 : type === 'keypad44' ? 112 : 74;
  const left = (w - ids.length * step) / 2 + step / 2;
  let s = box(0, 0, w, h);
  if (type === 'matrix8x8') for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) s += `<circle cx="${w / 2 + (c - 3.5) * 14}" cy="${64 + (r - 3.5) * 14}" r="4.6" fill="#fff" stroke="${INK}" stroke-width="1.2"/>`;
  else if (type === 'keypad44') [...'123A456B789C*0#D'].forEach((k, i) => { const x = w / 2 + (i % 4 - 1.5) * 27, y = 56 + ((i >> 2) - 1.5) * 25; s += `<rect x="${x - 11}" y="${y - 10}" width="22" height="20" rx="3" fill="#fff" stroke="${INK}" stroke-width="1.3"/>` + word(x, y, k, { size: 12 }); });
  else if (type === 'seg4') for (let i = 0; i < 4; i++) s += digit(w / 2 + (i - 2) * 46 + 7, 15, .44, false);
  else s += word(w / 2, h / 2, title, { size: 14, weight: 700 });
  const foot = h + (legs ? 34 : 18);
  ids.forEach((id, i) => {
    const x = left + i * step, y = legs && id !== legs ? h + 20 : foot;
    s += line(x, h, x, y) + pad(x, y, id, names[id]) + word(x, foot + 18, names[id]);
  });
  return svg(-2, -2, w + 4, foot + 32, s);
}

// ---------------------------------------------------------------- the schematic symbol, with the name of each leg
const COIL = { ...SYMBOLS.inductor, pins: { pos: SYMBOLS.inductor.pins.p1, neg: SYMBOLS.inductor.pins.p2 } };      // a solenoid is a coil
const LETTER = { fan: 'M', pump: 'M', voltmeter: 'V', ammeter: 'A' };
function symbol(type, names) {
  const sym = type === 'solenoid' ? COIL : SYMBOLS[type], k = 21, [x1, y1, x2, y2] = sym.box;
  let s = `<g transform="scale(${k})">${sym.body({ th: { ...LIGHT, ink: INK, fill: '#fff' }, part: { type, props: {} } })}</g>`;
  if (LETTER[type]) s += word(0, 0, LETTER[type], { size: 24 });
  let [l, t, r, b] = [x1 * k - 4, y1 * k - 4, x2 * k + 4, y2 * k + 4];
  for (const [id, p] of Object.entries(sym.pins)) {
    const d = outward(p), x = p.x * k, y = p.y * k, w = wide(names[id], 13);
    s += pad(x, y, id, names[id]);
    if (d.x) { s += word(x + d.x * 11, y, names[id], { anchor: d.x < 0 ? 'end' : 'start' }); d.x < 0 ? l = Math.min(l, x - 13 - w) : r = Math.max(r, x + 13 + w); }
    else { s += word(x + 11, y, names[id], { anchor: 'start' }); r = Math.max(r, x + 13 + w); }
    t = Math.min(t, y - 9); b = Math.max(b, y + 9);
  }
  return svg(l, t, r - l, b - t, s);
}

// ---------------------------------------------------------------- holes and wires
function holes(type) {
  const rails = type !== 'miniboard', cols = 9, p = 17, x0 = 44, w = cols * p;
  const hole = (x, y, fill = '#fff') => `<rect x="${x - 3.5}" y="${y - 3.5}" width="7" height="7" fill="${fill}" stroke="${INK}" stroke-width="1.2"/>`;
  let s = '', y = 16;
  const rail = (sign, c) => {
    s += `<rect x="${x0 - 9}" y="${y - 7}" width="${w + 1}" height="14" rx="7" fill="${c}" opacity=".3"/>` + word(16, y, sign, { size: 16, fill: c });
    for (let i = 0; i < cols; i++) s += hole(x0 + i * p, y);
    y += 20;
  };
  const half = name => {
    const top = y;
    for (let i = 0; i < cols; i++) { s += `<rect x="${x0 + i * p - 6.5}" y="${top - 7}" width="13" height="${4 * 15 + 14}" rx="6.5" fill="${YELLOW}" opacity="${i === 3 ? 1 : .38}"/>`; for (let j = 0; j < 5; j++) s += hole(x0 + i * p, top + j * 15); }
    s += word(16, top + 30, name);
    y = top + 4 * 15;
  };
  const pair = () => { rail('−', '#1e5fc4'); rail('+', RED); };
  if (rails) { pair(); y += 6; }
  half('f–j'); y += 36; half('a–e');
  if (rails) { y += 26; pair(); y -= 20; }
  return svg(0, 0, x0 + w + 4, y + 16, `<rect x="1" y="1" width="${x0 + w + 2}" height="${y + 14}" rx="4" fill="${BODY}" stroke="${INK}" stroke-width="1.6"/>` + s);
}
const wire = () => svg(0, 0, 200, 84, `<path d="M24 60C30 4 170 4 176 60" fill="none" stroke="#2e9e44" stroke-width="6" stroke-linecap="round"/>` + [['1', 24], ['2', 176]].map(([n, x]) => line(x, 60, x, 70, 'stroke-width="3"') + pad(x, 70, n, n) + word(x + (n === '1' ? 15 : -15), 70, n)).join(''));

// ---------------------------------------------------------------- which drawing suits which part
const BOARDS = new Set(['arduino', 'm2560', 'nano', 'leonardo', 'esp32', 'esp8266', 'pico']);
/** the legs as you see them, and the symbol beside them */
const BOTH = new Set(['led', 'irled', 'photodiode', 'rgbled', 'capacitor', 'buzzer', 'abuzzer', 'npn', 'pnp', 'mosfet', 'pot', 'switch', 'toggle', 'rotary', 'trimpot', 'slidepot', 'tip120', 'limit']);
const SYMBOL = new Set(['resistor', 'ceramic', 'inductor', 'fuse', 'ldr', 'thermistor', 'crystal', 'diode', 'zener', 'schottky', 'transformer', 'motor', 'vibmotor', 'solenoid', 'battery', 'aabattery', 'usbpower', 'supply', 'isource', 'coincell', 'lipo', 'aa4', 'bulb', 'tilt', 'reed', 'flex', 'fsr', 'speaker', 'fan', 'pump', 'voltmeter', 'ammeter']);

/** the drawings of one part as SVG text, or none for a part without pins. `t` translates a name, `title` goes inside the box */
export function drawPinout(type, title, t = s => s) {
  const list = PINOUT[type];
  if (!list) return [];
  const names = Object.fromEntries(list.map(([id, name]) => [id, NUMBERED.has(type) && name === id ? '' : t(name)]));
  if (type === 'sevenseg') return [sevenseg()];
  if (type === 'wire' || type === 'cable') return [wire()];
  if (!PINS[type]) return [holes(type)];
  if (SYMBOL.has(type)) return [symbol(type, names)];
  if (BOTH.has(type)) return [row(type, title, names), symbol(type, names)];
  if (BOARDS.has(type) || NUMBERED.has(type) || type === 'pushbutton') return [dual(type, title, names)];
  return [row(type, title, names)];
}
