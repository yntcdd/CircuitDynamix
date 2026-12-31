// The parts as flat drawings, for the pinouts on the Parts page (pinout-draw.js adds the names of the pins).
// Every drawing gives { w, h, s, pins }: its size, its SVG and where each pin ends. A pin is [x, y, side], and side is where
// its name goes: L, R, U or D. The pins stand in the same order as on the 3D models (schematic/geom-data.js).
import { PINS } from './schematic/geom-data.js';

const n1 = v => +(+v).toFixed(1);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const R = (x, y, w, h, fill, r = 0, more = '') => `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}"${r ? ` rx="${r}"` : ''} fill="${fill}" ${more}/>`;
const C = (x, y, r, fill, more = '') => `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r)}" fill="${fill}" ${more}/>`;
const E = (x, y, a, b, fill, more = '') => `<ellipse cx="${n1(x)}" cy="${n1(y)}" rx="${n1(a)}" ry="${n1(b)}" fill="${fill}" ${more}/>`;
const P = (d, fill, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
const S = (d, stroke, w = 2, more = '') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
const T = (x, y, s, size = 10, fill = '#fff', { turn = 0, anchor = 'middle', weight = 600, more = '' } = {}) =>
  `<text x="${n1(x)}" y="${n1(y)}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" dominant-baseline="central" fill="${fill}"${turn ? ` transform="rotate(${turn} ${n1(x)} ${n1(y)})"` : ''} ${more}>${esc(s)}</text>`;
const times = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const at = (x, y, s, turn = 0) => `<g transform="translate(${n1(x)} ${n1(y)})${turn ? ` rotate(${turn})` : ''}">${s}</g>`;

const STEEL = '#b9bfc4', STEEL_D = '#8d959c', STEEL_L = '#dde1e4', GOLD = '#d9b04c', GOLD_D = '#a98328', BLACK = '#26292c', COAL = '#33373b', GREY = '#5a6167', EDGE = 'stroke="#0003" stroke-width="1"';
const RED = '#d8352c', GREEN = '#2f9e4f', BLUE = '#2d6fd2', COPPER = '#c9783a';

// ---------------------------------------------------------------- small things that sit on a board (each drawn around its middle)
const hole = (x, y) => C(x, y, 5.2, GOLD) + C(x, y, 2.7, '#fff');
const mount = (x, y, r = 6) => C(x, y, r, GOLD) + C(x, y, r * .6, '#fff');
const smd = (x, y, turn = 0, fill = BLACK) => at(x, y, R(-7, -3.5, 14, 7, STEEL_L, 1) + R(-4, -3.5, 8, 7, fill), turn);
const cap = (x, y, turn = 0) => smd(x, y, turn, '#c7a06a');
const lamp = (x, y, fill = '#7be495', turn = 0) => at(x, y, R(-6, -3.5, 12, 7, '#f3f1e8', 1) + R(-3, -3.5, 6, 7, fill, 1), turn);
const soic = (x, y, n, label = '', turn = 0) => {
  const w = n * 6 + 4;
  return at(x, y, times(n, i => R(-w / 2 + 3 + i * 6, -12, 3, 24, STEEL_L)) + R(-w / 2, -8, w, 16, BLACK, 1.5) + C(-w / 2 + 4, 4, 1.4, '#777') + (label ? T(1, 0, label, 6.5, '#c9cdd0') : ''), turn);
};
const qfp = (x, y, d, label = '', turn = 0) => at(x, y, times(8, i => { const p = -d / 2 + d / 16 + i * d / 8 - 1.2; return R(p, -d / 2 - 4, 2.4, d + 8, STEEL_L) + R(-d / 2 - 4, p, d + 8, 2.4, STEEL_L); }) + R(-d / 2, -d / 2, d, d, COAL, 2) + C(-d / 2 + 6, -d / 2 + 6, 1.8, '#80868b') + (label ? T(0, 0, label, 7, '#c9cdd0', { turn: 0 }) : ''), turn);
const can = (x, y, r = 12) => R(x - r, y - r, 2 * r, 2 * r, '#33373b', 2) + C(x, y, r - 1, STEEL_L) + P(`M${x - (r - 1)} ${y}A${r - 1} ${r - 1} 0 0 1 ${x} ${y - (r - 1)}Z`, '#44484c');
const trim = (x, y, d = 24) => R(x - d / 2, y - d / 2, d, d, '#2f73d8', 2) + C(x, y, d * .33, '#f4f5f6') + R(x - d * .22, y - 1.3, d * .44, 2.6, '#444') + R(x - 1.3, y - d * .22, 2.6, d * .44, '#444');
const xtal = (x, y, turn = 0) => at(x, y, R(-14, -6, 28, 12, STEEL, 6) + R(-11, -4, 22, 8, STEEL_L, 4), turn);
const button = (x, y, cap_ = '#e9ebec') => R(x - 9, y - 9, 18, 18, STEEL, 2) + C(x, y, 5.5, cap_, 'stroke="#0004"');
const usb = (x, y, w, h) => R(x - w / 2 - 3, y, w + 6, 6, STEEL_L, 1.5, EDGE) + R(x - w / 2, y + 4, w, h - 4, STEEL, 2, EDGE) + R(x - w / 2 + 3, y + 7, w * .12, h - 12, '#fff8', 1) + S(`M${x} ${y + h * .5}V${y + h - 2}`, STEEL_D, 1.2)
  + [-1, 1].map(d => P(`M${n1(x + d * w * .24 - w * .07)} ${n1(y + h * .24)}h${n1(w * .14)}l${n1(-w * .035)} ${n1(h * .34)}h${n1(-w * .07)}z`, STEEL_L, `stroke="${STEEL_D}" stroke-width="1.2" stroke-linejoin="round"`)).join('');
const jack = (x, y, w, h) => R(x - w / 2, y, w, h, BLACK, 2) + R(x - w / 2 + 3, y + 3, w - 6, h * .5, COAL, 2) + R(x - w / 2, y + h * .66, w, 2, '#111');
const icsp = (x, y, cols, rows) => R(x - cols * 6, y - rows * 6, cols * 12, rows * 12, BLACK, 1.5) + times(cols * rows, i => R(x - cols * 6 + 4 + (i % cols) * 12, y - rows * 6 + 4 + Math.floor(i / cols) * 12, 4, 4, GOLD));
const traces = (w, h) => `<g opacity=".16">${S(`M${w * .1} ${h * .3}h${w * .2}l10 10h${w * .3}M${w * .5} ${h * .18}h${w * .16}l8 8v${h * .2}M${w * .2} ${h * .72}l12 -12h${w * .34}`, '#fff', 1.6)}</g>`;

/** knurled knob with a mark, from above */
const knob = (x, y, r) => P(times(24, i => { const a = i * Math.PI / 12, b = a + Math.PI / 24; return `${i ? 'L' : 'M'}${n1(x + r * Math.cos(a))} ${n1(y + r * Math.sin(a))}L${n1(x + (r - 2) * Math.cos(b))} ${n1(y + (r - 2) * Math.sin(b))}`; }) + 'Z', BLACK) + C(x, y, r * .78, COAL) + R(x - 1.6, y - r * .78, 3.2, r * .5, '#fff', 1.5);

// ---------------------------------------------------------------- two rows of legs: boards and chips, with pin 1 at the top left
export function sides(type) {
  const all = Object.entries(PINS[type]);
  if (new Set(all.map(([, p]) => p[0])).size === 2 && type !== 'pushbutton' && type !== 'optocoupler') return [-1, 1].map(s => all.filter(([, p]) => Math.sign(p[0]) === s).sort((a, b) => a[1][1] - b[1][1]).map(e => [e[0], e[1][1]]));
  return [1, -1].map(s => all.filter(([, p]) => Math.sign(p[1]) === s).sort((a, b) => a[1][0] - b[1][0]).map(e => [e[0], e[1][0]]));
}
const SHORT = { '3v3': '3V3', '5v': '5V', gnd: 'GND', vin: 'VIN' };
/** a development board: `top` and `foot` are the room above the first and below the last pin */
function board(type, { w, color, top = 46, foot = 46, strips = false, inside, step = 22 }) {
  const [L, Q] = sides(type), all = [...L, ...Q].map(e => e[1]), low = Math.min(...all);
  const k = step / Math.min(...[L, Q].flatMap(s => s.slice(1).map((e, i) => e[1] - s[i][1])));
  const y = v => top + (v - low) * k, h = y(Math.max(...all)) + foot, pins = {}, edge = 11;
  let s = R(0, 0, w, h, color, 6, EDGE) + traces(w, h) + [[10, 10], [w - 10, 10], [10, h - 10], [w - 10, h - 10]].map(p => mount(...p)).join('');
  for (const [i, side] of [L, Q].entries()) {
    const x = i ? w - edge : edge;
    if (strips) s += R(x - 7, y(side[0][1]) - 10, 14, y(side.at(-1)[1]) - y(side[0][1]) + 20, BLACK, 1.5);
    for (const [id, v] of side) {
      s += strips ? R(x - 3, y(v) - 3, 6, 6, '#0b0c0d', 0, 'stroke="#6b7176" stroke-width="1"') : hole(x, y(v));
      s += T(i ? x - 11 : x + 11, y(v), SHORT[id] ?? id.toUpperCase(), 7.5, '#fff', { anchor: i ? 'end' : 'start', weight: 700 });
      pins[id] = [x, y(v), i ? 'R' : 'L'];
    }
  }
  return { w, h, s: s + inside(w, h, y), pins };
}
const wifi = color => ({
  w: 176, color, top: 40, foot: 40, inside: (w, h) => usb(w / 2, -8, 42, 28) + [w / 2 - 38, w / 2 + 38].map(x => button(x, 22)).join('') + soic(w / 2 + 6, 58, 5) + smd(w / 2 - 22, 84) + cap(w / 2 - 2, 84) + lamp(w / 2 + 22, 84, '#ff6b5e') + smd(w / 2 - 14, 104) + soic(w / 2 + 12, 112, 3)
    + R(w / 2 - 46, h - 156, 92, 150, '#1b1d1f', 2) + R(w / 2 - 41, h - 151, 82, 100, STEEL, 2) + R(w / 2 - 37, h - 147, 74, 92, STEEL_L, 1)
    + S(`M${w / 2 - 38} ${h - 12}V${h - 42}h13v24h13v-24h13v24h13v-24h13v24h11v-24`, GOLD, 3),
});
const BOARD = {
  arduino: { w: 236, color: '#00868c', top: 92, strips: true, inside: (w, h) => usb(w * .69, -14, 62, 74) + jack(w * .27, -8, 46, 74) + button(w * .82 + 6, 72, '#d8352c') + can(w * .38, 100, 12) + can(w * .38, 130, 12) + soic(w * .6, 100, 4) + xtal(w * .62, 128)
    + T(w * .66, h * .44, 'ARDUINO', 13, '#fff', { weight: 800 }) + T(w * .66, h * .44 + 20, 'UNO', 20, '#fff', { weight: 800 })
    + at(w * .36, h * .72, times(14, i => R(-21, -86 + i * 12, 42, 5, STEEL_L)) + R(-15, -90, 30, 172, BLACK, 2) + P('M-5 -90a5 5 0 0 0 10 0', '#0b0c0d') + T(0, 0, 'ATMEGA328P', 9, '#c9cdd0', { turn: 90 })) + icsp(w * .62, h - 32, 3, 2) + lamp(w * .7, h * .6) + lamp(w * .7, h * .6 + 14, '#ffd66b') + smd(w * .68, h * .68) + smd(w * .68, h * .72) },
  m2560: { w: 236, color: '#00868c', top: 92, strips: true, inside: (w, h) => usb(w * .69, -14, 62, 74) + jack(w * .27, -8, 46, 74) + can(w * .4, 100, 12) + can(w * .4, 130, 12) + soic(w * .62, 100, 5) + xtal(w * .62, 128) + qfp(w / 2, h * .6, 62, 'ATMEGA2560', 45)
    + T(w / 2, h * .42, 'ARDUINO', 13, '#fff', { weight: 800 }) + T(w / 2, h * .42 + 19, 'MEGA 2560', 15, '#fff', { weight: 800 }) + button(w * .62, h - 36, '#d8352c') + icsp(w * .38, h - 36, 3, 2) + smd(w * .4, h * .76) + smd(w * .6, h * .76) + lamp(w * .5, h * .76) },
  leonardo: { w: 210, color: '#00868c', top: 86, strips: true, inside: (w, h) => usb(w * .68, -8, 40, 30) + jack(w * .28, -8, 46, 74) + can(w * .4, 96, 11) + smd(w * .62, 50) + soic(w * .62, 78, 4) + xtal(w * .62, 104) + qfp(w / 2, h * .62, 52, '32U4', 45)
    + T(w / 2, h * .42, 'ARDUINO', 13, '#fff', { weight: 800 }) + T(w / 2, h * .42 + 18, 'LEONARDO', 13, '#fff', { weight: 800 }) + button(w * .62, h - 34, '#d8352c') + icsp(w * .38, h - 34, 3, 2) + lamp(w * .4, h * .78) + lamp(w * .6, h * .78, '#ffd66b') },
  nano: { w: 150, color: '#17579b', top: 50, foot: 50, inside: (w, h) => usb(w / 2, -16, 50, 58) + qfp(w / 2, h * .37, 44, '328P', 45) + at(w / 2 + 2, h * .54, xtal(0, 0, -45)) + button(w / 2, h * .64) + T(w / 2, h * .64 - 15, 'RESET', 6.5)
    + times(4, i => lamp(w / 2 - 24 + i * 16, h * .76, ['#ffd66b', '#7be495', '#ffd66b', '#ffd66b'][i], 90) + T(w / 2 - 24 + i * 16, h * .76 + 13, ['L', 'ON', 'RX', 'TX'][i], 6.5)) + icsp(w / 2, h - 20, 3, 2) },
  esp32: wifi('#2b2e31'), esp8266: wifi('#23489a'),
  pico: { w: 176, color: '#1c7a3c', top: 36, foot: 36, inside: (w, h) => usb(w / 2, -10, 40, 30) + lamp(w / 2 - 34, 26, '#7be495') + button(w / 2 + 24, 60, '#fff') + soic(w / 2 - 20, 66, 3) + smd(w / 2, 92) + cap(w / 2 - 22, 92) + qfp(w / 2, h / 2 + 6, 48, 'RP2040') + xtal(w / 2, h * .7) + soic(w / 2, h * .8, 4) + T(w / 2, h - 24, 'Pico', 16, '#fff', { weight: 800 }) },
};

const CHIP = { atmega328p: 'ATMEGA328P-PU', timer555: 'NE555P', ic16: 'SN74LS47N', dff7474: 'SN7474N', adder7483: '74LS283N', shift595: '74HC595N', counter4017: 'CD4017BE', l293d: 'L293D', uln2003: 'ULN2003A', lm358: 'LM358P', optocoupler: 'PC817' };
function chip(type) {
  const gates = type === 'ic14', [L, Q] = sides(type), step = gates ? 30 : 24, w = gates ? 150 : 104, h = L.length * step + 10, pins = {}, x0 = 18, y = i => 5 + step / 2 + i * step;
  let s = '';
  for (const [i, side] of [L, Q].entries()) side.forEach(([id], k) => {
    s += i ? P(`M${x0 + w} ${y(k) - 6}h7l3 3h9v6h-9l-3 3h-7z`, STEEL) + R(x0 + w + 9, y(k) - 3, 9, 2, STEEL_L) : P(`M${x0} ${y(k) - 6}h-7l-3 3h-9v6h9l3 3h7z`, STEEL) + R(x0 - 18, y(k) - 3, 9, 2, STEEL_L);
    pins[id] = [i ? x0 * 2 + w : 0, y(k), i ? 'R' : 'L'];
  });
  s += R(x0, 0, w, h, BLACK, 4) + R(x0 + 5, 4, w - 10, h - 8, COAL, 3) + P(`M${x0 + w / 2 - 11} 0a11 11 0 0 0 22 0z`, '#0e1011') + C(x0 + 14, 14, 3.5, '#8b9196');
  for (const [i, side] of [L, Q].entries()) side.forEach(([id], k) => { s += T(i ? x0 + w - 11 : x0 + 11, y(k) + (k || i ? 0 : 8), id, 9, '#aeb4b9'); });
  if (gates) {
    const g = '#e8eaec', gate = (a, b, out, edge, dir) => {                  // two inputs and a NAND gate; the output is the third leg
      const Y = n => pins[n][1], g1 = edge + dir * 52, g2 = edge + dir * 38, m = (g1 + g2) / 2, t = Y(b) + 6;
      s += S(`M${edge + dir * 21} ${Y(a)}H${g1}V${t}M${edge + dir * 21} ${Y(b)}H${g2}V${t}`, g, 1.5) + P(`M${m - 12} ${t}h24v6a12 9 0 0 1 -24 0z`, '#4b5157', `stroke="${g}" stroke-width="1.5"`) + C(m, t + 18, 2.6, COAL, `stroke="${g}" stroke-width="1.4"`) + S(`M${m} ${t + 21}V${Y(out)}H${edge + dir * 21}`, g, 1.5);
    };
    gate(1, 2, 3, x0, 1); gate(4, 5, 6, x0, 1); gate(13, 12, 11, x0 + w, -1); gate(10, 9, 8, x0 + w, -1);
  } else s += L.length > 2 ? T(x0 + w / 2, h / 2 + 4, CHIP[type], Math.min(15, (h - 36) / CHIP[type].length * 1.6), '#dfe3e6', { turn: 90 }) : T(x0 + w / 2 + 2, h / 2 + 3, CHIP[type], 12, '#dfe3e6');
  return { w: w + 2 * x0, h, s, pins };
}
/** the same two rows of legs under something else: DIP switches and the bar graph */
function twoRows(type, w, body, inside) {
  const [L, Q] = sides(type), step = 24, h = L.length * step + 10, x0 = 14, pins = {}, y = i => 5 + step / 2 + i * step;
  let s = '';
  L.forEach(([id], i) => { pins[id] = [0, y(i), 'L']; s += R(0, y(i) - 3, x0 + 2, 6, STEEL); });
  Q.forEach(([id], i) => { pins[id] = [w + 2 * x0, y(i), 'R']; s += R(x0 + w - 2, y(i) - 3, x0 + 2, 6, STEEL); });
  return { w: w + 2 * x0, h, s: s + R(x0, 0, w, h, body, 3, EDGE) + L.map((_, i) => inside(x0, w, y(i), i)).join('') + (inside.over?.(x0, w, h) ?? ''), pins };
}
function levers(type) {
  const f = (x, w, y, i) => R(x + 22, y - 6.5, 40, 13, '#14181c', 1.5) + R(x + 23, y - 5.5, 17, 11, '#f7f8f8', 1.5) + T(x + 11, y, i + 1, 10, '#fff');
  f.over = (x, w, h) => T(x + w - 11, h / 2, 'ON', 11, '#fff', { turn: 90, weight: 800 });
  return twoRows(type, 86, type === 'dipswitch' ? '#2968cf' : '#d2322b', f);
}
const bars = () => { const f = (x, w, y) => R(x + 8, y - 12, w - 16, 24, BLACK) + R(x + 18, y - 7, w - 36, 14, y < 180 ? '#ff5a4a' : '#6e4a48', 1); f.over = (x) => T(x + 13, 17, '1', 7, '#fff'); return twoRows('bargraph', 92, '#eceeee', f); };
const push = () => {
  const w = 104, x0 = 18, Y = [24, 80], pins = { '1a': [0, Y[0], 'L'], '2a': [0, Y[1], 'L'], '1b': [w + 2 * x0, Y[0], 'R'], '2b': [w + 2 * x0, Y[1], 'R'] }, c = x0 + w / 2;
  return { w: w + 2 * x0, h: 104, pins, s: Y.map(y => R(0, y - 4, w + 2 * x0, 8, STEEL)).join('') + R(x0, 0, w, w, BLACK, 6) + R(x0 + 7, 7, w - 14, w - 14, STEEL, 4) + [[16, 16], [w - 16, 16], [16, w - 16], [w - 16, w - 16]].map(([x, y]) => C(x0 + x, y, 4.5, GREY)).join('')
    + Y.map(y => S(`M${x0 + 26} ${y}H${x0 + w - 26}`, '#5a6167', 2, 'stroke-dasharray="1 5"')).join('') + C(c, 52, 27, '#8f1f19') + C(c, 51, 25, RED) + C(c - 7, 43, 7, '#fff3') };
};

// ---------------------------------------------------------------- legs at the bottom
/** where the legs of a part with one row stand: the ids from left to right, `step` apart around the middle `mid` */
const rowOf = type => Object.entries(PINS[type]).sort((a, b) => a[1][0] - b[1][0]).map(e => e[0]);
function legs(type, w, h, { step = 30, mid = w / 2, len = 46, lens = {}, wire = STEEL, thick = 5, from = h - 4, xs } = {}) {
  const ids = rowOf(type), pins = {}; let s = '';
  ids.forEach((id, i) => {
    const x = xs?.[i] ?? mid + (i - (ids.length - 1) / 2) * step, y = h + (lens[id] ?? len);
    s += R(x - thick / 2, from, thick, y - from, wire, 1) + R(x - thick / 2, from, thick * .35, y - from, '#fff6');
    pins[id] = [x, y, 'D'];
  });
  return { s, pins, h: h + Math.max(...ids.map(id => lens[id] ?? len)) };
}
const legged = (type, w, h, body, o) => { const l = legs(type, w, h, o); return { w, h: l.h, s: l.s + body, pins: l.pins }; };
/** a black and a red lead, or other colours, that come out at the bottom */
function leads(type, w, h, body, { colors, step = 33, mid = w / 2, len = 40, from = h - 6 } = {}) {
  const ids = rowOf(type), pins = {}; let s = '';
  ids.forEach((id, i) => {
    const x0 = mid + (i - (ids.length - 1) / 2) * step * .55, x = mid + (i - (ids.length - 1) / 2) * step, y = h + len, c = colors?.[i] ?? (id === 'pos' ? RED : BLACK);
    s += S(`M${x0} ${from}C${x0} ${from + 20} ${x} ${y - 30} ${x} ${y - 8}`, c, 6) + S(`M${x0 - 1} ${from}C${x0 - 1} ${from + 20} ${x - 1} ${y - 30} ${x - 1} ${y - 10}`, '#fff4', 1.5) + R(x - 1.7, y - 9, 3.4, 9, STEEL);
    pins[id] = [x, y, 'D'];
  });
  return { w, h: h + len, s: s + body, pins };
}
/** a lead at each end */
const axial = (type, body, { w = 200, h = 50, ids = ['p1', 'p2'] } = {}) => ({ w, h, s: R(0, h / 2 - 2.5, w, 5, STEEL, 2) + R(0, h / 2 - 2.5, w, 1.6, '#fff8') + body(w, h), pins: { [ids[0]]: [0, h / 2, 'L'], [ids[1]]: [w, h / 2, 'R'] } });
const glass = (type, color, band, text, ink = '#fff') => axial(type, (w, h) => R(48, 5, 104, 40, color, 5) + R(128, 5, 13, 40, band) + R(48, 9, 104, 6, '#fff3', 3) + T(88, h / 2 + 2, text, 13, ink), { ids: ['anode', 'cathode'] });

/** a small transistor case: the flat side with the writing, and the round back seen a little from above */
const to92 = (type, a, b, o) => legged(type, 104, 104, P('M8 30C8 -6 96 -6 96 30Z', '#4a4f54') + R(8, 29, 88, 75, BLACK, 2) + R(8, 29, 88, 2, '#6d7378') + T(52, 58, a, 16, '#e3e6e8') + T(52, 78, b, 11, '#b8bec3'), { step: 30, ...o });
/** a power transistor case: a metal tab with a hole behind the black body */
const to220 = (type, a, b) => legged(type, 116, 152, P('M8 6q0 -6 6 -6h88q6 0 6 6v18l-6 6v14h6v20H8V44h6V30l-6 -6z', STEEL) + C(58, 28, 13, '#fff', `stroke="${STEEL_D}" stroke-width="2"`) + R(6, 60, 104, 92, BLACK, 3) + R(6, 60, 104, 6, '#4a4f54', 3) + C(18, 76, 4, '#15181a') + T(58, 98, a, 17, '#e3e6e8') + T(58, 120, b, 11, '#b8bec3'), { step: 32, thick: 8, len: 50 });
/** a round lens on a rim that is cut flat on the side of the cathode */
function lens(type, fill, dark, light, { len = 64, lens: l, step = 26, xs, ids4 } = {}) {
  const w = 96, h = 112;
  const body = P(`M18 94V40a30 30 0 0 1 60 0V94z`, fill, `stroke="${dark}" stroke-width="1.5"`) + P('M36 94V74l-8 -9v-9h16l5 10v28zM58 94V60h7v34z', '#fff', 'opacity=".55"') + P(`M18 92H80q6 0 6 6v8q0 4 -4 4H18z`, dark) + P('M18 92H80q6 0 6 5H18z', fill) + S('M29 74V42a20 20 0 0 1 12 -18', light, 5, 'opacity=".8"');
  const g = legs(type, w, h, { len, lens: l, step, xs, from: 108, mid: 50 });
  return { w, h: g.h, s: g.s + body, pins: g.pins };
}
const disc = (type, fill, dark, text) => legged(type, 96, 92, S('M34 78C34 92 28 90 28 100M62 78C62 92 68 90 68 100', STEEL, 5) + C(48, 46, 44, fill, `stroke="${dark}" stroke-width="1.5"`) + P('M16 38a34 34 0 0 1 26 -25', 'none', 'stroke="#fff6" stroke-width="5" stroke-linecap="round"') + T(48, 48, text, 20, '#fff', { weight: 700 }), { step: 40, from: 98, len: 46 });
const drum = (type, sticker) => legged(type, 132, 104, P('M6 24V92a60 17 0 0 0 120 0V24z', BLACK) + P('M6 84v8a60 17 0 0 0 120 0v-8a60 17 0 0 1 -120 0z', '#3d4247') + E(66, 24, 60, 20, '#44494e') + (sticker ? E(62, 24, 38, 12, '#f5f6f6') + T(62, 24, 'REMOVE SEAL', 7, '#555') : E(66, 24, 11, 4.5, '#0d0f10')) + T(110, 24, '+', 17, '#fff', { weight: 800 }), { step: 60, lens: { pos: 48, neg: 34 }, from: 100 });
const pack = (type, n, one) => leads(type, 230, n * 38 + 20, R(0, 0, 230, n * 38 + 20, BLACK, 5) + R(6, 6, 218, n * 38 + 8, '#17191b', 3) + times(n, i => at(115, 29 + i * 38, one(), i % 2 ? 180 : 0)), { len: 38 });
const aa = () => R(-104, -10, 8, 20, STEEL_D, 2) + R(-96, -16, 176, 32, '#2c2f32', 5) + R(24, -16, 56, 32, '#d98232', 3) + R(80, -6, 10, 12, STEEL, 2) + R(-96, -12, 176, 5, '#fff3', 2) + T(52, 0, '+', 20, '#26292c', { weight: 800 }) + T(-36, 1, 'AA 1.5 V', 14) + S('M90 -8l5 16l4 -16l4 16', STEEL, 2);
const meter = (type, color, letter, text) => leads(type, 170, 108, R(0, 0, 170, 108, color, 6) + R(9, 9, 152, 90, BLACK, 3) + T(85, 50, '0.00', 38, '#ff5a4a', { more: 'font-family="monospace"' }) + T(148, 84, letter, 15) + T(16, 86, text, 8.5, '#c9cdd0', { anchor: 'start' }));

const LEG = {
  resistor: () => axial('resistor', (w, h) => P('M46 12q0 -8 9 -8h12q6 0 10 4h46q4 -4 10 -4h12q9 0 9 8v26q0 8 -9 8h-12q-6 0 -10 -4H77q-4 4 -10 4H55q-9 0 -9 -8z', '#e6c794', EDGE) + R(58, 4, 9, 42, '#e07b2c') + R(82, 8, 9, 34, '#e07b2c') + R(98, 8, 9, 34, '#6b3f1f') + R(134, 4, 9, 42, '#c9a13b') + R(50, 10, 100, 5, '#fff5', 2)),
  fuse: () => axial('fuse', (w, h) => R(44, 5, 112, 40, '#dff0f5', 4, 'stroke="#9fb8c0"') + S('M62 25C86 15 112 35 138 25', GREY, 2) + R(38, 3, 28, 44, STEEL, 3) + R(134, 3, 28, 44, STEEL, 3) + R(38, 8, 28, 6, '#fff7') + R(134, 8, 28, 6, '#fff7') + R(70, 10, 60, 5, '#fff', 2)),
  reed: () => axial('reed', (w, h) => R(46, 0, 54, 28, RED, 3) + R(100, 0, 54, 28, '#2d6fd2', 3) + T(73, 14, 'N', 15) + T(127, 14, 'S', 15) + R(38, 40, 124, 32, '#d3efe6cc', 14, 'stroke="#8fb8aa"') + P('M40 53h72v4H40z', STEEL_D) + P('M88 59h72v4H88z', STEEL_D), { h: 112 }),
  diode: () => glass('diode', BLACK, STEEL_L, '1N4001'), schottky: () => glass('schottky', BLACK, STEEL_L, '1N5819'), zener: () => glass('zener', '#dd6f33', BLACK, '5V1'),
  pot: () => legged('pot', 120, 116, R(2, 2, 116, 114, '#2f73d8', 5, EDGE) + C(60, 56, 46, STEEL) + knob(60, 56, 41) + T(60, 108, 'B10K', 10), { step: 32, thick: 7 }),
  trimpot: () => legged('trimpot', 104, 104, R(0, 0, 104, 104, '#2f73d8', 4, EDGE) + C(52, 46, 32, '#23579f') + C(52, 45, 30, '#f4f5f6') + R(33, 41, 38, 8, '#3a3f44') + R(48, 41, 8, 24, '#3a3f44') + T(52, 92, '103', 13), { step: 30 }),
  slidepot: () => legged('slidepot', 240, 58, R(0, 0, 240, 58, STEEL, 3, EDGE) + C(12, 29, 5, '#fff', EDGE) + C(228, 29, 5, '#fff', EDGE) + R(28, 25, 184, 8, BLACK, 3) + times(11, i => R(39 + i * 16, 44, 1.6, 7, GREY)) + R(104, 10, 32, 38, BLACK, 3) + R(118, 10, 4, 38, '#fff'), { step: 30, thick: 6, len: 34 }),
  capacitor: () => legged('capacitor', 88, 138, P('M6 14V130q0 6 6 6H76q6 0 6 -6V14z', '#23306b') + P('M6 14H26V136H12q-6 0 -6 -6z', '#c9d0e6') + [44, 74, 104].map(y => R(11, y, 10, 4, '#23306b')).join('') + E(44, 14, 38, 11, STEEL_L, EDGE) + S('M44 14l-20 -6M44 14l20 -6M44 14v10', STEEL_D, 1.6) + T(55, 66, '100 µF', 12) + T(55, 84, '25 V', 12), { step: 34, lens: { neg: 38, pos: 58 } }),
  ceramic: () => disc('ceramic', '#e58a2b', '#b56516', '104'), thermistor: () => disc('thermistor', '#2a5a94', '#173a66', '103'),
  inductor: () => legged('inductor', 112, 112, R(20, 20, 72, 74, COPPER) + times(9, i => R(20, 24 + i * 8, 72, 2, '#8d4c1c')) + R(4, 0, 104, 24, COAL, 8) + R(4, 90, 104, 22, COAL, 8) + T(56, 12, '103', 13), { step: 56 }),
  transformer: () => legged('transformer', 170, 124, R(0, 0, 170, 124, '#4a4f54', 4) + times(3, i => R(5 + i * 5, 4, 2, 116, '#33373b') + R(153 + i * 5, 4, 2, 116, '#33373b')) + R(26, 26, 118, 72, BLACK, 3) + R(32, 32, 50, 60, COPPER) + R(88, 32, 50, 60, COPPER) + times(8, i => R(32, 35 + i * 7, 50, 1.6, '#8d4c1c') + R(88, 35 + i * 7, 50, 1.6, '#8d4c1c')) + R(32, 48, 50, 24, '#f0c22e') + R(88, 48, 50, 24, '#f0c22e') + T(57, 60, '230 V', 12, BLACK) + T(113, 60, '12 V', 12, BLACK), { xs: [42, 72, 98, 128], len: 40 }),
  crystal: () => legged('crystal', 124, 86, R(8, 0, 108, 82, STEEL, 16, EDGE) + R(14, 5, 96, 10, '#fff8', 5) + R(0, 72, 124, 14, STEEL_D, 6) + T(62, 42, '16.000', 19, '#474d52'), { step: 60 }),
  led: () => lens('led', '#ee4b3d', '#b3261a', '#ffc1b8', { lens: { cathode: 44, anode: 66 } }),
  irled: () => lens('irled', '#8a74b8', '#5b478a', '#ded2f5', { lens: { cathode: 44, anode: 66 } }),
  photodiode: () => lens('photodiode', '#343a4f', '#1a1e2c', '#8b93ad', { lens: { cathode: 44, anode: 66 } }),
  rgbled: () => lens('rgbled', '#e9eef2', '#aab4bc', '#fff', { lens: { g: 44, k: 66, r: 44, b: 44 }, xs: [27, 41, 57, 73] }),
  bulb: () => legged('bulb', 120, 158, C(60, 48, 44, '#fff6d8', 'stroke="#c9b98a" stroke-width="1.5"') + S('M48 92V60l5 -16l4 8l4 -8l4 8l5 -8l3 16V92', '#8a6d2f', 2) + R(40, 88, 40, 34, STEEL, 3) + times(4, i => R(38, 92 + i * 8, 44, 3, STEEL_D, 1.5)) + R(8, 120, 104, 38, BLACK, 5) + [22, 98].map(x => C(x, 138, 7, GOLD)).join(''), { step: 76 }),
  bridge: () => legged('bridge', 170, 112, P('M18 0H166q4 0 4 4V108q0 4 -4 4H4q-4 0 -4 -4V18z', BLACK) + T(85, 42, 'KBP206', 20, '#e3e6e8') + ['+', '~', '~', '−'].map((c, i) => T(25 + i * 40, 90, c, 20, '#fff', { weight: 800 })).join(''), { step: 40, thick: 7 }),
  ldr: () => legged('ldr', 104, 100, C(52, 50, 48, '#efeae0', EDGE) + S('M24 30v36q0 7 7 7t7 -7V34q0 -8 7 -8t7 8v36q0 8 7 8t7 -8V34q0 -7 7 -7t7 7v34', '#d1604a', 5) + C(12, 50, 4, STEEL) + C(92, 50, 4, STEEL), { step: 50, from: 92 }),
  tmp36: () => to92('tmp36', 'TMP36', 'GT9Z'), ds18b20: () => to92('ds18b20', '18B20', 'DALLAS'), npn: () => to92('npn', 'NPN', '2N2222'), pnp: () => to92('pnp', 'PNP', '2N3906'), mosfet: () => to92('mosfet', 'NMOS', '2N7000'),
  tip120: () => to220('tip120', 'TIP120', '60 V 5 A'), regulator: () => to220('regulator', 'L7805CV', '5 V 1.5 A'), lm317: () => to220('lm317', 'LM317T', 'ADJ 1.5 A'),
  irreceiver: () => legged('irreceiver', 108, 128, R(6, 0, 96, 122, BLACK, 5) + R(0, 112, 108, 16, COAL, 2) + C(54, 58, 34, '#141722') + C(54, 58, 31, '#2a2e4a') + P('M32 50a24 24 0 0 1 16 -16', 'none', 'stroke="#fff5" stroke-width="5" stroke-linecap="round"') + T(54, 13, '1838', 10, '#b8bec3'), { step: 32 }),
  flex: () => legged('flex', 60, 214, R(12, 0, 36, 190, '#c98a4e', 3, EDGE) + times(11, i => R(18, 10 + i * 16, 24, 10, '#33373b')) + S('M15 6V188M45 6V188', STEEL_L, 2) + R(4, 188, 52, 26, BLACK, 2) + T(30, 201, 'FLEX', 9), { step: 33, len: 30 }),
  fsr: () => legged('fsr', 124, 186, P('M50 104V164H74V104z', '#f4f4ee', EDGE) + C(62, 60, 58, '#f4f4ee', EDGE) + C(62, 60, 48, BLACK) + [36, 24, 12].map(r => C(62, 60, r, 'none', `stroke="${STEEL}" stroke-width="2"`)).join('') + S('M56 106V164M68 106V164', STEEL_D, 3) + R(38, 162, 48, 24, BLACK, 2), { step: 33, len: 30 }),
  tilt: () => legged('tilt', 76, 138, R(4, 8, 68, 122, STEEL, 5) + R(14, 14, 10, 110, '#fff7', 5) + E(38, 9, 34, 9, STEEL_L, EDGE) + R(4, 124, 68, 14, BLACK, 5) + T(42, 70, 'SW-520D', 12, '#474d52', { turn: 90 }), { step: 33 }),
  limit: () => legged('limit', 190, 128, P('M20 32L170 14l3 9L22 40z', STEEL_D) + C(172, 16, 13, '#f4f5f6', 'stroke="#8d959c" stroke-width="2"') + C(172, 16, 3, GREY) + R(78, 28, 14, 16, RED, 2) + R(0, 40, 190, 88, BLACK, 4) + [28, 162].map(x => C(x, 78, 8, '#fff', 'stroke="#111" stroke-width="2"')).join('') + T(95, 72, '5A 250V', 14, '#e3e6e8') + ['COM', 'NO', 'NC'].map((c, i) => T(27 + i * 68, 114, c, 10)).join(''), { step: 68, thick: 9, len: 30 }),
  toggle: () => legged('toggle', 124, 158, P('M54 66L36 10a9 9 0 0 1 17 -6L72 64z', STEEL, EDGE) + S('M44 10L60 62', '#fff9', 3) + R(44, 60, 36, 24, STEEL_D, 2) + times(3, i => R(42, 64 + i * 7, 40, 3, STEEL_L)) + P('M34 84h56l6 8H28z', STEEL) + R(2, 92, 120, 66, '#3a93d6', 3) + R(0, 88, 124, 10, STEEL, 2) + T(62, 122, 'MTS-102', 14) + T(62, 141, '3A 250V', 10), { step: 36, thick: 8, len: 34 }),
  switch: () => legged('switch', 150, 78, R(34, 0, 30, 30, BLACK, 3) + times(4, i => R(38 + i * 6.5, 2, 2.5, 24, '#4e5459')) + R(0, 24, 150, 44, STEEL, 3, EDGE) + R(26, 30, 98, 10, '#17191b', 2) + R(34, 24, 30, 14, BLACK) + R(6, 66, 138, 12, BLACK, 2), { step: 42, thick: 8, len: 38 }),
  motor: () => leads('motor', 124, 172, E(62, 24, 13, 7, '#f0962d') + P('M62 24C40 4 6 8 8 20S44 32 62 24zM62 24C84 4 118 8 116 20S80 32 62 24z', '#f39c33', 'stroke="#c06f14"') + R(58, 24, 8, 30, STEEL_D) + R(14, 52, 96, 96, STEEL, 12) + R(14, 60, 96, 82, STEEL) + R(22, 56, 10, 88, '#fff7', 4) + R(48, 72, 28, 5, GREY, 2) + R(14, 142, 96, 30, '#f1f2f2', 4, EDGE) + T(66, 106, 'DC MOTOR', 11, '#3d4348') + T(28, 158, '+', 16, RED, { weight: 800 }), { step: 34, len: 40 }),
  servo: () => leads('servo', 170, 140, R(0, 60, 170, 12, '#2d6fd2', 2) + C(11, 66, 3.5, '#fff') + C(159, 66, 3.5, '#fff') + R(24, 38, 122, 102, '#2f7de0', 5) + R(24, 60, 122, 12, '#2566ba') + C(58, 38, 20, '#2566ba') + R(24, 38, 122, 22, '#2f7de0') + R(52, 8, 12, 14, '#f4f5f6') + R(6, 0, 104, 12, '#fafbfb', 6, 'stroke="#aab2b8"') + times(7, i => C(16 + i * 14, 6, 1.8, GREY)) + R(38, 84, 94, 40, BLACK, 3) + T(85, 104, 'MICRO SERVO', 11, '#ffb35c'), { colors: ['#7a4a22', RED, '#ee8a1d'], step: 52, len: 52 }),
  stepper: () => leads('stepper', 170, 152, P('M4 62a13 13 0 0 1 14 -13H152a13 13 0 0 1 0 26H18A13 13 0 0 1 4 62z', STEEL_D) + C(16, 62, 5, '#fff') + C(154, 62, 5, '#fff') + C(85, 66, 62, STEEL, EDGE) + C(85, 66, 52, STEEL_L) + C(85, 44, 12, GOLD) + C(85, 44, 7, STEEL_D) + R(80, 42, 10, 4, STEEL_L) + T(85, 80, '28BYJ-48', 13, '#474d52') + T(85, 96, '5V DC', 10, '#474d52') + R(48, 114, 74, 38, '#3a93d6', 4), { colors: [RED, '#ee8a1d', '#f0c22e', '#e78bb4', '#2d6fd2'], step: 30, len: 50 }),
  bldc: () => leads('bldc', 148, 146, C(74, 72, 70, '#8f1c22') + C(74, 72, 64, '#c22b33') + times(6, i => at(74, 72, P('M-9 -20L-20 -52A56 56 0 0 1 20 -52L9 -20z', '#26292c'), i * 60)) + C(74, 72, 20, '#c22b33') + C(74, 72, 11, STEEL) + C(74, 72, 5, STEEL_D) + T(74, 134, '1000 KV', 9), { colors: [RED, '#f0c22e', '#2d6fd2'], step: 32 }),
  vibmotor: () => leads('vibmotor', 124, 122, C(62, 61, 60, STEEL_D) + C(62, 60, 56, STEEL) + C(62, 60, 45, '#f7f8f8') + T(62, 54, '1027', 20, '#474d52') + T(62, 76, '3 V', 13, '#474d52'), { colors: [RED, '#2d6fd2'] }),
  solenoid: () => leads('solenoid', 190, 104, R(0, 34, 40, 34, STEEL_D, 4) + R(0, 38, 40, 7, '#fff7') + R(34, 0, 12, 104, STEEL, 2, EDGE) + R(46, 12, 116, 80, '#2c6b45', 3) + R(46, 12, 8, 80, COPPER) + R(156, 8, 12, 88, '#f1f2f2', 2, EDGE) + R(168, 0, 12, 104, STEEL, 2, EDGE) + T(106, 52, '5V SOLENOID', 12)),
  fan: () => leads('fan', 150, 150, R(0, 0, 150, 150, BLACK, 10) + C(75, 75, 68, '#eef0f1') + times(7, i => at(75, 75, P('M-8 -18C-14 -40 -2 -58 18 -62C28 -44 20 -28 12 -16z', '#5a6167'), i * 360 / 7)) + C(75, 75, 25, BLACK) + C(75, 75, 18, '#f7f8f8') + T(75, 75, '5V DC', 9, '#474d52') + [[12, 12], [138, 12], [12, 138], [138, 138]].map(p => C(...p, 5, '#fff')).join('')),
  pump: () => leads('pump', 178, 122, R(116, 0, 24, 34, '#e3e6e8', 3, EDGE) + E(128, 4, 12, 4, BLACK) + R(0, 26, 178, 96, '#f4f5f6', 26, EDGE) + R(36, 26, 82, 96, '#46a3e0') + R(36, 34, 82, 8, '#fff5') + times(5, i => R(134 + i * 7, 56, 3, 36, GREY, 1.5)) + T(77, 76, 'WATER', 14) + T(77, 92, 'PUMP', 14)),
  buzzer: () => drum('buzzer'), abuzzer: () => drum('abuzzer', true),
  speaker: () => leads('speaker', 150, 150, C(75, 75, 74, COAL) + C(75, 75, 66, '#1b1d1f') + C(75, 75, 54, '#3f454a') + C(75, 75, 40, '#33383c') + C(75, 75, 22, BLACK) + P('M61 68a18 18 0 0 1 10 -9', 'none', 'stroke="#fff6" stroke-width="4" stroke-linecap="round"') + R(52, 138, 46, 12, GREEN, 2)),
  voltmeter: () => meter('voltmeter', RED, 'V', 'DC VOLTMETER'), ammeter: () => meter('ammeter', '#2d6fd2', 'A', 'DC AMMETER'),
  battery: () => ({ w: 280, h: 118, s: S('M208 40C214 10 236 22 276 30', RED, 6) + S('M208 46C216 34 240 58 276 74', BLACK, 6) + R(274, 28.3, 12, 3.4, STEEL) + R(274, 72.3, 12, 3.4, STEEL) + R(166, 22, 16, 24, STEEL, 2) + R(166, 74, 16, 24, STEEL, 2) + R(0, 4, 168, 110, BLACK, 8) + R(112, 4, 56, 110, '#c9762a', 5) + R(4, 12, 160, 8, '#fff2', 4) + R(178, 14, 26, 92, '#1b1d1f', 11) + T(56, 60, '9V', 40, '#fff', { weight: 800 }) + T(140, 34, '+', 24, '#fff', { weight: 800 }) + T(140, 86, '−', 24, '#fff', { weight: 800 }), pins: { pos: [286, 30, 'R'], neg: [286, 74, 'R'] } }),
  aabattery: () => pack('aabattery', 2, aa), aa4: () => pack('aa4', 4, aa),
  lipo: () => pack('lipo', 1, () => R(-104, -12, 8, 24, STEEL_D, 2) + R(-96, -18, 184, 36, '#3aa0dc', 6) + R(-96, -13, 184, 6, '#fff5', 3) + R(88, -7, 12, 14, STEEL, 2) + T(-12, 2, 'Li-ion 18650', 14) + T(74, 1, '+', 20, '#fff', { weight: 800 })),
  coincell: () => leads('coincell', 140, 142, C(70, 70, 69, BLACK) + C(70, 70, 60, STEEL) + C(70, 70, 55, STEEL_L) + T(70, 44, '+', 24, '#5a6167', { weight: 800 }) + T(70, 70, 'CR2032', 18, '#5a6167') + T(70, 90, '3 V', 13, '#5a6167') + P('M0 58h22v24H0z', STEEL_D) + P('M118 58h22v24h-22z', STEEL_D) + R(44, 128, 52, 14, BLACK, 2)),
  solar: () => leads('solar', 150, 178, R(0, 0, 150, 178, BLACK, 4) + R(5, 5, 140, 168, '#f4f5f6', 2) + times(24, i => R(9 + (i % 6) * 22.2, 9 + Math.floor(i / 6) * 40.5, 20.6, 38.5, '#24468f')) + times(6, i => R(18.5 + i * 22.2, 9, 1.6, 160, '#8fa8dc'))),
  usbpower: () => leads('usbpower', 140, 142, R(0, 0, 140, 142, '#fbfbfb', 16, 'stroke="#c3cacf" stroke-width="1.5"') + R(18, 34, 104, 80, '#c9ced2', 5) + R(36, 48, 68, 30, STEEL_D, 3) + R(40, 52, 60, 22, '#15181a', 1) + R(44, 61, 52, 9, '#2d6fd2') + times(4, i => R(48 + i * 12, 63, 6, 5, GOLD)) + T(70, 97, '5V 2A', 14, '#474d52') + T(70, 18, 'USB CHARGER', 9, '#8d959c')),
  barreljack: () => legged('barreljack', 118, 122, R(0, 0, 118, 122, BLACK, 6) + C(59, 64, 46, COAL) + C(59, 64, 36, STEEL) + C(59, 64, 31, '#0e1011') + C(59, 64, 9, STEEL_L) + C(59, 64, 5, STEEL) + T(59, 11, 'CENTRE +', 9), { step: 44, thick: 8, len: 32 }),
};
/** a bench supply from the front, with its two posts on top */
function bench(type) {
  const amps = type === 'isource', skin = amps ? '#d5c199' : '#9aa3ad', post = (x, c) => R(x - 9, 4, 18, 26, c, 4) + R(x - 11, 14, 22, 7, c, 3, 'stroke="#0004"') + C(x, 4, 4.5, GOLD);
  return { w: 260, h: 154, pins: { pos: [170, 0, 'U'], neg: [222, 0, 'U'] }, s: post(170, RED) + post(222, BLACK) + R(0, 28, 260, 120, skin, 5, EDGE) + R(10, 38, 240, 100, BLACK, 4) + R(22, 50, 112, 48, '#163a22', 3) + T(78, 75, amps ? '0.02 A' : '5.00 V', 25, '#6ee787', { more: 'font-family="monospace"' }) + C(192, 84, 27, COAL) + times(9, i => at(192, 84, R(-.8, -34, 1.6, 5, '#c9cdd0'), -120 + i * 30)) + knob(192, 84, 21) + T(192, 126, amps ? 'AMPS' : 'VOLTS', 9) + T(22, 118, amps ? 'CURRENT SOURCE' : 'DC POWER SUPPLY', 9, '#c9cdd0', { anchor: 'start' }) + R(228, 118, 14, 12, GREEN, 2) + [28, 232].map(x => R(x - 10, 148, 20, 6, '#17191b', 2)).join('') };
}

// ---------------------------------------------------------------- boards with one row of pins along the bottom
const BLUEB = '#2350a8', REDB = '#b92c2c', GREENB = '#22723f', BLACKB = '#26292c', PURPLE = '#5f3591';
/** w and h of the board, its colour, its name and what is on it. The letters beside the pins are printed on it as on a real one */
function module(type, names, step, { w: least = 130, h = 104, color = BLUEB, title = '', ty = 13, art = () => '', letters = true, corners = true, clear = 0, l = 0, header = true, ink = '#fff', xs }) {
  const ids = rowOf(type), w = Math.max(least, ids.length * step + 14), pins = {};
  let s = R(0, clear, w, h - clear, color, 5, EDGE) + at(0, clear, traces(w, h - clear));
  if (corners) s += [[10, 10], [w - 10, 10]].map(p => mount(...p, 5)).join('');
  s += art(w, h);
  if (title) s += T(w / 2, ty, title, 10, ink, { weight: 700 });
  const X = ids.map((_, i) => xs?.(w)[i] ?? w / 2 + (i - (ids.length - 1) / 2) * step);
  if (header) s += R(X[0] - Math.min(12, step / 2), h - 4, X.at(-1) - X[0] + 2 * Math.min(12, step / 2), 13, BLACK, 2);
  ids.forEach((id, i) => {
    const x = X[i], y = h + (header ? 28 : 14);
    s += R(x - 2.5, h + (header ? 9 : -6), 5, header ? 19 : 20, GOLD, 1) + (header ? C(x, h - 11, 4, GOLD) + C(x, h - 11, 1.8, GOLD_D) : '');
    if (letters && step >= 24) s += T(x, h - 22, names[id], step < 30 ? 6.5 : 8, ink, { weight: 700 });
    pins[id] = [x, y, 'D'];
  });
  return { w, h: h + (header ? 28 : 14), s, pins, l };
}
const parts1 = w => soic(w * .5, 34, 4, 'LM393') + trim(w - 24, 34) + lamp(24, 28, '#ff6b5e') + smd(24, 44);
const dome = (big) => (w, h) => R(w / 2 - big - 4, h * .42 - big - 4, 2 * big + 8, 2 * big + 8, '#fafbfb', 3, EDGE) + C(w / 2, h * .42, big, '#eceff0', EDGE) + [.72, .42].map(k => C(w / 2, h * .42, big * k, 'none', 'stroke="#c3cacf"')).join('') + times(8, i => at(w / 2, h * .42, R(-.5, -big, 1, big * .9, '#c3cacf'), i * 45));
const grid = (x, y, w, h, cols, rows, fill, line) => R(x, y, w, h, fill, 3, EDGE) + times(cols * rows, i => R(x + 5 + (i % cols) * (w - 10) / cols, y + 5 + Math.floor(i / cols) * (h - 10) / rows, (w - 10) / cols - 2.5, (h - 10) / rows - 2.5, line, 1));
const glassy = (x, y, w, h, text, { frame = '#111416', back = '#0b1220', ink = '#9fdcff', size = 13, rows = 1 } = {}) => R(x - 6, y - 6, w + 12, h + 12, frame, 3) + R(x, y, w, h, back, 1) + P(`M${x + w * .6} ${y}h${w * .16}L${x + w * .5} ${y + h}h${-w * .16}z`, '#fff1') + text.map((l, i) => T(x + w / 2, y + h / 2 + (i - (text.length - 1) / 2) * size * 1.35, l, size, ink, { more: 'font-family="monospace"' })).join('');
const lcd = (h, lines, title) => ({ w: 250, h, color: GREENB, title: '', letters: true, art: w => glassy(24, 22, w - 48, h - 66, lines, { frame: '#1a1d1f', back: '#4d7a1f', ink: '#10240a', size: 15 }) });
const oled = (w, h) => ({ w, h: h + 8, color: '#1d3f91', art: W => R(W / 2 - 22, 4, 44, 14, '#c9783a') + glassy(20, 24, W - 40, h - 62, ['CircuitForge', '3D'], { size: 11 }) });
const tft = (w, h) => ({ w, h, color: REDB, art: W => glassy(16, 22, W - 32, h - 66, ['TFT', 'Ready'], { back: '#122a5c', ink: '#fff', size: 15 }) });
const bigdigit = (x, y, k, on = '#ff5a4a', letter = false) => {
  const seg = { a: [[14, 0], [56, 0]], b: [[60, 4], [54, 46]], c: [[53, 54], [47, 96]], d: [[2, 100], [44, 100]], e: [[5, 54], [-1, 96]], f: [[12, 4], [6, 46]], g: [[10, 50], [50, 50]] }; let s = '';
  for (const [name, [[x1, y1], [x2, y2]]] of Object.entries(seg)) {
    const d = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / d, uy = (y2 - y1) / d, r = 6.4, q = (t, n) => `${n1(x + (x1 + ux * t - uy * n) * k)} ${n1(y + (y1 + uy * t + ux * n) * k)}`;
    s += P(`M${q(1, 0)}L${q(r, r)}L${q(d - r, r)}L${q(d - 1, 0)}L${q(d - r, -r)}L${q(r, -r)}Z`, on) + (letter ? T(x + (x1 + x2) / 2 * k, y + (y1 + y2) / 2 * k, name.toUpperCase(), 11, '#1c1f21', { weight: 800 }) : '');
  }
  return s + C(x + 64 * k, y + 100 * k, 5.6 * k, on);
};
const screw = (x, y, n, step = 24) => R(x, y, n * step, 30, '#2d6fd2', 2, EDGE) + times(n, i => C(x + step / 2 + i * step, y + 11, 6.5, STEEL) + R(x + step / 2 + i * step - 5, y + 10, 10, 2, GREY) + R(x + step / 2 + i * step - 5, y + 21, 10, 7, '#173f80'));

const MODULE = {
  pir: { w: 140, h: 142, color: GREENB, art: dome(36) }, hcsr501: { w: 150, h: 150, color: GREENB, art: (w, h) => dome(44)(w, h) },
  ir: { w: 140, h: 146, clear: 18, art: w => [[46, '#e6ebef'], [w - 46, '#2a2438']].map(([x, c]) => P(`M${x - 12} 34V13a12 12 0 0 1 24 0V34z`, c, 'stroke="#0004"') + R(x - 14, 30, 28, 7, c, 1, 'stroke="#0004"') + S(`M${x - 6} 26V13`, '#fff9', 3)).join('') + at(0, 26, parts1(w)), corners: false },
  sound: { w: 140, h: 134, color: REDB, art: w => parts1(w) + C(w / 2, 74, 22, STEEL_D) + C(w / 2, 74, 19, STEEL) + times(6, i => at(w / 2, 74, C(0, -9, 2.4, '#222'), i * 60)) + C(w / 2, 74, 2.4, '#222') },
  soil: { w: 140, h: 200, clear: 104, title: 'SOIL MOISTURE', ty: 122, art: w => P(`M24 106V24l14 -22l14 22V106zM${w - 52} 106V24l14 -22l14 22V106z`, '#c9a24a', EDGE) + soic(w * .32, 142, 3) + smd(w * .64, 138) + lamp(w * .64, 150, '#ff6b5e'), corners: false },
  water: { w: 130, h: 200, color: REDB, title: 'WATER LEVEL', ty: 136, art: w => times(9, i => R(14 + i * (w - 28 - 5) / 8, 10, 5, 110, GOLD)) + R(14, 8, w - 28, 4, GOLD) + soic(w * .3, 158, 3) + lamp(w * .7, 158, '#ff6b5e'), corners: false },
  rain: { w: 156, h: 214, clear: 106, art: w => R(22, 0, w - 44, 80, '#6e5b43', 3, EDGE) + times(5, i => R(32, 10 + i * 15, w - 72, 3.5, STEEL_L) + R(40, 17 + i * 15 * (i < 4 ? 1 : 1), i < 4 ? w - 72 : 0, 3.5, STEEL_L)) + R(30, 8, 3.5, 66, STEEL_L) + R(w - 34, 8, 3.5, 66, STEEL_L) + S('M50 80C50 96 42 96 42 116', BLACK, 5) + S(`M${w - 50} 80C${w - 50} 96 ${w - 42} 96 ${w - 42} 116`, RED, 5) + soic(w / 2, 138, 4, 'LM393') + trim(w - 26, 140) + lamp(26, 132, '#ff6b5e') + lamp(26, 148) + T(w / 2, 162, 'RAIN', 10), corners: false },
  hall: { w: 140, h: 122, art: w => R(w / 2 - 19, 8, 38, 34, BLACK, 3) + P(`M${w / 2 - 19} 14l6 -6h26l6 6z`, '#4a4f54') + T(w / 2, 28, '44E', 12, '#e3e6e8') + [-12, 0, 12].map(d => R(w / 2 + d - 1.8, 42, 3.6, 16, STEEL)).join('') + trim(w - 24, 50) + soic(28, 48, 3) + lamp(w / 2, 72) },
  mq2: { w: 160, h: 164, title: '', art: w => C(w / 2, 62, 50, BLACK) + C(w / 2, 62, 46, STEEL_D) + C(w / 2, 62, 41, STEEL) + `<g opacity=".55">${times(9, i => S(`M${w / 2 - 36} ${30 + i * 8}H${w / 2 + 36}M${w / 2 - 32 + i * 8} ${28}V${96}`, '#6b7278', 1.4))}</g>` + C(w / 2, 62, 41, 'none', `stroke="${STEEL}" stroke-width="7"`) + trim(w - 20, 122, 20) + T(24, 122, 'MQ-2', 11) },
  flame: { w: 150, h: 134, clear: 14, color: REDB, art: w => P(`M${w / 2 - 12} 32V9a12 12 0 0 1 24 0V32z`, '#2a2438') + R(w / 2 - 14, 28, 28, 7, '#1b1728', 1) + S(`M${w / 2 - 6} 24V9`, '#fff6', 3) + soic(w / 2, 58, 4, 'LM393') + trim(w - 24, 60) + lamp(26, 52, '#ff6b5e') + lamp(26, 70) + T(w / 2, 86, 'FLAME', 10), corners: false },
  hcsr04: { w: 260, h: 112, corners: true, art: w => [58, w - 58].map(x => C(x, 48, 41, STEEL_D) + C(x, 48, 37, STEEL) + C(x, 48, 28, '#3d4348') + `<g opacity=".7">${times(7, i => S(`M${x - 22} ${27 + i * 7}H${x + 22}M${x - 21 + i * 7} ${26}V${70}`, '#8d959c', 1.2))}</g>` + C(x, 48, 28, 'none', `stroke="${STEEL}" stroke-width="6"`)).join('') + xtal(w / 2, 22) + T(w / 2, 44, 'HC-SR04', 11) },
  dht11: { w: 130, h: 160, title: 'DHT11', ty: 118, art: w => grid(w / 2 - 42, 12, 84, 94, 5, 6, '#3aa3dc', '#1f7bb0'), corners: false },
  dht22: { w: 130, h: 172, color: '#eef0f0', ink: '#33383c', title: 'DHT22', ty: 130, art: w => grid(w / 2 - 44, 10, 88, 108, 5, 7, '#fdfdfd', '#c3cacf'), corners: false },
  bmp280: { w: 130, h: 96, color: PURPLE, title: 'BMP280', art: w => R(w / 2 - 14, 28, 28, 24, STEEL, 2, EDGE) + C(w / 2 + 7, 34, 2, '#444') + cap(28, 40, 90) + smd(w - 28, 40, 90) },
  bme280: { w: 130, h: 96, color: BLUEB, title: 'BME280', art: w => R(w / 2 - 14, 28, 28, 24, STEEL, 2, EDGE) + C(w / 2 + 7, 34, 2, '#444') + cap(28, 40, 90) + smd(w - 28, 40, 90) },
  mq135: { w: 160, h: 164, title: '', art: w => C(w / 2, 62, 50, BLACK) + C(w / 2, 62, 46, STEEL_D) + C(w / 2, 62, 41, STEEL) + `<g opacity=".55">${times(9, i => S(`M${w / 2 - 36} ${30 + i * 8}H${w / 2 + 36}M${w / 2 - 32 + i * 8} ${28}V${96}`, '#6b7278', 1.4))}</g>` + C(w / 2, 62, 41, 'none', `stroke="${STEEL}" stroke-width="7"`) + trim(w - 20, 122, 20) + T(32, 122, 'MQ-135', 9) },
  turbidity: { w: 150, h: 122, title: 'TURBIDITY', art: w => smd(w / 2, 54) + lamp(26, 50, '#ff6b5e') + smd(w - 30, 50, 90) + R(w - 58, 34, 30, 26, '#9fd3e8', 6, EDGE) + C(w - 43, 47, 7, '#fff', EDGE) },
  ph: { w: 270, h: 150, title: 'PH-4502C', art: w => C(44, 64, 38, STEEL) + C(44, 64, 30, COAL) + C(44, 64, 22, '#b9bfc4') + C(44, 64, 8, GOLD) + trim(108, 50, 26) + trim(144, 50, 26) + soic(w - 70, 46, 5, 'TL082') + lamp(w - 70, 80, '#ff6b5e') + cap(w - 36, 64, 90) + smd(w - 36, 80) },
  mpu6050: { w: 200, h: 140, title: 'MPU6050', art: w => qfp(w / 2 - 6, 64, 38, 'MPU') + smd(28, 44) + cap(28, 62) + smd(w - 36, 44) + cap(w - 36, 62) + lamp(w - 36, 84, '#7be495') + T(w / 2, 120, 'GY-521', 9) },
  adxl335: { w: 150, h: 112, title: 'ADXL335', art: w => qfp(w / 2, 50, 28) + cap(34, 42) + cap(34, 56) + S(`M${w - 44} 62h22m-4 -3l4 3l-4 3M${w - 44} 62v-24m-3 4l3 -4l3 4`, '#fff', 1.6) + T(w - 16, 62, 'X', 9) + T(w - 44, 30, 'Y', 9) },
  rotaryencoder: { w: 150, h: 156, color: BLACKB, art: w => R(w / 2 - 34, 24, 68, 68, GREENB, 3) + R(w / 2 - 30, 20, 60, 72, STEEL, 3) + knob(w / 2, 56, 29) + smd(24, 40, 90) + smd(24, 66, 90) },
  joystick: { w: 170, h: 178, color: BLACKB, art: w => R(w / 2 - 48, 22, 96, 96, STEEL_D, 6) + C(w / 2, 70, 46, '#1b1d1f') + C(w / 2, 70, 33, '#44494e') + C(w / 2, 70, 27, '#363b3f') + R(14, 44, 22, 48, GREEN, 3) },
  rfid: { w: 260, h: 148, title: '', art: w => [0, 6, 12].map(d => R(18 + d, 14 + d, w - 100 - 2 * d, 84 - 2 * d, 'none', 10, `stroke="${GOLD}" stroke-width="2.4"`)).join('') + T(18 + (w - 100) / 2, 56, 'RFID-RC522', 13) + qfp(w - 42, 40, 26) + xtal(w - 42, 78) + lamp(w - 42, 98, '#ff6b5e') },
  captouch: { w: 130, h: 134, color: REDB, art: w => R(16, 24, w - 32, 54, GOLD, 8) + R(20, 28, w - 40, 46, '#e8c56a', 6) + T(w / 2, 52, 'TOUCH', 15, '#7a2020', { weight: 800 }) + smd(w / 2, 90) },
  keypad44: { w: 200, h: 222, color: BLACKB, letters: false, corners: false, art: w => R(6, 6, w - 12, 210, '#33383c', 6) + [...'123A456B789C*0#D'].map((k, i) => { const x = w / 2 + (i % 4 - 1.5) * 44, y = 32 + (i >> 2) * 44, red = 'ABCD*#'.includes(k); return R(x - 18, y - 18, 36, 36, red ? '#cf3830' : '#2a62bd', 5, 'stroke="#fff" stroke-width="1.6"') + T(x, y, k, 18, '#fff', { weight: 800 }); }).join('') + T(w / 2, 197, '1  2  3  4', 1, 'none') },
  rotary: { w: 160, h: 170, title: '', art: w => C(w / 2, 72, 42, '#17191b') + knob(w / 2, 72, 34) + [[-58, -10, '1'], [-34, -46, '2'], [34, -46, '3'], [58, -10, '4']].map(([x, y, c]) => T(w / 2 + x, 72 + y, c, 13, '#fff', { weight: 800 })).join('') },
  relay: { w: 290, h: 172, xs: w => [-2.5, -1.5, -.5, .5, 1.5, 2.5].map(i => w / 2 + i * 48), art: w => screw(w / 2 + 2, 6, 3, 34) + R(18, 14, 86, 84, '#2a6fd0', 3, EDGE) + R(18, 14, 86, 8, '#fff3', 3) + T(61, 46, '5V RELAY', 12) + T(61, 64, '10A 250V', 9) + soic(w - 70, 66, 2) + lamp(w - 30, 60, '#ff6b5e') + lamp(w - 30, 76) + smd(w - 70, 92) },
  neopixel: { w: 262, h: 74, color: BLACKB, letters: true, corners: false, art: w => times(8, i => R(10 + i * 31, 9, 25, 25, '#fafbfb', 2) + C(22.5 + i * 31, 21.5, 9, ['#ff5a4a', '#ff9f40', '#ffd84a', '#6fdc6f', '#4fd0e0', '#5a8cff', '#a86bff', '#ff6bc0'][i])) },
  l298n: { w: 330, h: 178, corners: false, color: REDB, art: w => screw(12, 6, 3) + screw(w - 108, 6, 4) + R(w / 2 - 50, 26, 86, 84, '#17191b', 3) + times(8, i => R(w / 2 - 46 + i * 10.4, 22, 5, 92, '#3d4348', 1)) + can(w / 2 + 62, 84, 16) + soic(40, 74, 4) + smd(38, 100) + lamp(74, 100, '#ff6b5e') + T(w - 52, 118, 'L298N', 13) },
  bbps: { w: 220, l: -14, h: 112, color: BLACKB, corners: false, art: w => R(-12, 14, 66, 52, '#17191b', 4) + R(-12, 14, 14, 52, COAL, 3) + usb(78, 4, 34, 30) + soic(118, 26, 3) + can(150, 28, 12) + can(180, 28, 12) + lamp(w - 22, 62, '#7be495') + button(w - 22, 88, '#fff') + T(120, 60, 'BREADBOARD POWER', 9) + mount(w - 12, 12, 5) },
  buck: { w: 250, h: 116, corners: false, xs: w => [34, 74, w - 74, w - 34], art: w => can(28, 28, 17) + can(w - 28, 28, 17) + R(62, 14, 34, 28, BLACK, 2) + R(66, 42, 26, 5, STEEL_L) + C(148, 40, 26, COPPER) + times(16, i => at(148, 40, R(-1.4, -27, 2.8, 16, '#7a3f16'), i * 22.5)) + C(148, 40, 10, BLUEB) + trim(80, 72, 22) + T(w / 2, 98, 'LM2596', 11) + T(54, 106, 'IN', 1, 'none') },
  boost: { w: 250, h: 104, corners: false, xs: w => [34, 74, w - 74, w - 34], art: w => can(24, 24, 13) + can(w - 24, 24, 13) + R(66, 10, 44, 44, '#33383c', 6) + T(88, 32, '4R7', 13, '#c9cdd0') + soic(136, 28, 3) + R(158, 16, 26, 22, BLACK, 2) + trim(136, 60, 20) + T(w / 2, 86, 'MT3608', 11) },
  hc05: { w: 200, h: 134, title: 'HC-05', ty: 12, art: w => R(30, 26, w - 60, 62, '#2f8a50', 2) + times(11, i => R(36 + i * (w - 78) / 10, 84, 6, 6, GOLD)) + S('M38 78V34h8v36h8V34h8v36h8V34', GOLD, 2.6) + R(82, 32, w - 124, 48, STEEL, 2, EDGE) + T(82 + (w - 124) / 2, 56, 'BC417', 10, '#474d52') + lamp(w - 15, 60, '#ff6b5e', 90) },
  nrf24: { w: 230, h: 128, color: BLACKB, title: 'nRF24L01+', ty: 76, art: w => xtal(40, 32) + qfp(92, 36, 24) + cap(126, 28) + smd(126, 44) + S(`M${w - 78} 56V18h12v28h12V18h12v28h12V18h12v28`, GOLD, 4) },
  ds3231: { w: 190, h: 156, title: 'DS3231', ty: 14, art: w => C(w / 2 - 30, 68, 40, '#17191b') + C(w / 2 - 30, 68, 36, STEEL) + C(w / 2 - 30, 68, 32, STEEL_L) + T(w / 2 - 30, 60, '+', 16, '#5a6167') + T(w / 2 - 30, 78, 'CR2032', 11, '#5a6167') + soic(w - 44, 50, 6, 'DS3231') + smd(w - 44, 78) + lamp(w - 44, 96, '#ff6b5e') },
  microsd: { w: 190, h: 146, title: 'microSD', ty: 13, art: w => R(w / 2 - 38, 24, 76, 70, STEEL, 3, EDGE) + R(w / 2 - 32, 30, 64, 12, STEEL_L, 1) + R(w / 2 - 26, 50, 14, 5, GREY) + R(w / 2 + 12, 50, 14, 5, GREY) + P(`M${w / 2 - 28} 94v8h56v-8z`, BLACK) + soic(26, 56, 4, '', 90) + smd(w - 26, 50) + cap(w - 26, 66) },
  lcd1602: lcd(118, ['Hello,', 'CircuitForge!']), lcd2004: lcd(158, ['Line one', 'Line two', 'Line three', 'Line four']),
  oled096: oled(146, 132), oled130: oled(160, 142), tft24: tft(160, 182), tft35: tft(190, 196),
  nokia5110: { w: 160, h: 158, color: REDB, art: w => glassy(24, 24, w - 48, 82, ['Nokia', '5110'], { frame: STEEL, back: '#b7c7a3', ink: '#26301f', size: 14 }) },
  epaper: { w: 170, h: 160, color: '#1d3f91', art: w => R(w / 2 - 20, 2, 40, 12, '#e0862c') + glassy(20, 22, w - 40, 86, ['E-Paper'], { frame: '#fff', back: '#e9e8e2', ink: '#222', size: 18 }) },
  seg4: { w: 300, h: 126, color: BLACKB, letters: false, corners: false, art: w => R(6, 6, w - 12, 100, '#1b1d1f', 3, 'stroke="#fff" stroke-width="2"') + times(4, i => bigdigit(w / 2 + (i - 2) * 62 + 12, 22, .66)) },
  matrix8x8: { w: 300, h: 196, color: BLACKB, letters: false, art: w => R(w / 2 - 80, 10, 160, 160, '#17191b', 3, 'stroke="#fff" stroke-width="2"') + times(64, i => { const c = i % 8, r = i >> 3; return C(w / 2 + (c - 3.5) * 19, 90 + (r - 3.5) * 19, 7.4, ['00000000', '01100110', '11111111', '11111111', '01111110', '00111100', '00011000', '00000000'][r][c] === '1' ? '#ff4a3a' : '#5b3634'); }) },
};

/** the seven segment display from the front: five legs above it and five below */
function sevenseg() {
  const w = 170, top = 24, h = 226, X = i => w / 2 + (i - 2) * 30, pins = {}; let s = '';
  ['g', 'f', 'com2', 'a', 'b'].forEach((id, i) => { pins[id] = [X(i), 0, 'U']; s += R(X(i) - 3, 0, 6, top + 4, STEEL); });
  ['e', 'd', 'com', 'c', 'dp'].forEach((id, i) => { pins[id] = [X(i), top * 2 + h, 'D']; s += R(X(i) - 3, top + h - 4, 6, top + 4, STEEL); });
  s += R(0, top, w, h, '#e9ebeb', 4, EDGE) + R(6, top + 6, w - 12, h - 12, BLACK, 2) + bigdigit(42, top + 40, 1.45, '#ff7a6b', true);
  s += [1, 2, 3, 4, 5].map((n, i) => T(X(i), top + h - 15, n, 9, '#aeb4b9')).join('') + [10, 9, 8, 7, 6].map((n, i) => T(X(i), top + 15, n, 9, '#aeb4b9')).join('');
  return { w, h: h + 2 * top, s, pins };
}

// ---------------------------------------------------------------- holes and wires
function holes(type) {
  const rails = type !== 'miniboard', cols = 11, p = 19, x0 = 30, w = x0 * 2 + (cols - 1) * p, pins = {}, Y = '#ffc928';
  const sq = (x, y) => R(x - 3.6, y - 3.6, 7.2, 7.2, '#2b2f33', 1); let s = '', y = rails ? 28 : 22;
  const rail = (sign, c) => { s += R(x0 - 9, y - 8, (cols - 1) * p + 18, 16, c, 8, 'opacity=".28"') + T(12, y, sign, 15, c, { weight: 800 }) + times(cols - 1, i => (i % 6 !== 5 ? sq(x0 + (i + .5) * p, y) : '')); if (rails) pins[sign] ??= [0, y, 'L']; y += p; };
  const half = (name, letters) => { const t = y; s += times(cols, i => R(x0 + i * p - 7.5, t - 8, 15, 4 * p + 16, Y, 7.5, `opacity="${i === 3 ? 1 : .32}"`) + times(5, j => sq(x0 + i * p, t + j * p))) + [...letters].map((c, j) => T(12, t + j * p, c, 10, '#7a8086')).join(''); pins[name] = [0, t + 2 * p, 'L']; y = t + 4 * p; };
  const pair = far => { s += R(8, y - 14, w - 16, 2, far ? BLUE : RED); rail(far ? '−' : '+', far ? BLUE : RED); rail(far ? '+' : '−', far ? RED : BLUE); s += R(8, y - 6, w - 16, 2, far ? RED : BLUE); };
  if (rails) { pair(true); y += 12; }
  half('f–j', 'jihgf'); y += 20; s += R(0, y - 5, w, 12, '#dcdad2'); y += 22; half('a–e', 'edcba');
  if (rails) { y += 36; pair(false); y += 5; } else y += 22;
  // the tabs that hold on to the next board, in front and on the right
  const tab = d => `<path d="${d}" fill="#f8f7f3" stroke="#c9c7bd" stroke-width="1.5"/>`, long = rails ? [.19, .5, .81] : [.25, .75], short = rails ? [.25, .75] : [.5];
  const tabs = long.map(k => tab(`M${n1(w * k - 7)} ${n1(y - 2)}v2l-5 7h24l-5-7v-2`)).join('') + short.map(k => tab(`M${n1(w - 2)} ${n1(y * k - 7)}h2l7-5v24l-7-5h-2`)).join('');
  return { w: w + 8, h: y + 8, s: tabs + R(0, 0, w, y, '#f8f7f3', 5, 'stroke="#c9c7bd" stroke-width="1.5"') + s, pins };
}
const wires = plug => ({ w: 230, h: 92, pins: { 1: [0, 70, 'L'], 2: [230, 70, 'R'] }, s: S('M34 70C70 70 60 14 115 14S160 70 196 70', '#1d7a36', 9) + S('M34 70C70 70 60 14 115 14S160 70 196 70', '#36a855', 6) + R(0, 68, 22, 4, STEEL, 1) + R(208, 68, 22, 4, STEEL, 1) + (plug ? R(14, 62, 36, 16, BLACK, 3) + R(180, 62, 36, 16, BLACK, 3) + R(17, 65, 30, 3, '#fff3') + R(183, 65, 30, 3, '#fff3') : '') });
/** boards for soldering: nothing on them is a pin */
const pads = (w, h, nx, ny, color, ring, more = () => '', skip = () => false) => ({ w, h, pins: {}, s: R(0, 0, w, h, color, 5, EDGE) + more(w, h) + times(nx * ny, i => { const x = w / 2 + (i % nx - (nx - 1) / 2) * 17, r = Math.floor(i / nx), y = h / 2 + (r - (ny - 1) / 2) * 17; return skip(r) ? '' : C(x, y, 5.4, ring) + C(x, y, 2.6, '#fff'); }) + [[10, 10], [w - 10, 10], [10, h - 10], [w - 10, h - 10]].map(p => mount(...p, 6)).join('') });
const OTHER = {
  sevenseg, bargraph: bars, dipswitch: () => levers('dipswitch'), dipswitch8: () => levers('dipswitch8'), pushbutton: push, supply: () => bench('supply'), isource: () => bench('isource'),
  breadboard: () => holes('breadboard'), halfboard: () => holes('halfboard'), miniboard: () => holes('miniboard'), wire: () => wires(false), cable: () => wires(true),
  perfboard: () => pads(280, 172, 14, 8, '#cf9a62', '#b8692e'), protoboard: () => pads(280, 172, 14, 8, '#2461b8', GOLD),
  solderboard: () => pads(350, 200, 19, 9, '#e3c588', STEEL, (w, h) => R(20, 20, w - 40, 7, COPPER, 3) + R(20, h - 27, w - 40, 7, COPPER, 3) + times(19, i => { const x = w / 2 + (i - 9) * 17; return R(x - 4, h / 2 - 72, 8, 60, COPPER, 3) + R(x - 4, h / 2 + 12, 8, 60, COPPER, 3); }), r => r === 4),
};

export const isModule = type => type in MODULE;
/** the drawing of a part, or null. `step` is how far apart the pins of a module stand, so that the names under them fit */
export function artOf(type, names, step) {
  if (BOARD[type]) return board(type, BOARD[type]);
  if (type in CHIP || type === 'ic14') return chip(type);
  if (MODULE[type]) return module(type, names, step, MODULE[type]);
  return (OTHER[type] ?? LEG[type])?.() ?? null;
}
export { rowOf };
