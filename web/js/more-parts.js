// The everyday parts that were added later, each in one place: what it starts with, how it behaves in the circuit, what its panel and its
// floating label say, how it moves, what it can take, and which legs it needs. main.js, burn.js, debug.js and the diagram read this table.
//
// An element is [name, from leg, to leg, ohms, volts, diode]. The name '' is the main one, whose current the panel shows.
// m reads the circuit that was just solved: v(leg) against the part's own ground, d(a, b) between two legs, i(name) a current, on(name) a diode.

const num = (v, d) => (Number.isFinite(+v) ? +v : d);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const pct = (p, k, d) => clamp(num(p.props[k], d), 0, 100);
const ends = (a, b) => [[a], [b]];
const note = s => `<p class="note">${s}</p>`;
const LED_AMPS = 0.05;

/** how strongly each of these pulls or pushes on a pin */
const R_OUT = 40, R_PULL = 1e5;
const over = (kind, got, max) => (got > max ? { kind, got, max } : null);
const back = v => (v < -1.5 ? { kind: 'back' } : null);

const cell = (volts, ohms, short, text) => ({
  source: { volts, short },
  base: () => [['', 'pos', 'neg', ohms, volts]],
  panel: (p, r, u) => u.row('Voltage', u.V(r.voltage)) + u.row('Current', u.I(r.current)) + note(text),
});

/** a load with a + and a − lead that does something when enough current flows */
const load = ({ ohms, on, max, oneWay = false, words, text, pose }) => ({
  shows: true,
  base: () => [['', 'pos', 'neg', ohms, 0, oneWay]],
  read: (p, r, m) => { r.voltage = m.d('pos', 'neg'); r.on = Math.abs(r.current) > on; r.reversed = oneWay && r.voltage < -1; },
  panel: (p, r, u) => u.row('State', r.on ? words[0] : words[1]) + u.row('Voltage', u.V(r.voltage)) + u.row('Current', u.I(r.current)) + note(text),
  meter: (p, r, u) => (r.on ? [`${words[2]} · ${u.I(Math.abs(r.current))}`, 'on'] : [words[3]]),
  burn: m => over('volts', Math.abs(m.V('pos') - m.V('neg')), max),
  pose,
});

/** a module or chip that needs power between two legs */
const powered = (vcc, gnd, max) => ({ gnd, power: [vcc, gnd], fed: [vcc, gnd, max] });
const noPower = ['no power', 'bad'];

const pot = { props: { ohms: 10000, turn: 0.5 }, needs: [['wiper'], ['end1', 'end2']] };

/** Q0 to Q9 of a 4017, by leg */
const Q4017 = ['3', '2', '4', '7', '10', '1', '5', '6', '9', '11'];
/** QA to QH of a 595, by leg */
const Q595 = ['15', '1', '2', '3', '4', '5', '6', '7'];
/** the LM3914 output for LED 1 to LED 10, by leg */
const LM3914_LEDS = ['1', '18', '17', '16', '15', '14', '13', '12', '11', '10'];
const BARS = Array.from({ length: 10 }, (_, i) => i + 1);

// Helpers for the sensors, displays and small ICs added in the 200-part catalogue.
/** a powered I2C sensor module that reports readings in its panel */
const i2cSensor = ({ props = {}, min = 2.8, max = 6, pwr = 'vcc', gnd = 'gnd', need = [[pwr], [gnd]], fill, panel, meter }) => ({
  ...powered(pwr, gnd, max), props, needs: need, state0: () => ({ on: false, vcc: 5 }),
  base: () => [['', pwr, gnd, 1e5, 0]], live: () => [],
  next: (p, s, m) => supplyState(s, m, min, pwr),
  read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v(pwr); fill?.(p, r, m); },
  panel, meter: (p, r, u) => (r.powered ? meter(p, r, u) : noPower),
});

/** a powered sensor with one analog output on `pin` */
const analogSensor = ({ pin = 'out', props = {}, volts, read, panel, meter, min = 3, max = 6, need = null, pose }) => ({
  ...powered('vcc', 'gnd', max), props, needs: need ?? [['vcc'], ['gnd'], [pin]], state0: () => ({ on: false, vcc: 5 }),
  base: () => [['', 'vcc', 'gnd', 1e5, 0]],
  live: (p, s) => (s.on ? [['o', pin, 'gnd', 200, clamp(volts(p, s), 0, s.vcc)]] : []),
  next: (p, s, m) => supplyState(s, m, min),
  read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v(pin); r.vcc = m.v('vcc'); read?.(p, r, m); },
  panel, meter: (p, r, u) => (r.powered ? meter(p, r, u) : noPower), ...(pose ? { pose } : {}),
});

/** an MQ-style gas module with analog and digital outputs */
const gasSensor = ({ label, ao, doAt, noteText, meterOn, meterOff }) => ({
  ...powered('vcc', 'gnd', 6), props: { gas: 0 }, needs: [['vcc'], ['gnd'], ['do', 'ao']], state0: () => ({ on: false, vcc: 5 }),
  base: () => [['', 'vcc', 'gnd', 2000, 0]],
  live: (p, s) => {
    if (!s.on) return [];
    const f = pct(p, 'gas', 0) / 100;
    return [['o', 'ao', 'gnd', 200, s.vcc * ao(f)], ['d', 'do', 'gnd', 200, f >= doAt ? 0.05 : s.vcc]];
  },
  next: (p, s, m) => supplyState(s, m, 3),
  read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('vcc'); r.ao = m.v('ao'); r.do = m.v('do'); },
  panel: (p, r, u) => u.slider('gas', `${label} level`, ' %', 0, 100, pct(p, 'gas', 0)) + u.supply(r)
    + u.row('DO', !r.powered ? '-' : r.do < 1.5 ? 'LOW - alarm' : 'HIGH - clear') + u.row('AO', u.V(r.ao)) + note(noteText),
  meter: (p, r) => (!r.powered ? noPower : pct(p, 'gas', 0) / 100 >= doAt ? [meterOn, 'on'] : [meterOff]),
});

const SEG7 = { '0': 'abcdef', '1': 'bc', '2': 'abdeg', '3': 'abcdg', '4': 'bcfg', '5': 'acdfg', '6': 'acdefg', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg', '-': 'g', ' ': '' };
/** draws digits like a red 7-segment display onto a display canvas */
function sevenText(g, text, x, y, w, h, gap, on, off) {
  const t = Math.max(3, w * 0.105), l = w * 0.2, m = h / 2;
  const add = (a, b, c, d) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); };
  g.lineCap = 'round'; g.lineWidth = t;
  [...text].forEach((ch, i) => {
    const xx = x + i * (w + gap), lit = SEG7[ch] ?? '';
    const segs = {
      a: [xx + l, y + t / 2, xx + w - l, y + t / 2], b: [xx + w - t / 2, y + l, xx + w - t / 2, y + m - l * .45],
      c: [xx + w - t / 2, y + m + l * .45, xx + w - t / 2, y + h - l], d: [xx + l, y + h - t / 2, xx + w - l, y + h - t / 2],
      e: [xx + t / 2, y + m + l * .45, xx + t / 2, y + h - l], f: [xx + t / 2, y + l, xx + t / 2, y + m - l * .45],
      g: [xx + l, y + m, xx + w - l, y + m],
    };
    for (const [k, s] of Object.entries(segs)) { g.strokeStyle = lit.includes(k) ? on : off; add(...s); }
  });
}

// Helpers for the 100-part catalogue.
const screenBase = ({ props = {}, min = 2.7, max = 6, ohms = 5000 }) => ({
  ...powered('vcc', 'gnd', max), props, needs: [['vcc'], ['gnd']], state0: () => ({ on: false, vcc: 5 }), screen: true,
  base: () => [['', 'vcc', 'gnd', ohms, 0]], live: () => [], next: (p, s, m) => supplyState(s, m, min),
  read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('vcc'); r.text = String(p.props.text ?? ''); },
});
function textPanel(p, r, u, label, text) {
  return `<div class="label">${label}</div><div class="chips"><input data-textprop="text" maxlength="60" value="${String(p.props.text ?? '').replace(/"/g, '&quot;')}" style="width:100%"></div>`
    + u.supply(r) + u.row('State', r.powered ? 'Showing' : 'Off') + note(text);
}
/** One look at an op-amp: its output moves until IN+ and IN- are equal, or to a rail when nothing brings them together. `k` is the number of the
 *  amplifier in its chip. The change in `diff` since the last look tells how strong the feedback is, so a few looks are enough for any gain. */
export function opamp(s, k, diff, top) {
  const out = s['out' + k] ?? 0, lo = s['lo' + k], ld = s['ld' + k];
  if (Math.abs(diff) < 1e-5) return { ['out' + k]: clamp(out, 0, top), ['lo' + k]: lo, ['ld' + k]: ld };
  const slope = lo !== undefined && Math.abs(out - lo) > 1e-6 ? (diff - ld) / (out - lo) : null;
  const to = slope === null ? out + 0.8 * diff : slope < -0.002 ? out - diff / slope : diff > 0 ? top : 0;
  return { ['out' + k]: clamp(to, 0, top), ['lo' + k]: out, ['ld' + k]: diff };
}
// single and dual op-amps for the new DIP chips
const singleOpamp100 = ({ vp = '7', vn = '4', out = '6', inp = '3', inn = '2', text = '' }) => ({
  ...powered(vp, vn, 36), props: {}, needs: [[vp], [vn]], state0: () => ({ on: false, out: 0 }),
  base: () => [['p', vp, vn, 5000, 0]], live: (p, s) => (s.on ? [['', out, vn, 50, s.out]] : []),
  next: (p, s, m) => { const vp2 = m.d(vp, vn), on = vp2 > 3; return on ? { on, ...opamp(s, '', m.d(inp, inn), vp2) } : { on, out: 0 }; },
  read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.d(vp, vn); r.out = m.d(out, vn); r.diff = m.d(inp, inn); },
  panel: (p, r, u) => u.supply(r) + u.row('Non-inverting - inverting', u.V(r.diff)) + u.row('Output', u.V(r.out)) + note(text),
  meter: (p, r, u) => (r.powered ? [`out ${u.V(r.out ?? 0)}`, 'on'] : noPower),
});
const dualOpamp100 = (text = '') => ({
  ...powered('8', '4', 36), props: {}, needs: [['8'], ['4']], state0: () => ({ on: false, out1: 0, out2: 0 }),
  base: () => [['p', '8', '4', 5000, 0]], live: (p, s) => (s.on ? [['o1', '1', '4', 50, s.out1], ['o2', '7', '4', 50, s.out2]] : []),
  next: (p, s, m) => { const v = m.d('8', '4'), on = v > 3; return on ? { on, ...opamp(s, 1, m.d('3', '2'), v), ...opamp(s, 2, m.d('5', '6'), v) } : { on, out1: 0, out2: 0 }; },
  read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.d('8', '4'); r.out = [m.d('1', '4'), m.d('7', '4')]; },
  panel: (p, r, u) => u.supply(r) + u.row('Amp 1 output', u.V((r.out ?? [])[0] ?? 0)) + u.row('Amp 2 output', u.V((r.out ?? [])[1] ?? 0)) + note(text),
  meter: (p, r, u) => (r.powered ? [`out ${u.V(r.out?.[0] ?? 0)} / ${u.V(r.out?.[1] ?? 0)}`, 'on'] : noPower),
});
const fixedReg100 = ({ volts, drop, maxv, text }) => ({
  props: {}, needs: [['in'], ['gnd'], ['out']], state0: () => ({ on: false, draw: 0 }),
  live: (p, s) => (s.on ? [['', 'out', 'gnd', 0.08, volts], ['in', 'in', 'gnd', 1e5, 0, false, Math.max(0.001, s.draw)]] : [['pass', 'in', 'out', 0.2, 0.7, true]]),
  next: (p, s, m) => {
    const vin = m.d('in', 'gnd'), on = vin > volts + drop;
    if (!on) return { on: false, draw: 0 };
    const want = clamp(-m.i(''), 0, 1.0), draw = s.on ? s.draw + (want - s.draw) * 0.7 : want;
    return { on, draw: Math.abs(draw - s.draw) < 2e-4 ? s.draw : draw };
  },
  read: (p, r, m) => { r.vin = m.d('in', 'gnd'); r.voltage = m.d('out', 'gnd'); r.regulated = p.state.on; r.current = p.state.on ? Math.abs(r.current ?? 0) : 0; r.input = p.state.draw; },
  panel: (p, r, u) => u.row('Input', u.V(r.vin)) + u.row('Output', u.V(r.voltage)) + u.row('State', r.regulated ? `Regulated at ${volts} V` : 'Dropout (input too low)')
    + u.row('Output current', u.I(r.current)) + u.row('Input current', u.I(r.input)) + note(text),
  meter: (p, r, u) => (r.regulated ? [`${volts} V · ${u.I(r.current ?? 0)}`, 'on'] : [`dropout ${u.V(r.vin ?? 0)}`, 'bad']),
  burn: m => back(m.V('in') - m.V('gnd')) ?? over('volts', m.V('in') - m.V('gnd'), maxv) ?? over('amps', Math.abs(m.I('p')), 1.0),
});
const imu9 = (text = '') => i2cSensor({
  props: { ax: 0, ay: 0, az: 1, gx: 0, gy: 0, gz: 0, heading: 0 }, min: 2.7,
  fill: (p, r) => { for (const k of ['ax', 'ay', 'az', 'gx', 'gy', 'gz']) r[k] = clamp(num(p.props[k], k === 'az' ? 1 : 0), k[0] === 'a' ? -16 : -2000, k[0] === 'a' ? 16 : 2000); r.heading = ((num(p.props.heading, 0) % 360) + 360) % 360; },
  panel: (p, r, u) => u.slider('ax', 'Accel X', ' g', -8, 8, clamp(num(p.props.ax, 0), -8, 8), 0.1) + u.slider('ay', 'Accel Y', ' g', -8, 8, clamp(num(p.props.ay, 0), -8, 8), 0.1)
    + u.slider('az', 'Accel Z', ' g', -8, 8, clamp(num(p.props.az, 1), -8, 8), 0.1) + u.slider('gx', 'Gyro X', ' °/s', -500, 500, clamp(num(p.props.gx, 0), -500, 500), 5)
    + u.slider('gy', 'Gyro Y', ' °/s', -500, 500, clamp(num(p.props.gy, 0), -500, 500), 5) + u.slider('gz', 'Gyro Z', ' °/s', -500, 500, clamp(num(p.props.gz, 0), -500, 500), 5)
    + u.slider('heading', 'Heading', '°', 0, 359, clamp(num(p.props.heading, 0), 0, 359), 1) + u.supply(r)
    + u.row('Acceleration', `${(r.ax ?? 0).toFixed(2)} / ${(r.ay ?? 0).toFixed(2)} / ${(r.az ?? 0).toFixed(2)} g`) + u.row('Gyro', `${Math.round(r.gx ?? 0)} / ${Math.round(r.gy ?? 0)} / ${Math.round(r.gz ?? 0)} °/s`) + note(text),
  meter: (p, r) => [`${(r.ax ?? 0).toFixed(1)}g · ${Math.round(r.heading ?? 0)}°`, 'on'],
});
// a powered module whose optional output pin goes HIGH/LOW from a boolean panel switch
const toggleOutModule = ({ props, pin = 'out', label, onText, offText, text, top = 3.3, min = 3, max = 6 }) => ({
  ...powered('vcc', 'gnd', max), props, needs: [['vcc'], ['gnd'], [pin]], state0: () => ({ on: false, vcc: 5 }),
  base: () => [['', 'vcc', 'gnd', 1e5, 0]],
  live: (p, s) => (s.on ? [['o', pin, 'gnd', 200, p.props[Object.keys(props)[0]] ? Math.min(top, s.vcc) : 0.05]] : []),
  next: (p, s, m) => supplyState(s, m, min),
  read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v(pin); r.vcc = m.v('vcc'); r.active = !!p.props[Object.keys(props)[0]]; },
  panel: (p, r, u) => u.toggle(Object.keys(props)[0], label, onText, offText) + u.supply(r) + u.row('Output', !r.powered ? '-' : `${r.active ? 'HIGH' : 'LOW'} (${u.V(r.voltage)})`) + note(text),
  meter: (p, r) => (!r.powered ? noPower : r.active ? [onText, 'on'] : [offText]),
});

/** the next guess for x when the circuit answers y(x) and should give x back: a straight line through the last two looks */
const homeIn = (x, y, last) => {
  const slope = last && Math.abs(x - last[0]) > 1e-6 ? clamp((y - last[1]) / (x - last[0]), -500, 0.9) : 0;
  return x + (y - x) / (1 - slope);
};
// an N-channel JFET like the 2N5457: 3 mA with the gate at the source, and pinched off at -2 V
const IDSS = 3e-3, PINCH = -2;
function jfetChannel(vgs, vds) {
  const way = vds < 0 ? -1 : 1, v = Math.abs(vds), room = (way < 0 ? vgs - vds : vgs) - PINCH, k = IDSS / PINCH ** 2;
  if (room <= 0) return { g: 1e-8, push: 0 };
  const i = v < room ? k * (2 * room * v - v * v) : k * room * room * (1 + 0.01 * (v - room)), g = Math.max(1e-7, v < room ? 2 * k * (room - v) : k * room * room * 0.01);
  return { g, push: way * (i - g * v) };
}

export const MORE = {
  // ---------------------------------------------------------------- power
  coincell: cell(3, 15, 0.12, 'A CR2032 gives <b>3 V</b> but only a little current. It is enough for one LED, a clock or a small sensor.'),
  lipo: cell(3.7, 0.1, 10, 'A rechargeable <b>3.7 V</b> cell that can push out a lot of current. A real one needs a charger board and must never be shorted.'),
  aa4: cell(6, 1.6, 2.5, 'Four AA cells in series give about <b>6 V</b>. That suits small motors, servos and most boards.'),
  buck: {
    props: { volts: 5 }, needs: [['inp'], ['inn', 'outn'], ['outp']],
    base: () => [['g', 'inn', 'outn', 0.01, 0]],
    state0: () => ({ on: false, draw: 0 }),
    live: (p, s) => (s.on ? [['', 'outp', 'outn', 0.05, num(p.props.volts, 5)], ['in', 'inp', 'inn', 1e5, 0, false, s.draw]] : [['', 'inp', 'outp', 0.5, 0.8, true]]),
    next(p, s, m) {
      const vin = m.d('inp', 'inn'), set = num(p.props.volts, 5), on = vin > set + (s.on ? 1 : 1.2);
      if (!on) return { on, draw: 0 };
      const want = clamp(-m.i('') * m.d('outp', 'outn') / (0.9 * Math.max(vin, 1)), 0, 5), draw = s.on ? s.draw + (want - s.draw) * 0.7 : want;
      return { on, draw: Math.abs(draw - s.draw) < 2e-4 ? s.draw : draw };
    },
    read: (p, r, m) => { r.vin = m.d('inp', 'inn'); r.voltage = m.d('outp', 'outn'); r.regulated = p.state.on; r.current = p.state.on ? -r.current : Math.max(0, r.current); r.input = p.state.draw; },
    panel: (p, r, u) => u.slider('volts', 'Output voltage', ' V', 1.3, 20, num(p.props.volts, 5), 0.1) + u.row('Input', u.V(r.vin)) + u.row('Output', u.V(r.voltage)) + u.row('Output current', u.I(r.current))
      + u.row('Current taken from the input', u.I(r.input)) + note('It lowers a voltage without wasting much as heat, so it takes less current than it gives. The input must be about <b>1.2 V</b> higher than the output.'),
    meter: (p, r, u) => (r.regulated ? [`${u.V(r.voltage)} · ${u.I(r.current)}`, 'on'] : [`input too low · ${u.V(r.vin)}`, 'bad']),
    burn: m => back(m.V('inp') - m.V('inn')) ?? over('volts', m.V('inp') - m.V('inn'), 40) ?? over('amps', Math.abs(m.I('p')), 3),
    pose: (p, k) => { if (p.knob) p.knob.rotation.y = -(num(p.props.volts, 5) - 5) * 1.2; },
  },
  boost: {
    props: { volts: 9 }, needs: [['inp'], ['inn', 'outn'], ['outp']],
    base: () => [['g', 'inn', 'outn', 0.01, 0], ['d', 'inp', 'outp', 0.5, 0.5, true]],
    state0: () => ({ on: false, draw: 0, vout: 0 }),
    live: (p, s) => (s.on ? [['', 'outp', 'outn', 0.05, s.vout], ['in', 'inp', 'inn', 1e5, 0, false, s.draw]] : []),
    next(p, s, m) {
      const vin = m.d('inp', 'inn'), set = clamp(num(p.props.volts, 9), 5, 28), on = vin > 1.8;
      if (!on) return { on, draw: 0, vout: 0 };
      const vout = Math.max(set, Math.max(0, vin - 0.35));
      const want = clamp(-m.i('') * Math.max(0, m.d('outp', 'outn')) / (0.88 * Math.max(vin, 0.5)), 0, 4), draw = s.on ? s.draw + (want - s.draw) * 0.7 : want;
      return { on, draw: Math.abs(draw - s.draw) < 2e-4 ? s.draw : draw, vout: Math.abs(vout - s.vout) < 1e-4 ? s.vout : vout };
    },
    read: (p, r, m) => { r.vin = m.d('inp', 'inn'); r.voltage = m.d('outp', 'outn'); r.regulated = p.state.on; r.current = p.state.on ? -r.current : Math.max(0, r.current); r.input = p.state.draw; },
    panel: (p, r, u) => u.slider('volts', 'Output voltage', ' V', 5, 28, num(p.props.volts, 9), 0.1) + u.row('Input', u.V(r.vin)) + u.row('Output', u.V(r.voltage)) + u.row('Output current', u.I(r.current))
      + u.row('Current taken from the input', u.I(r.input)) + note('It steps a low voltage <b>up</b> to the set output, so the output has to be higher than the input. The input works from 2 to 24 V. When it is off, the input still reaches the output through the diode, about 0.4 V lower.'),
    meter: (p, r, u) => (r.regulated ? [`${u.V(r.voltage)} · ${u.I(r.current)}`, 'on'] : r.vin > 1.8 ? [`pass-through · ${u.V(r.voltage)}`, 'bad'] : ['no input']),
    burn: m => back(m.V('inp') - m.V('inn')) ?? over('volts', m.V('inp') - m.V('inn'), 30) ?? over('amps', Math.abs(m.I('p')), 2.5) ?? over('amps', Math.abs(m.I('z', '_in')), 4),
    pose: (p, k) => { if (p.knob) p.knob.rotation.y = -(clamp(num(p.props.volts, 9), 5, 28) - 16) * 0.18; },
  },
  solar: {
    source: { volts: 5.5, short: 0.25 }, props: { light: 70 },
    base: p => [['', 'pos', 'neg', 50, 5.5 * pct(p, 'light', 70) / 100]],
    panel: (p, r, u) => u.slider('light', 'Light', '%', 0, 100, pct(p, 'light', 70)) + u.row('Output voltage', u.V(r.voltage)) + u.row('Current', u.I(r.current))
      + note('A small solar panel makes up to <b>5.5 V</b> in bright light. Its voltage falls as it gets darker. It takes light in, so it is a source like a battery.'),
    meter: (p, r, u) => (pct(p, 'light', 70) < 1 ? ['dark'] : [`${u.V(r.voltage)} · ${u.I(r.current)}`, 'on']),
    burn: m => back(m.V('pos') - m.V('neg')) ?? over('volts', Math.abs(m.V('pos') - m.V('neg')), 9),
  },

  // ---------------------------------------------------------------- passives and diodes
  trimpot: pot,
  slidepot: pot,
  bulb: {
    shows: true,
    base: () => [['', 'p1', 'p2', 60, 0]],
    read: (p, r, m) => { r.voltage = m.d('p1', 'p2'); r.on = Math.abs(r.current) > 0.02; },
    panel: (p, r, u) => u.row('State', r.on ? 'On' : 'Off') + u.row('Voltage', u.V(r.voltage)) + u.row('Current', u.I(r.current)) + u.row('Brightness', `${Math.round(shine(r) * 100)}%`)
      + note('A thin wire glows when current heats it. It works <b>either way round</b> and needs no resistor. It is made for 3 to 9 V.'),
    meter: (p, r, u) => (r.on ? [`${u.I(Math.abs(r.current))} · ${Math.round(shine(r) * 100)}%`, 'on'] : ['off']),
    burn: m => over('volts', Math.abs(m.V('p1') - m.V('p2')), 13),
    init(p, T, look) {
      p.model.traverse(o => { if (o.isMesh && o.material.name === 'Bulb_Filament') p.filament = o.material; });
      p.filament?.emissive.set('#ffb347');
      p.light = new T.PointLight(0xffb867, 0, 26, 1.5); p.light.position.set(0, 5, 0); p.model.add(p.light);
      p.halo = look.ledHalo(T, 7); p.halo.position.set(0, 5, 0); p.halo.material.color.set('#ffcf85'); p.model.add(p.halo);
    },
    pose(p, k, r, u) {
      const to = r?.on ? shine(r) : 0; p.brightness += (to - p.brightness) * Math.min(1, k * 0.6);       // the wire takes a moment to heat up
      if (p.burnt) return;
      if (p.filament) p.filament.emissiveIntensity = p.brightness * 6;
      p.light.intensity = p.brightness * 24; p.halo.visible = !u.flat && p.brightness > 0.01; p.halo.material.opacity = Math.min(1, p.brightness * 0.95);
    },
  },
  bargraph: {
    props: { color: 'red' }, shows: true, needs: [BARS.map(String), BARS.map(k => String(21 - k))],
    base: (p, u) => (p.burnt ? [] : BARS.map(k => [`b${k}`, String(k), String(21 - k), u.ledOhms, u.ledVolts(p.props.color), true])),
    read: (p, r, m) => { r.bars = BARS.map(k => m.i(`b${k}`)); r.lit = r.bars.filter(i => i > 1e-5).length; r.on = r.lit > 0; r.current = r.bars.reduce((a, b) => a + b, 0); },
    panel: (p, r, u) => u.swatches('segcolor', p.props.color) + u.row('Bars lit', `${r.lit ?? 0} / 10`) + u.row('Total current', u.I(r.current))
      + note('Ten separate LEDs in one block. Pins <b>1 to 10</b> are the + sides and pins <b>20 to 11</b> behind them are the − sides. Give each bar its own resistor.'),
    meter: (p, r) => (r.lit ? [`${r.lit} / 10`, 'on'] : ['dark']),
    burn: m => over('amps', Math.max(...BARS.map(k => m.I('z', `_b${k}`))), LED_AMPS),
    init(p) { p.bars = []; p.model.traverse(o => { const n = o.isMesh && /^Bar_(\d+)$/.exec(o.material.name); if (n) p.bars[n[1] - 1] = o.material; }); },
    pose(p, k, r, u) {
      if (p.burnt) return;
      p.bars.forEach((m, i) => { const to = r?.bars ? Math.min(1.4, Math.max(0, r.bars[i]) / 0.02 * 1.6) : 0; m.emissive.set(u.colorOf(p.props.color)); m.emissiveIntensity += (to * 2.2 - m.emissiveIntensity) * k; });
    },
  },
  bridge: {
    needs: [['ac1'], ['ac2'], ['pos'], ['neg']],
    base: () => [['a', 'ac1', 'pos', 0.1, 0.9, true], ['b', 'ac2', 'pos', 0.1, 0.9, true], ['c', 'neg', 'ac1', 0.1, 0.9, true], ['d', 'neg', 'ac2', 0.1, 0.9, true]],
    read: (p, r, m) => { r.vin = m.d('ac1', 'ac2'); r.voltage = m.d('pos', 'neg'); r.current = m.i('a') + m.i('b'); r.on = r.current > 1e-5; },
    panel: (p, r, u) => u.row('Input', u.V(r.vin)) + u.row('Output', u.V(r.voltage)) + u.row('Current', u.I(r.current))
      + note('Four diodes in one case. Whichever way round the two <b>~</b> legs are, + and − always come out right. It uses up about 1.8 V.'),
    meter: (p, r, u) => (r.on ? [`${u.V(r.voltage)} · ${u.I(r.current)}`, 'on'] : ['no current']),
    burn: m => over('amps', Math.max(...'abcd'.split('').map(x => m.I('z', `_${x}`))), 2),
  },

  // ---------------------------------------------------------------- sensors
  tmp36: {
    ...powered('vcc', 'gnd', 7), props: { temp: 22 }, needs: [['vcc'], ['gnd'], ['out']], state0: () => ({ on: false }),
    base: () => [['', 'vcc', 'gnd', 1e5, 0]],
    live: (p, s) => (s.on ? [['o', 'out', 'gnd', 50, 0.5 + 0.01 * clamp(num(p.props.temp, 22), -40, 125)]] : []),
    next: (p, s, m) => ({ on: m.v('vcc') > 2.6 }),
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('out'); },
    panel: (p, r, u) => u.slider('temp', 'Temperature', ' °C', -40, 125, num(p.props.temp, 22)) + u.supply(r) + u.row('Output voltage', u.V(r.voltage))
      + note('Its output is <b>0.5 V at 0 °C</b> and rises 0.01 V for every degree. In a sketch: <code>(analogRead(A0) * 5.0 / 1023 - 0.5) * 100</code>.'),
    meter: (p, r, u) => (r.powered ? [`${num(p.props.temp, 22)} °C · ${u.V(r.voltage)}`, 'on'] : noPower),
  },
  dht22: {
    ...powered('vcc', 'gnd', 6.5), props: { temp: 24, humidity: 50 }, needs: [['vcc'], ['gnd'], ['out']], state0: () => ({ on: false }),
    base: () => [['', 'vcc', 'gnd', 1e4, 0]],
    live: (p, s) => (s.on ? [['o', 'out', 'gnd', 5000, 3.3]] : []),
    next: (p, s, m) => ({ on: m.v('vcc') > 3 }),
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('out'); },
    panel: (p, r, u) => u.slider('temp', 'Temperature', ' °C', -40, 80, num(p.props.temp, 24), 0.1) + u.slider('humidity', 'Humidity', ' %', 0, 100, num(p.props.humidity, 50), 0.1) + u.supply(r)
      + note('Like the DHT11, but more exact and with a wider range. Read it in a sketch with the <b>DHT</b> library: <code>DHT dht(2, DHT22);</code>'),
    meter: (p, r) => (r.powered ? [`${num(p.props.temp, 24)} °C · ${num(p.props.humidity, 50)}%`, 'on'] : noPower),
  },
  flex: {
    props: { bend: 0 },
    base: p => [['', 'p1', 'p2', flexOhms(p), 0]],
    read: (p, r, m) => { r.voltage = m.d('p1', 'p2'); r.ohms = flexOhms(p); },
    panel: (p, r, u) => u.slider('bend', 'Bend', '°', 0, 90, num(p.props.bend, 0)) + u.row('Resistance', u.R(flexOhms(p))) + u.row('Voltage', u.V(r.voltage))
      + note('Its resistance goes up as you bend it, from 25 kΩ to 100 kΩ. Put it in series with a fixed resistor and read the voltage between them.'),
    meter: (p, r, u) => [`${num(p.props.bend, 0)}° · ${u.R(flexOhms(p))}`],
  },
  fsr: {
    props: { force: 0 },
    base: p => [['', 'p1', 'p2', fsrOhms(p), 0]],
    read: (p, r, m) => { r.voltage = m.d('p1', 'p2'); r.ohms = fsrOhms(p); },
    panel: (p, r, u) => u.slider('force', 'Force', '%', 0, 100, num(p.props.force, 0)) + u.row('Resistance', u.R(fsrOhms(p))) + u.row('Voltage', u.V(r.voltage))
      + note('Its resistance falls when you press on it. Put it in series with a 10 kΩ resistor and read the voltage between them.'),
    meter: (p, r, u) => [`${num(p.props.force, 0)}% · ${u.R(fsrOhms(p))}`],
    burn: m => over('watts', Math.abs(m.I('p') * (m.V('p1') - m.V('p2'))), 0.5),
  },
  flame: {
    ...powered('vcc', 'gnd', 6.5), props: { flame: 0 }, needs: [['vcc'], ['gnd'], ['do', 'ao']], state0: () => ({ on: false, vcc: 5 }),
    base: () => [['', 'vcc', 'gnd', 2000, 0]],
    live: (p, s) => { const f = pct(p, 'flame', 0); return s.on ? [['o', 'ao', 'gnd', 200, s.vcc * (1 - 0.96 * f / 100)], ['d', 'do', 'gnd', 200, f >= 50 ? 0.05 : s.vcc]] : []; },
    next: (p, s, m) => supplyState(s, m, 3),
    read: (p, r, m) => { r.powered = p.state.on; r.ao = m.v('ao'); r.do = m.v('do'); r.voltage = m.v('vcc'); },
    panel: (p, r, u) => u.slider('flame', 'Flame', '%', 0, 100, pct(p, 'flame', 0)) + u.supply(r) + u.row('DO', !r.powered ? '—' : r.do < 1.5 ? 'LOW · flame' : 'HIGH · clear') + u.row('AO', u.V(r.ao))
      + note('It sees the infrared light of a fire. <b>AO</b> falls as the flame comes closer, and <b>DO</b> goes LOW when a flame is found.'),
    meter: (p, r) => (!r.powered ? noPower : r.do < 1.5 ? ['FLAME', 'on'] : ['clear']),
  },
  water: {
    ...powered('vcc', 'gnd', 6.5), props: { level: 0 }, needs: [['vcc'], ['gnd'], ['out']], state0: () => ({ on: false, vcc: 5 }),
    base: () => [['', 'vcc', 'gnd', 2000, 0]],
    live: (p, s) => (s.on ? [['o', 'out', 'gnd', 200, s.vcc * 0.7 * Math.sqrt(pct(p, 'level', 0) / 100)]] : []),
    next: (p, s, m) => supplyState(s, m, 3),
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('out'); },
    panel: (p, r, u) => u.slider('level', 'Water level', '%', 0, 100, pct(p, 'level', 0)) + u.supply(r) + u.row('Output voltage', u.V(r.voltage))
      + note('The deeper its stripes stand in water, the higher the voltage on <b>SIG</b>. Read it with analogRead.'),
    meter: (p, r, u) => (r.powered ? [`${pct(p, 'level', 0)}% · ${u.V(r.voltage)}`, 'on'] : noPower),
  },
  rain: {
    ...powered('vcc', 'gnd', 6.5), props: { rain: 0 }, needs: [['vcc'], ['gnd'], ['do', 'ao']], state0: () => ({ on: false, vcc: 5 }),
    base: () => [['', 'vcc', 'gnd', 2000, 0]],
    live: (p, s) => { const w = pct(p, 'rain', 0); return s.on ? [['o', 'ao', 'gnd', 200, s.vcc * (1 - 0.92 * w / 100)], ['d', 'do', 'gnd', 200, w >= 50 ? 0.05 : s.vcc]] : []; },
    next: (p, s, m) => supplyState(s, m, 3),
    read: (p, r, m) => { r.powered = p.state.on; r.ao = m.v('ao'); r.do = m.v('do'); r.voltage = m.v('vcc'); },
    panel: (p, r, u) => u.slider('rain', 'Rain', '%', 0, 100, pct(p, 'rain', 0)) + u.supply(r) + u.row('DO', !r.powered ? '-' : r.do < 1.5 ? 'LOW - raining' : 'HIGH - dry') + u.row('AO', u.V(r.ao))
      + note('The plate has two interleaved metal combs. Water joining them makes its resistance fall, so <b>AO falls</b> from about VCC when dry to near 0 V in heavy rain. <b>DO</b> goes LOW when the rain passes the level set by the small screw.'),
    meter: (p, r) => (!r.powered ? noPower : pct(p, 'rain', 0) >= 50 ? ['RAIN - DO LOW', 'on'] : pct(p, 'rain', 0) > 5 ? ['damp'] : ['dry']),
  },
  bme280: {
    ...powered('vcc', 'gnd', 6), props: { temp: 24, humidity: 50, pressure: 1013 }, needs: [['vcc'], ['gnd']], state0: () => ({ on: false, vcc: 5 }),
    base: () => [['', 'vcc', 'gnd', 1e5, 0]],
    live: () => [],
    next: (p, s, m) => supplyState(s, m, 2.8),
    read: (p, r, m) => {
      r.powered = p.state.on; r.voltage = m.v('vcc');
      r.temp = clamp(num(p.props.temp, 24), -40, 85); r.humidity = clamp(num(p.props.humidity, 50), 0, 100); r.pressure = clamp(num(p.props.pressure, 1013), 300, 1100);
    },
    panel: (p, r, u) => u.slider('temp', 'Temperature', ' °C', -40, 85, num(p.props.temp, 24), 0.5) + u.slider('humidity', 'Humidity', ' %', 0, 100, num(p.props.humidity, 50)) + u.slider('pressure', 'Pressure', ' hPa', 300, 1100, num(p.props.pressure, 1013)) + u.supply(r)
      + u.row('Temperature', `${(r.temp ?? 0).toFixed(1)} °C`) + u.row('Humidity', `${Math.round(r.humidity ?? 0)} %`) + u.row('Pressure', `${Math.round(r.pressure ?? 0)} hPa`)
      + note('Measures temperature, humidity and air pressure in one small I2C sensor, used in weather stations. Wire VCC to 5 V, GND to GND, SDA to A4 and SCL to A5. Sketches in this editor cannot talk to it; with a real one, use the Adafruit BME280 library.'),
    meter: (p, r) => (r.powered ? [`${(r.temp ?? 0).toFixed(1)}° · ${Math.round(r.humidity ?? 0)}% · ${Math.round(r.pressure ?? 0)} hPa`, 'on'] : noPower),
  },
  mq135: {
    ...powered('vcc', 'gnd', 6), props: { gas: 0 }, needs: [['vcc'], ['gnd'], ['do', 'ao']], state0: () => ({ on: false, vcc: 5 }),
    base: () => [['', 'vcc', 'gnd', 2000, 0]],
    live: (p, s) => { const g = pct(p, 'gas', 0); return s.on ? [['o', 'ao', 'gnd', 200, s.vcc * (0.02 + 0.86 * g / 100)], ['d', 'do', 'gnd', 200, g >= 50 ? 0.05 : s.vcc]] : []; },
    next: (p, s, m) => supplyState(s, m, 3),
    read: (p, r, m) => { r.powered = p.state.on; r.ao = m.v('ao'); r.do = m.v('do'); r.voltage = m.v('vcc'); },
    panel: (p, r, u) => u.slider('gas', 'Air pollution', '%', 0, 100, pct(p, 'gas', 0)) + u.supply(r) + u.row('DO', !r.powered ? '-' : r.do < 1.5 ? 'LOW - alarm' : 'HIGH - clean') + u.row('AO', u.V(r.ao))
      + note('Heats a tin-oxide sensor that reacts to smoke, ammonia, alcohol and other air pollutants. <b>AO</b> rises from about 0 V in clean air towards VCC. <b>DO</b> goes LOW when the reading passes about half. Give it 5 V and let it warm up.'),
    meter: (p, r) => (!r.powered ? noPower : pct(p, 'gas', 0) >= 50 ? ['AIR POLLUTED - DO LOW', 'on'] : ['air ok']),
  },
  turbidity: {
    ...powered('vcc', 'gnd', 6), props: { turb: 0 }, needs: [['vcc'], ['gnd'], ['sig']], state0: () => ({ on: false, vcc: 5 }),
    base: () => [['', 'vcc', 'gnd', 5000, 0]],
    live: (p, s) => (s.on ? [['o', 'sig', 'gnd', 200, s.vcc * (0.84 - 0.34 * pct(p, 'turb', 0) / 100)]] : []),
    next: (p, s, m) => supplyState(s, m, 3),
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('sig'); r.vcc = m.v('vcc'); },
    panel: (p, r, u) => u.slider('turb', 'Turbidity', '%', 0, 100, pct(p, 'turb', 0)) + u.supply(r) + u.row('Signal (SIG)', u.V(r.voltage))
      + note('Sends infrared light through the water to a detector in the probe. Clear water lets much of it through, so <b>SIG</b> sits around 4.2 V at 5 V. Cloudy or muddy water lowers the voltage towards 2.5 V. The probe needs 5 V.'),
    meter: (p, r, u) => (r.powered ? [`${Math.round(pct(p, 'turb', 0) * 30)} NTU · ${u.V(r.voltage)}`, 'on'] : noPower),
  },
  ph: {
    ...powered('vcc', 'gnd', 6), props: { ph: 7, limit: 9 }, needs: [['vcc'], ['gnd', 'gnd2'], ['po']], state0: () => ({ on: false, vcc: 5 }),
    base: () => [['', 'vcc', 'gnd', 1000, 0], ['g', 'gnd', 'gnd2', 0.01, 0]],
    live: (p, s) => {
      if (!s.on) return [];
      const phv = clamp(num(p.props.ph, 7), 0, 14), lim = clamp(num(p.props.limit, 9), 0, 14);
      const po = clamp(2.5 + (7 - phv) * 0.18, 0.05, 4.95);
      return [['o', 'po', 'gnd', 200, po], ['d', 'do', 'gnd', 200, phv > lim ? 0.05 : 3.3], ['t', 'to', 'gnd', 200, s.vcc * 0.5]];
    },
    next: (p, s, m) => supplyState(s, m, 4.5),
    read: (p, r, m) => { r.powered = p.state.on; r.po = m.v('po'); r.do = m.v('do'); r.to = m.v('to'); r.voltage = m.v('vcc'); },
    panel: (p, r, u) => u.slider('ph', 'pH', '', 0, 14, clamp(num(p.props.ph, 7), 0, 14), 0.1) + u.slider('limit', 'Alarm limit', ' pH', 0, 14, clamp(num(p.props.limit, 9), 0, 14), 0.1) + u.supply(r)
      + u.row('pH output (PO)', u.V(r.po)) + u.row('Limit output (DO)', !r.powered ? '-' : r.do < 1.5 ? 'LOW - over limit' : '3.3 V - normal') + u.row('Temperature output (TO)', u.V(r.to))
      + note('Measures how acidic or alkaline water is, from 0 to 14. At pH 7 the analog <b>PO</b> is about 2.5 V; each pH step changes it by about 0.18 V, higher for acid and lower for alkali. <b>DO</b> goes LOW above the limit set by its trimmer. Needs 5 V; <b>TO</b> is the temperature output.'),
    meter: (p, r) => (!r.powered ? noPower : [`pH ${num(p.props.ph, 7).toFixed(1)} · ${num(p.props.ph, 7) > num(p.props.limit, 9) ? 'over limit' : 'OK'}`, 'on']),
  },
  mpu6050: {
    ...powered('vcc', 'gnd', 6), props: { ax: 0, ay: 0, az: 1, gx: 0, gy: 0, gz: 0 }, needs: [['vcc'], ['gnd']], state0: () => ({ on: false, vcc: 5 }),
    base: () => [['', 'vcc', 'gnd', 1e5, 0]],
    live: () => [],
    next: (p, s, m) => supplyState(s, m, 2.8),
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('vcc'); },
    panel: (p, r, u) => u.slider('ax', 'X acceleration', ' g', -2, 2, num(p.props.ax, 0), 0.05) + u.slider('ay', 'Y acceleration', ' g', -2, 2, num(p.props.ay, 0), 0.05) + u.slider('az', 'Z acceleration', ' g', -2, 2, num(p.props.az, 1), 0.05)
      + u.slider('gx', 'X rotation', ' °/s', -250, 250, num(p.props.gx, 0), 5) + u.slider('gy', 'Y rotation', ' °/s', -250, 250, num(p.props.gy, 0), 5) + u.slider('gz', 'Z rotation', ' °/s', -250, 250, num(p.props.gz, 0), 5) + u.supply(r)
      + u.row('Gyro / accel range', '±250 °/s · ±2 g') + u.row('I2C address', '0x68 (AD0 low)')
      + note('A 6-axis motion sensor: it measures acceleration on X, Y and Z and rotation rate around each axis, and talks to a board over I2C on SDA and SCL. Wire VCC to 5 V, GND to GND, SDA to A4 and SCL to A5. AD0 chooses address 0x68 or 0x69; XDA and XCL are for an extra sensor.'),
    meter: (p, r) => (r.powered ? [`${num(p.props.ax, 0).toFixed(1)} ${num(p.props.ay, 0).toFixed(1)} ${num(p.props.az, 1).toFixed(1)} g`, 'on'] : noPower),
  },
  lm35: {
    ...powered('vcc', 'gnd', 30), props: { temp: 25 }, needs: [['vcc'], ['gnd'], ['out']], state0: () => ({ on: false, vcc: 5 }),
    base: () => [['', 'vcc', 'gnd', 50000, 0]],
    live: (p, s) => (s.on ? [['o', 'out', 'gnd', 50, Math.max(0, clamp(num(p.props.temp, 25), 0, 100)) * 0.01]] : []),
    next: (p, s, m) => supplyState(s, m, 4),
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('out'); r.temp = clamp(num(p.props.temp, 25), 0, 100); },
    panel: (p, r, u) => u.slider('temp', 'Temperature', ' °C', 0, 100, clamp(num(p.props.temp, 25), 0, 100), 0.5) + u.supply(r) + u.row('Output voltage', u.V(r.voltage))
      + note('Its output is <b>10 mV for every °C</b> above 0 °C, so 0 V means 0 °C and 25 °C gives 0.25 V. It needs at least 4 V between VCC and GND. In a sketch: <code>analogRead(A0) * 5.0 / 1023 * 100</code>.'),
    meter: (p, r, u) => (r.powered ? [`${(r.temp ?? 0).toFixed(1)} °C · ${u.V(r.voltage)}`, 'on'] : noPower),
  },
  tcs34725: {
    ...powered('vcc', 'gnd', 6), props: { red: 220, green: 120, blue: 80 }, needs: [['vcc'], ['gnd']], state0: () => ({ on: false, vcc: 5 }),
    base: () => [['', 'vcc', 'gnd', 1e5, 0], ['pu', 'vcc', 'led', 100000, 0]],
    live: () => [],
    next: (p, s, m) => supplyState(s, m, 2.8),
    read: (p, r, m) => {
      r.powered = p.state.on; r.voltage = m.v('vcc'); r.ledOn = p.state.on && m.v('led') > (m.v('vcc') || 5) / 2;
      const k = r.ledOn ? 1 : 0.1;
      r.red = Math.round(clamp(num(p.props.red, 220), 0, 255) * k); r.green = Math.round(clamp(num(p.props.green, 120), 0, 255) * k); r.blue = Math.round(clamp(num(p.props.blue, 80), 0, 255) * k);
      r.clear = Math.max(r.red, r.green, r.blue);
    },
    panel: (p, r, u) => u.slider('red', 'Red', '', 0, 255, num(p.props.red, 220)) + u.slider('green', 'Green', '', 0, 255, num(p.props.green, 120)) + u.slider('blue', 'Blue', '', 0, 255, num(p.props.blue, 80)) + u.supply(r)
      + u.row('Readings R / G / B', r.powered ? `${r.red} / ${r.green} / ${r.blue}` : '-') + u.row('Clear light (C)', r.powered ? r.clear : '-') + u.row('White LED', r.powered ? (r.ledOn ? 'On' : 'Off') : '-')
      + note('An I²C colour sensor that reads red, green, blue and clear light. Wire VCC to 5 V, GND to GND, SDA to A4 and SCL to A5; INT can stay empty. The LED pin is pulled high so the white LED lights; tie LED to GND to turn it off. I²C address 0x29.'),
    meter: (p, r) => (r.powered ? [`RGB ${r.red},${r.green},${r.blue} ${rgbHex(r.red, r.green, r.blue)}`, 'on'] : noPower),
  },
  gps: {
    ...powered('vcc', 'gnd', 6), props: { fix: false, lat: 51.5, lon: -0.12, alt: 10 }, needs: [['vcc'], ['gnd']], state0: () => ({ on: false, vcc: 5 }),
    base: () => [['', 'vcc', 'gnd', 1e5, 0]],
    live: () => [],
    next: (p, s, m) => supplyState(s, m, 3),
    read: (p, r, m) => {
      r.powered = p.state.on; r.voltage = m.v('vcc'); r.fix = !!p.props.fix;
      r.lat = clamp(num(p.props.lat, 51.5), -90, 90); r.lon = clamp(num(p.props.lon, -0.12), -180, 180); r.alt = clamp(num(p.props.alt, 10), -500, 20000);
    },
    panel: (p, r, u) => u.toggle('fix', 'Satellite fix', 'Fixed', 'Searching') + u.slider('lat', 'Latitude', ' °', -90, 90, num(p.props.lat, 51.5), 0.01) + u.slider('lon', 'Longitude', ' °', -180, 180, num(p.props.lon, -0.12), 0.01) + u.slider('alt', 'Altitude', ' m', -10, 2000, num(p.props.alt, 10), 1) + u.supply(r)
      + u.row('Position', r.fix && r.powered ? `${r.lat.toFixed(2)}, ${r.lon.toFixed(2)}` : (r.powered ? 'searching...' : '-')) + u.row('Altitude', r.fix && r.powered ? `${Math.round(r.alt)} m` : '-')
      + note('A GPS receiver with a ceramic patch antenna. It sends position, time and speed as serial text at 9600 baud. Wire VCC to 5 V, GND to GND, TX to Arduino D4 and RX to D3 (through a divider on 5 V boards). Module TX is 3.3 V logic. The backup cell keeps the last position for a faster fix.'),
    meter: (p, r) => (!r.powered ? noPower : r.fix ? [`GPS fix · ${r.lat.toFixed(2)}, ${r.lon.toFixed(2)}`, 'on'] : ['no satellite fix']),
  },
  vibration: {
    ...powered('vcc', 'gnd', 6), props: { shaking: false }, flip: 'shaking', needs: [['vcc'], ['gnd'], ['do']], state0: () => ({ on: false, vcc: 5 }),
    base: () => [['', 'vcc', 'gnd', 2000, 0]],
    live: (p, s) => (s.on ? [['d', 'do', 'gnd', 200, p.props.shaking ? s.vcc : 0.05]] : []),
    next: (p, s, m) => supplyState(s, m, 3),
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('do'); r.shaking = !!p.props.shaking; },
    panel: (p, r, u) => u.toggle('shaking', 'Vibration', 'Shaking', 'Still') + u.supply(r) + u.row('DO', !r.powered ? '-' : r.shaking ? 'HIGH - vibration' : 'LOW - still') + u.row('Output voltage', u.V(r.voltage))
      + note('A spring contact in the blue SW-420 tube opens and closes when the module is shaken. The comparator turns the pulses into a clean digital signal on <b>DO</b>: LOW at rest and HIGH when vibration is detected. Click the part or use the button to shake it.'),
    meter: (p, r) => (!r.powered ? noPower : r.shaking ? ['VIBRATION', 'on'] : ['still']),
  },
  mhz19: {
    ...powered('vin', 'gnd', 6), props: { co2: 450 }, needs: [['vin'], ['gnd']], state0: () => ({ on: false, vcc: 5 }),
    base: () => [['', 'vin', 'gnd', 1e5, 0]],
    live: (p, s) => { if (!s.on) return []; const ppm = clamp(num(p.props.co2, 450), 400, 5000); return [['v', 'vo', 'gnd', 200, 0.4 + (ppm - 400) / 4600 * 1.6]]; },
    next: (p, s, m) => supplyState(s, m, 4.5, 'vin'),
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('vin'); r.co2 = clamp(num(p.props.co2, 450), 400, 5000); r.vo = m.v('vo'); },
    panel: (p, r, u) => u.slider('co2', 'CO₂', ' ppm', 400, 5000, clamp(num(p.props.co2, 450), 400, 5000), 10) + u.supply(r) + u.row('CO₂ reading', `${Math.round(r.co2 ?? 450)} ppm`) + u.row('Analog output (VO)', u.V(r.vo))
      + note('A true NDIR carbon-dioxide sensor for 400 to 5000 ppm. It needs 5 V and about 150 mA peaks. Read it over UART at 9600 baud on TX and RX, or read the analog <b>VO</b> output (0.4 V near 400 ppm, rising to 2.0 V near 5000 ppm). HD is the zero-calibration input; PWM is a pulse output. Let it warm up for 3 minutes.'),
    meter: (p, r) => (!r.powered ? noPower : [`${Math.round(r.co2 ?? 450)} ppm`, (r.co2 ?? 450) > 2000 ? 'bad' : 'on']),
  },
  tds: {
    ...powered('vcc', 'gnd', 6), props: { tds: 0 }, needs: [['vcc'], ['gnd'], ['sig']], state0: () => ({ on: false, vcc: 5 }),
    base: () => [['', 'vcc', 'gnd', 5000, 0]],
    live: (p, s) => (s.on ? [['o', 'sig', 'gnd', 200, tdsVolts(num(p.props.tds, 0))]] : []),
    next: (p, s, m) => supplyState(s, m, 3.3),
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('sig'); r.tds = clamp(num(p.props.tds, 0), 0, 1000); },
    panel: (p, r, u) => u.slider('tds', 'TDS', ' ppm', 0, 1000, clamp(num(p.props.tds, 0), 0, 1000), 5) + u.supply(r) + u.row('Signal (SIG)', u.V(r.voltage))
      + note('Measures total dissolved solids in water from 0 to 1000 ppm. The probe uses two steel electrodes and the board works from 3.3 to 5 V. <b>SIG</b> gives 0 to about 2.3 V; higher TDS gives a higher voltage. The probe must be calibrated with a known solution for exact ppm values, and the reading drifts about 2% per °C without temperature compensation.'),
    meter: (p, r, u) => (r.powered ? [`${Math.round(r.tds ?? 0)} ppm · ${u.V(r.voltage)}`, 'on'] : noPower),
  },
  pulse: {
    ...powered('vcc', 'gnd', 6), props: { bpm: 72, finger: true }, needs: [['vcc'], ['gnd'], ['sig']], state0: () => ({ on: false, vcc: 5 }),
    base: () => [['', 'vcc', 'gnd', 1e5, 0]],
    live: (p, s) => (s.on ? [['o', 'sig', 'gnd', 200, p.props.finger === false ? 0.1 : s.vcc * 0.5]] : []),
    next: (p, s, m) => supplyState(s, m, 2.5),
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('sig'); r.bpm = clamp(num(p.props.bpm, 72), 30, 200); r.finger = p.props.finger !== false; },
    panel: (p, r, u) => u.slider('bpm', 'Heart rate', ' BPM', 30, 200, clamp(num(p.props.bpm, 72), 30, 200)) + u.toggle('finger', 'Finger on sensor', 'On finger', 'Off') + u.supply(r) + u.row('Signal (SIG)', u.V(r.voltage))
      + note('A reflective pulse sensor with a green LED. Put a fingertip over the sensor; each heartbeat changes the reflected light and the output pulses around half the supply voltage. Here the output shows the resting average and the green LED flashes at the set heart rate.'),
    meter: (p, r) => (!r.powered ? noPower : r.finger ? [`${Math.round(r.bpm ?? 72)} BPM`, 'on'] : ['no finger']),
    init(p) { p.heartMat = null; p.model.traverse(o => { if (o.isMesh && o.material?.name === 'Pulse_LED') p.heartMat = o.material; }); },
    pose(p, k, r) {
      if (!p.heartMat) return;
      const on = r?.powered && r.finger !== false && !p.burnt;
      const phase = (performance.now() / 60000) * clamp(num(p.props.bpm, 72), 30, 200);
      const beat = Math.pow(Math.max(0, Math.sin(phase * Math.PI * 2)), 6);
      p.heartMat.emissive.set('#22ff55');
      p.heartMat.emissiveIntensity = on ? 0.25 + 2.6 * beat : 0;
    },
  },
  acs712: {
    ...powered('vcc', 'gnd', 6), props: {}, needs: [['vcc'], ['gnd'], ['ip1', 'ip2'], ['out']], state0: () => ({ on: false, vcc: 5, amps: 0 }),
    base: () => [['sh', 'ip1', 'ip2', 0.01, 0], ['', 'vcc', 'gnd', 1000, 0]],
    live: (p, s) => (s.on ? [['o', 'out', 'gnd', 200, clamp(s.vcc / 2 + 0.1 * s.amps, 0.1, s.vcc - 0.1)]] : []),
    next: (p, s, m) => { const v = m.v('vcc'), on = v > 4; return { on, vcc: on ? v : s.vcc, amps: m.i('sh') }; },
    read: (p, r, m) => { r.powered = p.state.on; r.amps = p.state.amps; r.voltage = m.v('out'); r.vcc = m.v('vcc'); },
    panel: (p, r, u) => u.supply(r) + u.row('Current', `${(r.amps ?? 0) >= 0 ? '+' : '−'}${Math.abs(r.amps ?? 0).toFixed(2)} A`) + u.row('Output (OUT)', u.V(r.voltage)) + u.row('Output at 0 A', u.V(0.5 * (r.vcc ?? 5)))
      + note('A Hall-effect current sensor for <b>−20 to +20 A</b> (100 mV per amp). Wire <b>IP+</b> and <b>IP−</b> in series with the load, and power VCC from 5 V. The output sits at half the supply at 0 A and moves 0.1 V for each amp. Real boards use two screw terminals for the current path.'),
    meter: (p, r, u) => (r.powered ? [`${(r.amps ?? 0) >= 0 ? '+' : '−'}${Math.abs(r.amps ?? 0).toFixed(2)} A · ${u.V(r.voltage)}`, 'on'] : noPower),
  },
  linefinder: {
    ...powered('vcc', 'gnd', 6), props: { black: false }, flip: 'black', needs: [['vcc'], ['gnd'], ['do', 'ao']], state0: () => ({ on: false, vcc: 5 }),
    base: () => [['', 'vcc', 'gnd', 2000, 0]],
    live: (p, s) => { const b = !!p.props.black; return s.on ? [['o', 'ao', 'gnd', 200, s.vcc * (b ? 0.9 : 0.05)], ['d', 'do', 'gnd', 200, b ? s.vcc : 0.05]] : []; },
    next: (p, s, m) => supplyState(s, m, 3),
    read: (p, r, m) => { r.powered = p.state.on; r.ao = m.v('ao'); r.do = m.v('do'); r.voltage = m.v('vcc'); r.black = !!p.props.black; },
    panel: (p, r, u) => u.toggle('black', 'Surface under sensor', 'Black line', 'White surface') + u.supply(r) + u.row('DO', !r.powered ? '-' : r.black ? 'HIGH - black line' : 'LOW - white') + u.row('AO', u.V(r.ao))
      + note('Shines infrared light down at the floor and measures the reflection with a phototransistor. A white surface reflects a lot, so <b>AO</b> is low and <b>DO</b> is LOW. A black line reflects almost nothing: <b>AO</b> rises and <b>DO</b> goes HIGH. Some boards work the other way round, so test yours. Turn the small screw to set the threshold. Click the part to switch surfaces.'),
    meter: (p, r) => (!r.powered ? noPower : r.black ? ['BLACK LINE', 'on'] : ['white']),
  },
  flightcontroller: {
    ...powered('vcc', 'gnd', 26), props: { throttle: 0, pitch: 0, roll: 0, yaw: 0 }, needs: [['vcc'], ['gnd']], state0: () => ({ on: false, vcc: 5 }),
    base: () => [['', 'vcc', 'gnd', 2000, 0]],
    live: (p, s) => {
      if (!s.on) return [];
      const base = clamp(num(p.props.throttle, 0), 0, 100), pch = clamp(num(p.props.pitch, 0), -100, 100), rol = clamp(num(p.props.roll, 0), -100, 100), yaw = clamp(num(p.props.yaw, 0), -100, 100);
      const mix = [base + (pch + rol - yaw) / 2, base + (pch - rol + yaw) / 2, base + (-pch - rol - yaw) / 2, base + (-pch + rol + yaw) / 2].map(v => clamp(v, 0, 100));
      return mix.map((v, i) => [`m${i + 1}`, `m${i + 1}`, 'gnd', 200, v / 100 * 5]);
    },
    next: (p, s, m) => supplyState(s, m, 4.5),
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('vcc'); r.out = [1, 2, 3, 4].map(i => m.v(`m${i}`)); },
    panel: (p, r, u) => u.slider('throttle', 'Throttle', ' %', 0, 100, clamp(num(p.props.throttle, 0), 0, 100)) + u.slider('pitch', 'Pitch', ' %', -100, 100, clamp(num(p.props.pitch, 0), -100, 100)) + u.slider('roll', 'Roll', ' %', -100, 100, clamp(num(p.props.roll, 0), -100, 100)) + u.slider('yaw', 'Yaw', ' %', -100, 100, clamp(num(p.props.yaw, 0), -100, 100)) + u.supply(r)
      + u.row('M1 / M2', `${u.V((r.out ?? [])[0] ?? 0)} / ${u.V((r.out ?? [])[1] ?? 0)}`) + u.row('M3 / M4', `${u.V((r.out ?? [])[2] ?? 0)} / ${u.V((r.out ?? [])[3] ?? 0)}`)
      + note('A flight controller for a quadcopter: it reads its gyroscope and mixes throttle, pitch, roll and yaw into four motor signals. Wire VCC to a 5 to 26 V battery supply, GND to GND, and M1 to M4 to four Drone Motor + ESC signal pins. SDA and SCL are for a compass or GPS. Here the motor signals are simplified as 0 to 5 V DC levels; a real controller sends timing pulses.'),
    meter: (p, r, u) => (r.powered ? [`thr ${Math.round(clamp(num(p.props.throttle, 0), 0, 100))}% · M1 ${u.V((r.out ?? [])[0] ?? 0)}`, 'on'] : noPower),
  },
  rcreceiver: {
    ...powered('vcc', 'gnd', 6), props: { ch1: 0, ch2: 0, ch3: 0, ch4: 0 }, needs: [['vcc'], ['gnd'], ['ch1', 'ch2', 'ch3', 'ch4']], state0: () => ({ on: false, vcc: 5 }),
    base: () => [['', 'vcc', 'gnd', 2000, 0]],
    live: (p, s) => (s.on ? [1, 2, 3, 4].map(i => [`c${i}`, `ch${i}`, 'gnd', 200, s.vcc * pct(p, `ch${i}`, 0) / 100]) : []),
    next: (p, s, m) => supplyState(s, m, 3),
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('vcc'); r.out = [1, 2, 3, 4].map(i => m.v(`ch${i}`)); },
    panel: (p, r, u) => u.slider('ch1', 'Channel 1', ' %', 0, 100, pct(p, 'ch1', 0)) + u.slider('ch2', 'Channel 2', ' %', 0, 100, pct(p, 'ch2', 0)) + u.slider('ch3', 'Channel 3', ' %', 0, 100, pct(p, 'ch3', 0)) + u.slider('ch4', 'Channel 4', ' %', 0, 100, pct(p, 'ch4', 0)) + u.supply(r)
      + u.row('CH1 / CH2', `${u.V((r.out ?? [])[0] ?? 0)} / ${u.V((r.out ?? [])[1] ?? 0)}`) + u.row('CH3 / CH4', `${u.V((r.out ?? [])[2] ?? 0)} / ${u.V((r.out ?? [])[3] ?? 0)}`)
      + note('A 2.4 GHz radio receiver for cars and drones. Wire VCC to 5 V, GND to GND, and a channel pin to the signal input of a motor driver, servo or ESC. Here each channel gives a DC voltage from 0 to 5 V; a real receiver sends short timing pulses. In this editor read a channel with analogRead; with a real one, measure the pulse width with pulseIn.'),
    meter: (p, r, u) => (r.powered ? [`CH1 ${Math.round(pct(p, 'ch1', 0))}% · CH2 ${Math.round(pct(p, 'ch2', 0))}%`, 'on'] : noPower),
  },
  gearmotor: {
    shows: true, props: {}, needs: [['pos'], ['neg']],
    base: () => [['', 'pos', 'neg', 12, 0]],
    read: (p, r, m) => { r.voltage = m.d('pos', 'neg'); r.on = Math.abs(r.current) > 0.02; r.dir = Math.sign(r.current); },
    panel: (p, r, u) => u.row('State', r.on ? (r.dir > 0 ? 'Spinning' : 'Spinning backwards') : 'Stopped') + u.row('Voltage', u.V(r.voltage)) + u.row('Current', u.I(r.current))
      + note('A small DC gear motor with a yellow wheel, like the ones in two-wheel robot cars. More current makes it spin faster; swap the + and − leads to reverse it. Use an L298N or L293D driver to control two of them from a board.'),
    meter: (p, r, u) => (r.on ? [`spinning ${r.dir > 0 ? '>>' : '<<'} ${u.I(Math.abs(r.current))}`, 'on'] : ['stopped']),
    burn: m => over('volts', Math.abs(m.V('pos') - m.V('neg')), 13),
    pose(p, k, r, u) {
      const target = Math.max(-1, Math.min(1, (r?.current ?? 0) / 0.3)) * 24;
      p.spin = (p.spin ?? 0) + (target - (p.spin ?? 0)) * Math.min(1, u.dt * 4);
      if (p.rotor && u.dt) p.rotor.rotation.x += p.spin * u.dt;
    },
  },
  dronemotor: {
    shows: true, props: {}, needs: [['pos'], ['neg'], ['sig']], state0: () => ({ on: false, throttle: 0 }),
    base: () => [['q', 'pos', 'neg', 10000, 0], ['s', 'sig', 'neg', 100000, 0]],
    live: (p, s) => (s.on && s.throttle > 0.01 ? [['', 'pos', 'neg', 10 / (0.02 + 0.98 * s.throttle), 0]] : []),
    next: (p, s, m) => { const v = m.d('pos', 'neg'), on = v > 3, throttle = on ? clamp(m.d('sig', 'neg') / 5, 0, 1) : 0; return { on, throttle }; },
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.d('pos', 'neg'); r.signal = m.d('sig', 'neg'); r.throttle = p.state.throttle; r.on = p.state.on && p.state.throttle > 0.01; r.current = Math.abs(r.current); },
    panel: (p, r, u) => u.row('Supply', r.powered ? u.V(r.voltage) : 'Off') + u.row('Signal', u.V(r.signal)) + u.row('Throttle', `${Math.round((r.throttle ?? 0) * 100)}%`) + u.row('Current', u.I(r.current))
      + note('A brushless drone motor with a propeller and its own ESC (electronic speed controller). Connect <b>+</b> and <b>−</b> to a 7 to 17 V battery and send a 0 to 5 V control voltage to <b>SIG</b>. 0 V stops it and 5 V is full throttle. A real ESC uses a short timing pulse; this editor simplifies the signal to a DC voltage.'),
    meter: (p, r, u) => (!r.powered ? noPower : r.on ? [`${Math.round((r.throttle ?? 0) * 100)}% · ${u.I(Math.abs(r.current ?? 0))}`, 'on'] : ['stopped']),
    burn: m => over('volts', Math.abs(m.V('pos') - m.V('neg')), 26) ?? over('amps', Math.abs(m.I('p')), 30),
    pose(p, k, r, u) {
      const target = r?.on && !p.burnt ? (r.throttle ?? 0) * 38 : 0;
      p.spin = (p.spin ?? 0) + (target - (p.spin ?? 0)) * Math.min(1, u.dt * 2);
      if (p.rotor && u.dt) p.rotor.rotation.y += p.spin * u.dt;
    },
  },
  laser: {
    shows: true, needs: [['s'], ['gnd']],
    base: () => [['', 's', 'gnd', 80, 2.2, true]],
    read: (p, r, m) => { r.voltage = m.d('s', 'gnd'); r.on = !p.burnt && Math.abs(r.current) > 0.002 && r.voltage > 1.2; },
    panel: (p, r, u) => u.row('State', r.on ? 'Lasing' : 'Off') + u.row('Voltage across S and −', u.V(r.voltage)) + u.row('Current', u.I(r.current))
      + note('A 650 nm red laser diode with a resistor on the board. Put <b>5 V</b> on the <b>S</b> pin and connect <b>−</b> to GND; the middle pin is not connected on most boards. It draws about 35 mA at 5 V. Never point a real laser at anyone\'s eyes.'),
    meter: (p, r) => (p.burnt ? ['burnt out', 'bad'] : r.on ? ['LASER ON', 'on'] : ['off']),
    burn: m => over('amps', Math.abs(m.I('p')), 0.06),
    init(p) { p.laserMat = p.lensMats[0] ?? null; if (p.laserMat) { p.laserMat.color.set('#7a1616'); p.laserMat.opacity = 1; } },
    pose(p, k, r) { if (!p.laserMat) return; const on = !!r?.on && !p.burnt; p.laserMat.emissive.set('#ff1a1a'); p.laserMat.emissiveIntensity = on ? 3.5 : 0; p.laserMat.color.set(on ? '#ff5a4a' : '#7a1616'); },
  },
  irreceiver: {
    ...powered('vcc', 'gnd', 6), props: { signal: false }, flip: 'signal', needs: [['vcc'], ['gnd'], ['out']], state0: () => ({ on: false, vcc: 5 }),
    base: () => [['', 'vcc', 'gnd', 1e5, 0]],
    live: (p, s) => (s.on ? [['o', 'out', 'gnd', 200, p.props.signal ? 0.05 : s.vcc]] : []),
    next: (p, s, m) => supplyState(s, m, 2.5),
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('out'); r.signal = !!p.props.signal; },
    panel: (p, r, u) => u.toggle('signal', 'Remote signal', 'Receiving', 'Idle') + u.supply(r) + u.row('OUT', !r.powered ? '-' : r.signal ? 'LOW' : 'HIGH') + u.row('Output voltage', u.V(r.voltage))
      + note('A 38 kHz infrared receiver, like the one in a TV. Its <b>OUT</b> stays HIGH and goes LOW while it hears a remote. Here, click the part or use the button to simulate pressing a remote button.'),
    meter: (p, r) => (!r.powered ? noPower : r.signal ? ['signal - LOW', 'on'] : ['idle - HIGH']),
  },
  adxl335: {
    ...powered('vcc', 'gnd', 6), props: { ax: 0, ay: 0, az: 1 }, needs: [['vcc'], ['gnd'], ['x', 'y', 'z']], state0: () => ({ on: false, vcc: 5 }),
    base: () => [['', 'vcc', 'gnd', 1e5, 0]],
    live: (p, s) => {
      if (!s.on) return [];
      const g = k => clamp(num(p.props[k], k === 'az' ? 1 : 0), -1, 1), out = gv => clamp(1.65 + 0.33 * gv, 0.05, 3.25);
      return [['x', 'ax'], ['y', 'ay'], ['z', 'az']].map(([pin, prop]) => [pin, pin, 'gnd', 200, out(g(prop))]);
    },
    next: (p, s, m) => supplyState(s, m, 2.8),
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('vcc'); r.x = m.v('x'); r.y = m.v('y'); r.z = m.v('z'); },
    panel: (p, r, u) => u.slider('ax', 'X acceleration', ' g', -1, 1, num(p.props.ax, 0), 0.05) + u.slider('ay', 'Y acceleration', ' g', -1, 1, num(p.props.ay, 0), 0.05) + u.slider('az', 'Z acceleration', ' g', -1, 1, num(p.props.az, 1), 0.05) + u.supply(r)
      + u.row('X output', u.V(r.x)) + u.row('Y output', u.V(r.y)) + u.row('Z output', u.V(r.z))
      + note('Three analog outputs, one for each axis. At 0 g each sits at about 1.65 V and moves about 0.33 V for every g. Flat on the table, Z reads +1 g. Put the GY-61 on a 3.3 V Arduino and use analogRead.'),
    meter: (p, r) => (r.powered ? [`X ${num(p.props.ax, 0).toFixed(1)} Y ${num(p.props.ay, 0).toFixed(1)} Z ${num(p.props.az, 1).toFixed(1)} g`, 'on'] : noPower),
  },

  // ---------------------------------------------------------------- switches
  tilt: {
    props: { tilted: false }, flip: 'tilted',
    base: p => (p.props.tilted ? [] : [['', 'p1', 'p2', 0.05, 0]]),
    read: (p, r, m) => { r.voltage = m.d('p1', 'p2'); r.closed = !p.props.tilted; },
    panel: (p, r, u) => u.toggle('tilted', 'Position', 'Tilted', 'Upright') + u.row('State', p.props.tilted ? 'Open' : 'Closed') + u.row('Current', u.I(Math.abs(r.current ?? 0)))
      + note('A small ball inside joins the two legs while it stands <b>upright</b>. Tilt it and the ball rolls away, which opens the circuit.'),
    meter: p => (p.props.tilted ? ['tilted · open'] : ['upright · closed', 'on']),
    pose: (p, k) => { const c = p.moving?.can; if (c) c.rotation.z += ((p.props.tilted ? -0.9 : 0) - c.rotation.z) * k; },
  },
  reed: {
    props: { magnet: false }, flip: 'magnet',
    base: p => (p.props.magnet ? [['', 'p1', 'p2', 0.1, 0]] : []),
    read: (p, r, m) => { r.voltage = m.d('p1', 'p2'); r.closed = !!p.props.magnet; },
    panel: (p, r, u) => u.toggle('magnet', 'Magnet', 'Magnet near', 'Magnet away') + u.row('State', p.props.magnet ? 'Closed' : 'Open') + u.row('Current', u.I(Math.abs(r.current ?? 0)))
      + note('Two thin metal strips in a glass tube. A <b>magnet</b> pulls them together and closes the circuit. Used in door and window alarms.'),
    meter: p => (p.props.magnet ? ['magnet · closed', 'on'] : ['open']),
    burn: m => over('amps', Math.abs(m.I('p')), 1),
    pose: (p, k) => { const c = p.moving?.magnet; if (c) c.position.z += ((p.props.magnet ? -1.5 : -3.6) - c.position.z) * k; },
  },
  limit: {
    props: { pressed: false }, press: 'pressed', needs: [['com'], ['no', 'nc']],
    base: p => [['', 'com', p.props.pressed ? 'no' : 'nc', 0.02, 0]],
    read: (p, r) => { r.pressed = !!p.props.pressed; },
    panel: (p, r, u) => u.toggle('pressed', 'Lever', 'Pressed', 'Released') + u.row('COM is joined to', p.props.pressed ? 'NO' : 'NC') + u.row('Current', u.I(Math.abs(r.current ?? 0)))
      + note('A switch that machines press. At rest <b>COM</b> is joined to <b>NC</b>. When something pushes the lever, COM moves to <b>NO</b>.'),
    meter: p => (p.props.pressed ? ['pressed · NO', 'on'] : ['released · NC']),
    burn: m => over('amps', Math.abs(m.I('p')), 8),
    pose: (p, k) => { const c = p.moving?.flap; if (c) c.rotation.z += ((p.props.pressed ? -0.1 : 0) - c.rotation.z) * k; },
  },

  // ---------------------------------------------------------------- transistors and chips
  tip120: {
    needs: [['b'], ['c'], ['e']], state0: () => ({ on: false }),
    base: () => [['b', 'b', 'e', 5, 1.3, true]],
    live: (p, s) => (s.on ? [['', 'c', 'e', 0.4, 0.7, true]] : []),
    next: (p, s, m) => ({ on: m.i('b') > 1e-4 }),
    read: (p, r, m) => { r.on = p.state.on; r.voltage = m.d('c', 'e'); r.ib = m.i('b'); },
    panel: (p, r, u) => u.row('State', r.on ? 'On' : 'Off') + u.row('Base current', u.I(r.ib)) + u.row('Collector current', u.I(r.current)) + u.row('Collector to emitter', u.V(r.voltage))
      + note('Two transistors in one case, so a tiny base current can switch up to 5 A. It turns on at about 1.3 V and uses up about 0.7 V. Put <b>1 kΩ</b> in front of the base.'),
    meter: (p, r, u) => (r.on ? [`ON · ${u.I(r.current)}`, 'on'] : ['off']),
    burn: m => over('amps', Math.abs(m.I('p')), 5) ?? over('amps', m.I('z', '_b'), 0.2),
  },
  optocoupler: {
    needs: [['1'], ['2'], ['3'], ['4']], state0: () => ({ on: false }),
    names: { 1: 'Anode (+)', 2: 'Cathode (−)', 3: 'Emitter', 4: 'Collector' },
    base: () => [['l', '1', '2', 15, 1.1, true]],
    live: (p, s) => (s.on ? [['', '4', '3', 10, 0.1, true]] : []),
    next: (p, s, m) => ({ on: m.i('l') > 5e-4 }),
    read: (p, r, m) => { r.on = p.state.on; r.led = m.i('l'); r.voltage = m.d('4', '3'); },
    panel: (p, r, u) => u.row('State', r.on ? 'On' : 'Off') + u.row('LED current (pins 1–2)', u.I(r.led)) + u.row('Output current (pins 4–3)', u.I(r.current))
      + note('An LED and a light sensor in one case. The LED switches the other side <b>with light</b>, so the two circuits never touch. The LED needs its own resistor.'),
    meter: (p, r, u) => (r.on ? [`ON · ${u.I(r.current)}`, 'on'] : ['off']),
    burn: m => over('amps', m.I('z', '_l'), 0.06) ?? over('amps', Math.abs(m.I('p')), 0.1),
  },
  uln2003: {
    gnd: '8', needs: [['8'], ['1', '2', '3', '4', '5', '6', '7'], ['10', '11', '12', '13', '14', '15', '16']], state0: () => ({ outs: 0 }),
    names: { ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7].flatMap(k => [[k, `IN${k} (input ${k})`], [17 - k, `OUT${k} (output ${k})`]])), 8: 'GND', 9: 'COM (+ of the motor)' },
    base: () => [1, 2, 3, 4, 5, 6, 7].flatMap(k => [[`i${k}`, String(k), '8', 2700, 1.2, true], [`k${k}`, String(17 - k), '9', 2, 0.9, true]]),
    live: (p, s) => [1, 2, 3, 4, 5, 6, 7].filter(k => s.outs >> (k - 1) & 1).map(k => [`o${k}`, String(17 - k), '8', 1.5, 0.8, true]),
    next: (p, s, m) => ({ outs: [1, 2, 3, 4, 5, 6, 7].reduce((a, k) => a | (m.i(`i${k}`) > 3e-4 ? 1 << (k - 1) : 0), 0) }),
    read: (p, r, m) => { r.outs = [1, 2, 3, 4, 5, 6, 7].filter(k => p.state.outs >> (k - 1) & 1); r.on = r.outs.length > 0; r.current = r.outs.reduce((a, k) => a + m.i(`o${k}`), 0); },
    panel: (p, r, u) => u.row('Outputs on', r.outs?.join(' ') || 'none') + u.row('Total current', u.I(r.current))
      + note('Seven switches for motors, relays and lamps. Make an <b>input HIGH</b> and the output across from it pulls to GND. Wire <b>COM</b> to the + of the motor. Made for stepper motors.'),
    meter: (p, r, u) => (r.on ? [`OUT ${r.outs.join(' ')} · ${u.I(r.current)}`, 'on'] : ['all off']),
    burn: m => over('amps', Math.max(0, ...[1, 2, 3, 4, 5, 6, 7].map(k => Math.abs(m.I('z', `_o${k}`)))), 0.6) ?? over('volts', Math.max(...[1, 2, 3, 4, 5, 6, 7].map(k => m.V(String(k)) - m.V('8'))), 30),
  },
  shift595: {
    ...powered('16', '8', 7), needs: [['16'], ['8'], ['14'], ['11'], ['12'], ['10']], state0: () => ({ on: false, vcc: 5, open: false }),
    names: { 1: 'QB (output)', 2: 'QC (output)', 3: 'QD (output)', 4: 'QE (output)', 5: 'QF (output)', 6: 'QG (output)', 7: 'QH (output)', 8: 'GND', 9: 'QH′ (to the next chip)', 10: 'SRCLR (clear, active low)', 11: 'SRCLK (clock)', 12: 'RCLK (latch)', 13: 'OE (output enable, active low)', 14: 'SER (data)', 15: 'QA (output)', 16: 'VCC (+5 V)' },
    base: () => [['', '16', '8', 8000, 0], ...['10', '11', '12', '13', '14'].map(x => [`u${x}`, x, '8', R_PULL, 0])],
    live(p, s) {
      if (!s.on) return [];
      const reg = p.mem?.reg ?? 0, latch = p.mem?.latch ?? 0, out = (pin, hi) => [`q${pin}`, pin, '8', R_OUT, hi ? s.vcc : 0];
      return [...(s.open ? [] : Q595.map((pin, k) => out(pin, latch >> k & 1))), out('9', reg >> 7 & 1)];
    },
    next: (p, s, m) => { const n = supplyState(s, m, 2, '16'); return { ...n, open: n.on && m.v('13') > n.vcc / 2 }; },
    /** after the circuit has settled: did a clock go up? Says whether it now remembers something else */
    clock(p, m) {
      const vcc = m.v('16');
      if (vcc < 2) { const had = !!p.mem?.reg || !!p.mem?.latch; p.mem = null; return had; }
      const hi = pin => m.v(pin) > vcc / 2, was = p.mem, clk = hi('11'), rclk = hi('12');
      let reg = was?.reg ?? 0, latch = was?.latch ?? 0;
      if (was && rclk && !was.rclk) latch = reg;                              // with both clocks at once, it keeps what was there before the shift
      if (was && clk && !was.clk) reg = (reg << 1 | (hi('14') ? 1 : 0)) & 255;
      if (!hi('10')) reg = 0;
      p.mem = { reg, latch, clk, rclk };
      return reg !== (was?.reg ?? 0) || latch !== (was?.latch ?? 0);
    },
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('16'); r.reg = p.mem?.reg ?? 0; r.latch = p.mem?.latch ?? 0; r.open = p.state.open; r.held = m.v('10') < r.voltage / 2; },
    panel: (p, r, u) => u.row('Supply', r.powered ? u.V(r.voltage) : 'Off') + u.row('Outputs QH … QA', !r.powered ? '—' : r.open ? 'switched off' : bits(r.latch)) + u.row('Shifted in, not shown yet', r.powered ? bits(r.reg) : '—')
      + (r.powered && r.held ? note('<b>Pin 10 (clear) is LOW</b>, so the chip keeps forgetting. Wire it to 5 V.') : '')
      + note('Turns 3 board pins into 8 outputs. Each clock pulse shifts in one bit from <b>SER</b>, and a pulse on the latch shows all 8. In a sketch use <code>shiftOut</code>.'),
    meter: (p, r) => (r.powered ? [r.open ? 'outputs off' : bits(r.latch), 'on'] : noPower),
  },
  lm393: {
    gnd: '4', power: ['8', '4'], fed: ['8', '4', 32], needs: [['8'], ['4']], state0: () => ({ on: false, low1: false, low2: false }),
    base: () => [['', '8', '4', 1000, 0]],
    live: (p, s) => {
      if (!s.on) return [];
      return [...(s.low1 ? [['o1', '1', '4', 40, 0.1]] : []), ...(s.low2 ? [['o2', '7', '4', 40, 0.1]] : [])];
    },
    next: (p, s, m) => {
      const vcc = m.v('8'), on = vcc > 2;
      if (!on) return { on: false, low1: false, low2: false };
      return { on, low1: !(m.v('3') > m.v('2')), low2: !(m.v('5') > m.v('6')) };
    },
    read: (p, r, m) => {
      r.powered = p.state.on; r.vcc = m.v('8'); r.in1p = m.v('3'); r.in1n = m.v('2'); r.out1 = m.v('1');
      r.in2p = m.v('5'); r.in2n = m.v('6'); r.out2 = m.v('7'); r.low1 = !!p.state.low1; r.low2 = !!p.state.low2;
    },
    panel: (p, r, u) => u.row('Supply (pin 8)', r.powered ? u.V(r.vcc) : 'Off') + u.row('Comparator 1', `${r.low1 ? 'OUT1 LOW' : 'OUT1 open'} · + ${u.V(r.in1p)} / − ${u.V(r.in1n)}`)
      + u.row('Comparator 2', `${r.low2 ? 'OUT2 LOW' : 'OUT2 open'} · + ${u.V(r.in2p)} / − ${u.V(r.in2n)}`)
      + note('Two comparators with <b>open-collector outputs</b>. Each output goes LOW when its + input is below its − input, and is left open (high impedance) when + is above −. Add a <b>10 kΩ pull-up resistor</b> from OUT1 or OUT2 to +5 V so it can go HIGH. Pins: 1 OUT1, 2 IN1−, 3 IN1+, 4 GND, 5 IN2+, 6 IN2−, 7 OUT2, 8 VCC.'),
    meter: (p, r) => (r.powered ? [`1:${r.low1 ? 'LOW' : 'open'} 2:${r.low2 ? 'LOW' : 'open'}`, 'on'] : noPower),
  },
  counter4017: {
    ...powered('16', '8', 18), needs: [['16'], ['8'], ['14'], ['13'], ['15']], state0: () => ({ on: false, vcc: 5 }),
    names: { ...Object.fromEntries(Q4017.map((pin, k) => [pin, `Q${k} (output)`])), 8: 'GND', 12: 'CO (carry out)', 13: 'EN (stop counting when HIGH)', 14: 'CLK (clock)', 15: 'RESET (back to 0 when HIGH)', 16: 'VDD (+)' },
    base: () => [['', '16', '8', 20000, 0], ...['13', '14', '15'].map(x => [`u${x}`, x, '8', R_PULL, 0])],
    live(p, s) {
      if (!s.on) return [];
      const n = p.mem?.n ?? 0;
      return [...Q4017.map((pin, k) => [`q${pin}`, pin, '8', 300, k === n ? s.vcc : 0]), ['q12', '12', '8', 300, n < 5 ? s.vcc : 0]];
    },
    next: (p, s, m) => supplyState(s, m, 3, '16'),
    clock(p, m) {
      const vcc = m.v('16');
      if (vcc < 3) { const had = !!p.mem?.n; p.mem = null; return had; }
      const hi = pin => m.v(pin) > vcc / 2, was = p.mem, clk = hi('14') && !hi('13');
      let n = was?.n ?? 0;
      if (was && clk && !was.clk) n = (n + 1) % 10;
      if (hi('15')) n = 0;
      p.mem = { n, clk };
      return n !== (was?.n ?? 0);
    },
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('16'); r.n = p.mem?.n ?? 0; },
    panel: (p, r, u) => u.row('Supply', r.powered ? u.V(r.voltage) : 'Off') + u.row('Output that is HIGH', r.powered ? `Q${r.n}` : '—')
      + note('Ten outputs, and only one is HIGH at a time. Every pulse on <b>CLK</b> moves to the next one. Wire <b>EN</b> and <b>RESET</b> to GND to let it run, or an output to RESET to count shorter.'),
    meter: (p, r) => (r.powered ? [`Q${r.n}`, 'on'] : noPower),
  },

  // ---------------------------------------------------------------- outputs
  speaker: {
    shows: true,
    base: () => [['', 'pos', 'neg', 8, 0]],
    read(p, r, m, u) {
      r.voltage = m.d('pos', 'neg'); r.hz = u.hz(p);
      if (Math.abs(r.current) > 0.004) p.heard = performance.now();
      r.on = r.hz > 0 && performance.now() - (p.heard ?? -1e9) < 250; r.still = !r.on && Math.abs(r.current) > 0.004;
    },
    panel: (p, r, u) => u.row('State', r.on ? 'Playing' : r.still ? 'Steady current, no sound' : 'Silent') + (r.on ? u.row('Pitch', `${Math.round(r.hz)} Hz`) : '') + u.row('Current', u.I(r.current))
      + note('A speaker only makes sound when its current <b>changes</b>. Use <code>tone</code> in a sketch, or a 555 timer. A battery alone only makes it click. A 100 Ω resistor in series protects it and the board.'),
    meter: (p, r) => (r.on ? [`♪ ${Math.round(r.hz)} Hz`, 'on'] : r.still ? ['steady, no sound'] : ['silent']),
    burn: m => over('watts', Math.abs(m.I('p') * (m.V('pos') - m.V('neg'))), 4),
  },
  fan: load({ ohms: 42, on: 0.04, max: 13, oneWay: true, words: ['Spinning', 'Stopped', 'spinning', 'stopped'],
    text: 'A 5 V fan like the ones that cool computers. It only spins one way: <b>red</b> to + and <b>black</b> to −. Switch it from a board with a transistor.',
    pose(p, k, r, u) { const to = r?.on ? Math.min(1, r.current / 0.12) * 26 : 0; p.spin = (p.spin ?? 0) + (to - (p.spin ?? 0)) * Math.min(1, u.dt * 2.5); if (p.rotor) p.rotor.rotation.y += p.spin * u.dt; } }),
  pump: load({ ohms: 25, on: 0.06, max: 10, oneWay: true, words: ['Pumping', 'Stopped', 'pumping', 'stopped'],
    text: 'A small motor that pushes water through a tube. It runs on 3 to 6 V. It needs far more current than a board pin can give, so use a transistor or a relay.',
    pose(p, k, r, u) { p.shake = r?.on ? (p.shake ?? 0) + u.dt * 60 : 0; p.model.position.x = (p.restX ??= p.model.position.x) + (r?.on ? Math.sin(p.shake) * 0.025 : 0); } }),

  // ---------------------------------------------------------------- meters
  voltmeter: {
    base: () => [['', 'pos', 'neg', 1e6, 0]], screen: true,
    read: (p, r, m) => { r.voltage = m.d('pos', 'neg'); r.shown = r.voltage; },
    panel: (p, r, u) => u.row('Reading', u.V(r.voltage)) + note('Shows the voltage between its two leads. Put it <b>across</b> a part, next to it, not in the path of the current. It hardly takes any current.'),
    meter: (p, r, u) => [u.V(r.voltage), 'on'],
    draw: (g, p, r) => digits(g, r?.voltage ?? 0, 'V', '#ff5148', '#1b0505'),
  },
  ammeter: {
    base: () => [['', 'pos', 'neg', 0.01, 0]], screen: true,
    panel: (p, r, u) => u.row('Reading', u.I(r.current)) + note('Shows the current that flows through it. Put it <b>in the path</b> of the current, in series. Straight across a battery it is a short circuit.'),
    meter: (p, r, u) => [u.I(r.current), 'on'],
    burn: m => over('amps', Math.abs(m.I('p')), 20),
    draw: (g, p, r) => { const a = r?.current ?? 0, milli = Math.abs(a) < 1; digits(g, milli ? a * 1000 : a, milli ? 'mA' : 'A', '#5cb8ff', '#03101c'); },
  },
  // ---------------------------------------------------------------- 200-part catalogue: sensors
  sht31: i2cSensor({
    props: { temp: 24, humidity: 45 }, min: 2.4,
    fill: (p, r) => { r.temp = clamp(num(p.props.temp, 24), -40, 125); r.humidity = clamp(num(p.props.humidity, 45), 0, 100); },
    panel: (p, r, u) => u.slider('temp', 'Temperature', ' °C', -40, 125, num(p.props.temp, 24), 0.5) + u.slider('humidity', 'Humidity', ' %', 0, 100, num(p.props.humidity, 45)) + u.supply(r)
      + u.row('Reading', `${(r.temp ?? 0).toFixed(1)} °C · ${Math.round(r.humidity ?? 0)} %`) + note('A digital temperature and humidity sensor. It talks I2C to the board and is accurate to about ±0.3 °C and ±2 % RH. Sketches in this editor cannot talk to it; with a real one, use the Adafruit SHT31 library.'),
    meter: (p, r) => [`${(r.temp ?? 0).toFixed(1)} °C · ${Math.round(r.humidity ?? 0)}%`, 'on'],
  }),
  bh1750: i2cSensor({
    props: { lux: 500 }, min: 2.4,
    fill: (p, r) => { r.lux = clamp(Math.round(num(p.props.lux, 500)), 0, 65535); },
    panel: (p, r, u) => u.slider('lux', 'Light', ' lx', 0, 10000, clamp(num(p.props.lux, 500), 0, 10000), 10) + u.supply(r)
      + u.row('Reading', `${r.lux ?? 0} lx`) + note('Measures ambient light from moonlight (about 1 lx) to bright sunlight (over 10 000 lx). ADDR chooses the I2C address: leave it empty for 0x23.'),
    meter: (p, r) => [`${r.lux ?? 0} lx`, 'on'],
  }),
  vl53l0x: i2cSensor({
    props: { distance: 500 }, min: 2.7,
    fill: (p, r) => { r.distance = clamp(Math.round(num(p.props.distance, 500)), 30, 2000); },
    panel: (p, r, u) => u.slider('distance', 'Distance', ' mm', 30, 2000, clamp(num(p.props.distance, 500), 30, 2000), 10) + u.supply(r)
      + u.row('Distance', `${r.distance ?? 0} mm`) + note('Times a tiny infrared laser pulse to measure distance from 30 mm to about 2 m. It works in the dark and needs a clear view in front of its two lenses. XSHUT and GPIO can stay empty.'),
    meter: (p, r) => [`${r.distance ?? 0} mm`, 'on'],
  }),
  max30102: i2cSensor({
    props: { bpm: 72, spo2: 98, finger: true }, min: 2.7,
    fill: (p, r) => { r.bpm = clamp(Math.round(num(p.props.bpm, 72)), 30, 220); r.spo2 = clamp(Math.round(num(p.props.spo2, 98)), 70, 100); r.finger = p.props.finger !== false; },
    panel: (p, r, u) => u.toggle('finger', 'Finger on sensor', 'Finger on window', 'Nothing on window') + (r.finger ? u.slider('bpm', 'Heart rate', ' BPM', 30, 220, num(p.props.bpm, 72)) + u.slider('spo2', 'Blood oxygen', ' %', 70, 100, num(p.props.spo2, 98)) : '')
      + u.supply(r) + u.row('Reading', r.finger ? `${r.bpm} BPM · SpO2 ${r.spo2}%` : 'no finger') + note('Shines red and infrared light into a fingertip and measures the reflected pulses. Put a finger on the black glass window. It is a project sensor, not a medical device.'),
    meter: (p, r) => (r.finger ? [`${r.bpm} BPM · ${r.spo2}%`, 'on'] : ['no finger']),
  }),
  mlx90614: i2cSensor({
    props: { object: 25, ambient: 23 }, min: 2.7,
    fill: (p, r) => { r.object = clamp(num(p.props.object, 25), -70, 380); r.ambient = clamp(num(p.props.ambient, 23), -40, 125); },
    panel: (p, r, u) => u.slider('object', 'Object temperature', ' °C', -70, 380, num(p.props.object, 25), 0.5) + u.slider('ambient', 'Ambient temperature', ' °C', -40, 125, num(p.props.ambient, 23), 0.5) + u.supply(r)
      + u.row('Object', `${(r.object ?? 0).toFixed(1)} °C`) + u.row('Sensor body', `${(r.ambient ?? 0).toFixed(1)} °C`) + note('A non-contact infrared thermometer. Point the metal can at a surface and it reads the object temperature from -70 to 380 °C over I2C.'),
    meter: (p, r) => [`${(r.object ?? 0).toFixed(1)} °C`, 'on'],
  }),
  sgp30: i2cSensor({
    props: { eco2: 400, tvoc: 0 }, min: 1.8,
    fill: (p, r) => { r.eco2 = clamp(Math.round(num(p.props.eco2, 400)), 400, 60000); r.tvoc = clamp(Math.round(num(p.props.tvoc, 0)), 0, 60000); },
    panel: (p, r, u) => u.slider('eco2', 'Equivalent CO2', ' ppm', 400, 5000, clamp(num(p.props.eco2, 400), 400, 5000), 10) + u.slider('tvoc', 'TVOC', ' ppb', 0, 2000, clamp(num(p.props.tvoc, 0), 0, 2000), 5) + u.supply(r)
      + u.row('eCO2', `${r.eco2 ?? 0} ppm`) + u.row('TVOC', `${r.tvoc ?? 0} ppb`) + note('Estimates volatile organic compounds and equivalent CO2 from a tiny metal-oxide sensor. It needs fresh air and a short warm-up before readings settle.'),
    meter: (p, r) => [`${r.eco2 ?? 0} ppm · ${r.tvoc ?? 0} ppb`, 'on'],
  }),
  hmc5883l: i2cSensor({
    props: { heading: 0 }, min: 2.5,
    fill: (p, r) => { r.heading = ((num(p.props.heading, 0) % 360) + 360) % 360; r.x = Math.cos(r.heading * Math.PI / 180) * 0.5; r.y = Math.sin(r.heading * Math.PI / 180) * 0.5; },
    panel: (p, r, u) => u.slider('heading', 'Heading', '°', 0, 359, clamp(num(p.props.heading, 0), 0, 359), 1) + u.supply(r)
      + u.row('Heading', `${Math.round(r.heading ?? 0)}°`) + u.row('Field X / Y', `${(r.x ?? 0).toFixed(2)} / ${(r.y ?? 0).toFixed(2)} gauss`) + note('A three-axis magnetometer. It senses the Earth’s magnetic field and gives a compass heading. Keep it away from motors, batteries and magnets.'),
    meter: (p, r) => [`heading ${Math.round(r.heading ?? 0)}°`, 'on'],
  }),
  apds9960: i2cSensor({
    props: { proximity: 0, red: 120, green: 100, blue: 80, gesture: 0 }, min: 2.7,
    fill: (p, r) => {
      r.proximity = clamp(Math.round(num(p.props.proximity, 0)), 0, 255); r.red = clamp(Math.round(num(p.props.red, 120)), 0, 255);
      r.green = clamp(Math.round(num(p.props.green, 100)), 0, 255); r.blue = clamp(Math.round(num(p.props.blue, 80)), 0, 255);
      r.gesture = ['none', 'up', 'down', 'left', 'right'][clamp(Math.round(num(p.props.gesture, 0)), 0, 4)];
    },
    panel: (p, r, u) => u.slider('proximity', 'Proximity', '', 0, 255, num(p.props.proximity, 0)) + u.slider('gesture', 'Gesture', ' (0 none, 1 up, 2 down, 3 left, 4 right)', 0, 4, clamp(Math.round(num(p.props.gesture, 0)), 0, 4))
      + u.slider('red', 'Red', '', 0, 255, num(p.props.red, 120)) + u.slider('green', 'Green', '', 0, 255, num(p.props.green, 100)) + u.slider('blue', 'Blue', '', 0, 255, num(p.props.blue, 80)) + u.supply(r)
      + u.row('Proximity', r.proximity ?? 0) + u.row('Colour', `R ${r.red ?? 0} G ${r.green ?? 0} B ${r.blue ?? 0}`) + u.row('Gesture', r.gesture ?? 'none') + note('Detects nearby objects, RGB colour and simple hand gestures behind its clear window using reflected infrared light.'),
    meter: (p, r) => [`prox ${r.proximity ?? 0} · ${r.gesture ?? 'none'}`, 'on'],
  }),
  mq3: gasSensor({
    label: 'Alcohol', ao: f => 0.08 + 0.82 * f, doAt: 0.45,
    noteText: 'A tin-oxide sensor that responds to alcohol vapour. <b>AO</b> rises from about 0.4 V towards VCC as the vapour level rises, and <b>DO</b> goes LOW above the level set by the trimmer. It needs a warm-up and is only for projects, never for real safety decisions.',
    meterOn: 'ALCOHOL HIGH', meterOff: 'clean',
  }),
  mq7: gasSensor({
    label: 'Carbon monoxide', ao: f => 0.06 + 0.86 * f, doAt: 0.4,
    noteText: 'A tin-oxide sensor that detects carbon monoxide. <b>AO</b> rises from about 0.3 V in clean air towards VCC as CO rises, and <b>DO</b> goes LOW above the trimmer setting. A real MQ-7 heats its sensor in two alternating phases. This is a project sensor, not a life-safety alarm.',
    meterOn: 'CO HIGH', meterOff: 'air ok',
  }),
  uv: analogSensor({
    props: { uv: 0 }, volts: p => 0.1 + 0.09 * clamp(num(p.props.uv, 0), 0, 15), min: 2.7,
    read: (p, r) => { r.uv = clamp(num(p.props.uv, 0), 0, 15); },
    panel: (p, r, u) => u.slider('uv', 'UV index', '', 0, 15, clamp(num(p.props.uv, 0), 0, 15), 0.1) + u.supply(r) + u.row('Output', u.V(r.voltage))
      + u.row('UV index', (r.uv ?? 0).toFixed(1)) + note('A UV photodiode and amplifier. Its output is about 0.1 V in darkness and rises by about 0.09 V for each UV index step. At 5 V it measures up to about UV index 15.'),
    meter: (p, r, u) => [`UV ${(r.uv ?? 0).toFixed(1)} · ${u.V(r.voltage)}`, 'on'],
  }),
  dust: analogSensor({
    pin: 'out', props: { dust: 0 }, volts: p => 0.6 + 3.4 * clamp(num(p.props.dust, 0), 0, 500) / 500, min: 4.5,
    read: (p, r) => { r.dust = clamp(Math.round(num(p.props.dust, 0)), 0, 500); },
    panel: (p, r, u) => u.slider('dust', 'Dust', ' µg/m³', 0, 500, clamp(num(p.props.dust, 0), 0, 500), 5) + u.supply(r) + u.row('Output', u.V(r.voltage))
      + u.row('Dust', `${r.dust ?? 0} µg/m³`) + note('Shines infrared light across an air gap and measures how much is scattered by particles. The output is about 0.6 V in clean air and rises with smoke and dust. A real GP2Y1010 needs a short LED pulse on the LED pin; here the LED wiring can stay empty.'),
    meter: (p, r, u) => [`${r.dust ?? 0} µg/m³ · ${u.V(r.voltage)}`, 'on'],
  }),
  ina219: {
    ...powered('vcc', 'gnd', 6), props: {}, needs: [['vcc'], ['gnd'], ['inp', 'inn']], state0: () => ({ on: false, vcc: 5, amps: 0 }),
    base: () => [['sh', 'inp', 'inn', 0.1, 0], ['', 'vcc', 'gnd', 1e5, 0]], live: () => [],
    next: (p, s, m) => ({ ...supplyState(s, m, 3), amps: m.i('sh') }),
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('vcc'); r.amps = p.state.amps; r.shunt = m.d('inp', 'inn'); r.bus = m.v('inn'); r.power = Math.abs(r.amps * r.bus); },
    panel: (p, r, u) => u.supply(r) + u.row('Shunt current', `${(r.amps ?? 0) >= 0 ? '+' : '-'}${Math.abs(r.amps ?? 0).toFixed(3)} A`) + u.row('Shunt drop', u.V(r.shunt)) + u.row('Load voltage (IN−)', u.V(r.bus)) + u.row('Power', `${(r.power ?? 0).toFixed(2)} W`)
      + note('Measures current on the high side through a 0.1 Ω shunt between <b>IN+</b> and <b>IN−</b>, and reports current, voltage and power over I2C. Put the shunt in series with the load, with IN+ towards the supply, and join the GND of the load to GND here. The load voltage is measured at IN−.'),
    meter: (p, r, u) => (r.powered ? [`${(r.amps ?? 0) >= 0 ? '+' : '-'}${Math.abs(r.amps ?? 0).toFixed(2)} A · ${u.V(r.bus ?? 0)}`, 'on'] : noPower),
    burn: m => over('amps', Math.abs(m.I('z', '_sh')), 3.2),
  },
  voltagesensor: {
    gnd: 'gnd', props: {}, needs: [['vcc'], ['gnd'], ['sig']],
    base: () => [['r1', 'vcc', 'sig', 30000, 0], ['r2', 'sig', 'gnd', 7500, 0], ['g', 'gnd', 'gnd2', 0.01, 0]], live: () => [],
    read: (p, r, m) => { r.vin = m.d('vcc', 'gnd'); r.voltage = m.v('sig'); r.powered = Math.abs(r.vin) > 0.5; },
    panel: (p, r, u) => u.row('Input voltage', u.V(r.vin)) + u.row('Output to analog pin', u.V(r.voltage)) + note('A 30 kΩ and 7.5 kΩ divider. It scales the voltage between VCC and GND down by five: 5 V in gives 1 V out, and 25 V in gives 5 V out. Never put more than 25 V across VCC and GND. GND2 is joined to GND on the board.'),
    meter: (p, r, u) => [u.V(r.vin ?? 0), r.powered ? 'on' : undefined],
    burn: m => over('volts', Math.abs(m.V('vcc') - m.V('gnd')), 30),
  },
  hx711: i2cSensor({
    props: { weight: 0 }, min: 2.7, need: [['vcc'], ['gnd'], ['dt'], ['sck']],
    fill: (p, r) => { r.weight = clamp(num(p.props.weight, 0), 0, 20); },
    panel: (p, r, u) => u.slider('weight', 'Weight on load cell', ' kg', 0, 20, clamp(num(p.props.weight, 0), 0, 20), 0.1) + u.supply(r)
      + u.row('Weight', `${(r.weight ?? 0).toFixed(2)} kg`) + note('A 24-bit amplifier for a strain-gauge load cell. On a real board the load cell wires go to the E+, E−, A+ and A− pads on the other end of the module. The board reads the 24-bit value by pulsing SCK and watching DT.'),
    meter: (p, r) => [`${(r.weight ?? 0).toFixed(2)} kg`, 'on'],
  }),
  soilcap: analogSensor({
    props: { moisture: 0 }, volts: p => 2.6 - 1.4 * pct(p, 'moisture', 0) / 100, min: 3,
    read: (p, r) => { r.moisture = pct(p, 'moisture', 0); },
    panel: (p, r, u) => u.slider('moisture', 'Soil moisture', ' %', 0, 100, pct(p, 'moisture', 0)) + u.supply(r) + u.row('Output', u.V(r.voltage))
      + u.row('Moisture', `${Math.round(r.moisture ?? 0)} %`) + note('Measures soil moisture by capacitance, with no exposed metal to corrode. <b>OUT</b> is about 2.6 V in dry air and falls to about 1.2 V in very wet soil. Keep the electronics above the soil line.'),
    meter: (p, r, u) => [`${Math.round(r.moisture ?? 0)}% · ${u.V(r.voltage)}`, 'on'],
  }),
  waterflow: analogSensor({
    pin: 'sig', props: { flow: 0 }, volts: p => clamp(num(p.props.flow, 0), 0, 30) / 30 * 5, min: 3,
    read: (p, r) => { r.flow = clamp(num(p.props.flow, 0), 0, 30); },
    panel: (p, r, u) => u.slider('flow', 'Water flow', ' L/min', 0, 30, clamp(num(p.props.flow, 0), 0, 30), 0.5) + u.supply(r) + u.row('Output', u.V(r.voltage))
      + u.row('Flow', `${(r.flow ?? 0).toFixed(1)} L/min`) + note('A paddle-wheel flow sensor. In this editor SIG gives a DC voltage from 0 to 5 V for 0 to 30 L/min. A real YF-S201 gives pulses instead: about 7.5 pulses per second for each L/min, counted with an interrupt.'),
    meter: (p, r, u) => [`${(r.flow ?? 0).toFixed(1)} L/min · ${u.V(r.voltage)}`, 'on'],

    pose(p, k, r, u) { if (p.rotor) { const target = r?.powered ? clamp((r.flow ?? 0) / 30, 0, 1) * 24 : 0; p.spin = (p.spin ?? 0) + (target - (p.spin ?? 0)) * Math.min(1, (u?.dt ?? 1) * 3); if (u?.dt) p.rotor.rotation.y += p.spin * u.dt; } },
  }),
  amg8833: i2cSensor({
    props: { hot: 36.5, ambient: 25 }, min: 2.7,
    fill: (p, r) => { r.hot = clamp(num(p.props.hot, 36.5), 0, 80); r.ambient = clamp(num(p.props.ambient, 25), -10, 50); },
    panel: (p, r, u) => u.slider('hot', 'Warmest spot', ' °C', 0, 80, num(p.props.hot, 36.5), 0.5) + u.slider('ambient', 'Background', ' °C', -10, 50, num(p.props.ambient, 25), 0.5) + u.supply(r)
      + u.row('Warmest pixel', `${(r.hot ?? 0).toFixed(1)} °C`) + u.row('Background', `${(r.ambient ?? 0).toFixed(1)} °C`) + note('An 8×8 infrared thermal array. Each of its 64 pixels measures a surface temperature from 0 to 80 °C over I2C, which makes a small heat-map camera.'),
    meter: (p, r) => [`${(r.hot ?? 0).toFixed(1)} °C max`, 'on'],
  }),

  // ---------------------------------------------------------------- 200-part catalogue: passives, diodes and transistors
  varistor: {
    props: {}, base: () => [['', 'p1', 'p2', 1e7, 0]],
    read: (p, r, m) => { r.voltage = m.d('p1', 'p2'); r.current = m.i(''); },
    panel: (p, r, u) => u.row('Voltage', u.V(r.voltage)) + u.row('Current', u.I(Math.abs(r.current ?? 0))) + note('A metal-oxide varistor rated about 470 V. At low voltage it is almost an open circuit, so it has no effect on a 5 V or 12 V circuit. On a real mains input it clamps dangerous spikes.'),
    meter: p => (Math.abs(p.reading?.voltage ?? 0) > 385 ? ['CLAMPING', 'on'] : ['MOV · open']),
  },
  ferritebead: {
    props: {}, base: () => [['', 'p1', 'p2', 0.08, 0]],
    read: (p, r, m) => { r.voltage = m.d('p1', 'p2'); r.current = m.i(''); },
    panel: (p, r, u) => u.row('Resistance at DC', '0.08 Ω') + u.row('Current', u.I(Math.abs(r.current ?? 0))) + u.row('Drop', u.V(Math.abs(r.voltage ?? 0))) + note('A ferrite bead passes DC almost like a wire but blocks high-frequency noise. Wired in series with a supply, it filters out fast interference.'),
    meter: (p, r, u) => [`${u.I(Math.abs(r.current ?? 0))}`, Math.abs(r.current ?? 0) > 0.001 ? 'on' : undefined],
    burn: m => over('amps', Math.abs(m.I('p')), 6),
  },
  tvs: {
    props: {}, needs: [['anode'], ['cathode']],
    base: () => [['f', 'anode', 'cathode', 0.5, 0.7, true], ['r', 'cathode', 'anode', 2, 15, true]], live: () => [],
    read: (p, r, m) => { r.voltage = m.d('anode', 'cathode'); r.on = m.on('f'); r.clamp = m.on('r'); },
    panel: (p, r, u) => u.row('Voltage', u.V(r.voltage)) + u.row('State', r.clamp ? 'Clamping a surge' : r.on ? 'Conducting forwards' : 'Blocking') + note('A 1.5KE15A transient-voltage suppressor. Wired with its banded cathode to + it blocks normally and clamps spikes above about 15 V. Forward it behaves like an ordinary diode (0.7 V).'),
    meter: p => (p.reading?.clamp ? ['CLAMPING', 'on'] : p.reading?.on ? ['forward'] : ['standby']),
    burn: m => over('amps', Math.max(Math.abs(m.I('z', '_f')), Math.abs(m.I('z', '_r'))), 20),
  },
  led1w: {
    shows: true, props: {}, needs: [['anode'], ['cathode']],
    base: () => [['', 'anode', 'cathode', 1.5, 3.1, true]],
    read: (p, r, m) => { r.voltage = m.d('anode', 'cathode'); r.on = !p.burnt && Math.abs(r.current ?? 0) > 0.003; r.bright = clamp(Math.abs(r.current ?? 0) / 0.5, 0, 1); },
    panel: (p, r, u) => u.row('State', r.on ? 'Lit' : 'Off') + u.row('Voltage', u.V(r.voltage)) + u.row('Current', u.I(Math.abs(r.current ?? 0))) + u.row('Brightness', `${Math.round((r.bright ?? 0) * 100)} %`)
      + note('A 1 W white power LED on an aluminium star board. It drops about 3.1 V and needs a constant-current driver or a resistor to keep the current near 300 mA. Without a resistor it draws far too much and burns out.'),
    meter: (p, r, u) => (p.burnt ? ['burnt out', 'bad'] : r.on ? [`${Math.round((r.bright ?? 0) * 100)}% · ${u.I(Math.abs(r.current ?? 0))}`, 'on'] : ['off']),
    burn: m => over('amps', Math.abs(m.I('p')), 1.0),
    pose(p, k, r) { const b = r?.on && !p.burnt ? (r.bright ?? 0) : 0; for (const m of p.lensMats) { m.emissive.set('#fff2cc'); m.emissiveIntensity = b * 2.2; m.color.set(b > 0.05 ? '#fff8e8' : '#e9e4d0'); } },
  },
  bicolorled: {
    shows: true, props: {}, needs: [['r'], ['k'], ['g']],
    base: (p, u) => [['r', 'r', 'k', u.ledOhms, u.ledVolts('red'), true], ['g', 'g', 'k', u.ledOhms, u.ledVolts('green'), true]],
    read: (p, r, m) => { r.redOn = m.on('r') && !p.burnt; r.greenOn = m.on('g') && !p.burnt; r.redI = Math.max(0, m.i('r')); r.greenI = Math.max(0, m.i('g')); r.current = r.redI + r.greenI; r.on = r.redOn || r.greenOn; },
    panel: (p, r, u) => u.row('Colour', r.redOn && r.greenOn ? 'Amber (red + green)' : r.redOn ? 'Red' : r.greenOn ? 'Green' : 'Off') + u.row('Red current', u.I(r.redI ?? 0)) + u.row('Green current', u.I(r.greenI ?? 0))
      + note('Two LEDs in one clear package sharing the middle cathode leg <b>K</b>. Feed <b>R</b> and <b>G</b> through their own resistors to light red, green or both together for amber.'),
    meter: p => (p.reading?.redOn && p.reading?.greenOn ? ['AMBER', 'on'] : p.reading?.redOn ? ['red', 'on'] : p.reading?.greenOn ? ['green', 'on'] : ['off']),
    burn: m => over('amps', Math.max(Math.abs(m.I('z', '_r')), Math.abs(m.I('z', '_g'))), 0.05),
    pose(p, k, r) { const red = r?.redOn ? Math.min(1, (r.redI ?? 0) / 0.012) : 0, green = r?.greenOn ? Math.min(1, (r.greenI ?? 0) / 0.012) : 0; for (const m of p.lensMats) { const a = Math.max(red, green); m.color.setRGB(0.55 + 0.35 * red, 0.55 + 0.35 * green, 0.55 * (1 - Math.max(red, green) * 0.5)); m.emissive.setRGB(red, green, 0); m.emissiveIntensity = a > 0.01 ? 1.8 : 0; } },
  },
  irfz44n: {
    props: {}, needs: [['g'], ['d'], ['s']], state0: () => ({ on: false }),
    base: () => [['gs', 'g', 's', 1e7, 0], ['body', 's', 'd', 0.1, 0.8, true]],
    live: (p, s) => (s.on ? [['', 'd', 's', 0.02, 0]] : []),
    next: (p, s, m) => ({ on: m.d('g', 's') > 2.0 }),
    read: (p, r, m) => { r.on = p.state.on; r.vgs = m.d('g', 's'); r.voltage = m.d('d', 's'); },
    panel: (p, r, u) => u.row('Gate to source', u.V(r.vgs)) + u.row('State', r.on ? 'Conducting (ON)' : 'Blocking (off)') + u.row('Drain current', u.I(Math.abs(r.current ?? 0))) + u.row('Drain to source', u.V(r.voltage))
      + note('An N-channel power MOSFET. When the gate is far enough above the source, drain and source join through about 0.02 Ω. In this editor it switches at about 2 V. A real one only starts to conduct at 2 to 4 V and needs about <b>10 V</b> for full current, so for a 5 V board pin choose a logic-level type, such as the IRLZ44N. It is controlled by voltage, so it needs almost no gate current. Add a 10 kΩ resistor from gate to source to keep it off when the pin floats.'),
    meter: (p, r, u) => (r.on ? [`ON · ${u.I(Math.abs(r.current ?? 0))}`, 'on'] : ['off']),
    burn: m => over('amps', Math.abs(m.I('p')), 50) ?? over('volts', Math.abs(m.V('d') - m.V('s')), 55) ?? over('volts', Math.abs(m.V('g') - m.V('s')), 20),
  },
  irf9540: {
    props: {}, needs: [['g'], ['d'], ['s']], state0: () => ({ on: false }),
    base: () => [['gs', 'g', 's', 1e7, 0], ['body', 'd', 's', 0.1, 0.8, true]],
    live: (p, s) => (s.on ? [['', 's', 'd', 0.04, 0]] : []),
    next: (p, s, m) => ({ on: m.d('g', 's') < -2.0 }),
    read: (p, r, m) => { r.on = p.state.on; r.vgs = m.d('g', 's'); r.voltage = m.d('s', 'd'); r.current = Math.abs(r.current ?? 0); },
    panel: (p, r, u) => u.row('Gate to source', u.V(r.vgs)) + u.row('State', r.on ? 'Conducting (ON)' : 'Blocking (off)') + u.row('Load current', u.I(Math.abs(r.current ?? 0))) + u.row('Source to drain', u.V(r.voltage))
      + note('A P-channel power MOSFET for switching the positive side of a load. Its source goes to the positive supply. Pull the gate well below the source to turn it on. In this editor it switches at about 2 V. A real one only starts to conduct at 2 to 4 V and needs about <b>10 V</b> for full current, so pull the gate down to GND on a 12 V supply; a 10 kΩ resistor from gate to source keeps it off.'),
    meter: (p, r, u) => (r.on ? [`ON · ${u.I(Math.abs(r.current ?? 0))}`, 'on'] : ['off']),
    burn: m => over('amps', Math.abs(m.I('p')), 20) ?? over('volts', Math.abs(m.V('s') - m.V('d')), 100) ?? over('volts', Math.abs(m.V('g') - m.V('s')), 20),
  },
  tip31: {
    shows: false, props: {}, needs: [['b'], ['c'], ['e']], state0: () => ({ on: false }),
    base: () => [['b', 'b', 'e', 10, 0.8, true]],
    live: (p, s) => (s.on ? [['', 'c', 'e', 0.1, 0.2, true]] : []),
    next: (p, s, m) => ({ on: m.i('b') > 2e-4 }),
    read: (p, r, m) => { r.on = p.state.on; r.voltage = m.d('c', 'e'); r.ib = m.i('b'); },
    panel: (p, r, u) => u.row('State', r.on ? 'On' : 'Off') + u.row('Base current', u.I(Math.abs(r.ib ?? 0))) + u.row('Collector current', u.I(Math.abs(r.current ?? 0))) + u.row('Collector to emitter', u.V(r.voltage))
      + note('An NPN power transistor in a TO-220 case. A small base current lets a much larger current flow from collector to emitter. Put a 220 Ω to 1 kΩ resistor between a board pin and the base, and a flyback diode across motor or relay coils.'),
    meter: (p, r, u) => (r.on ? [`ON · ${u.I(Math.abs(r.current ?? 0))}`, 'on'] : ['off']),
    burn: m => over('amps', Math.abs(m.I('p')), 6) ?? over('amps', Math.abs(m.I('z', '_b')), 1),
  },

  // ---------------------------------------------------------------- 200-part catalogue: logic and analog ICs
  lm741: {
    ...powered('7', '4', 36), props: {}, needs: [['7'], ['4']], state0: () => ({ on: false, out: 0 }),
    base: () => [['p', '7', '4', 5000, 0]], live: (p, s) => (s.on ? [['', '6', '4', 50, s.out]] : []),
    next: (p, s, m) => { const vp = m.d('7', '4'), on = vp > 3.5; return on ? { on, ...opamp(s, '', m.d('3', '2'), vp) } : { on, out: 0 }; },
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.d('7', '4'); r.out = m.d('6', '4'); r.diff = m.d('3', '2'); },
    panel: (p, r, u) => u.supply(r) + u.row('Non-inverting − inverting', u.V(r.diff)) + u.row('Output', u.V(r.out)) + note('A single operational amplifier. Its output swings towards whichever input is higher; connect a resistor from output (pin 6) back to IN− (pin 2) to set the gain. Pin 7 is V+ and pin 4 is V− or GND.'),
    meter: (p, r, u) => (r.powered ? [`out ${u.V(r.out ?? 0)}`, 'on'] : noPower),
  },
  lm324: {
    ...powered('4', '11', 36), props: {}, needs: [['4'], ['11']], state0: () => ({ on: false, out1: 0, out2: 0, out3: 0, out4: 0 }),
    base: () => [['p', '4', '11', 5000, 0]],
    live: (p, s) => (s.on ? [['o1', '1', '11', 50, s.out1], ['o2', '7', '11', 50, s.out2], ['o3', '8', '11', 50, s.out3], ['o4', '14', '11', 50, s.out4]] : []),
    next: (p, s, m) => {
      const vp = m.d('4', '11'), on = vp > 3.5;
      if (!on) return { on: false, out1: 0, out2: 0, out3: 0, out4: 0 };
      return { on, ...opamp(s, 1, m.d('3', '2'), vp), ...opamp(s, 2, m.d('5', '6'), vp), ...opamp(s, 3, m.d('10', '9'), vp), ...opamp(s, 4, m.d('12', '13'), vp) };
    },
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.d('4', '11'); r.out = ['1', '7', '8', '14'].map(pin => m.d(pin, '11')); },
    panel: (p, r, u) => u.supply(r) + [1, 2, 3, 4].map(i => u.row(`Amp ${i} output`, u.V((r.out ?? [])[i - 1] ?? 0))).join('') + note('Four independent operational amplifiers in one 14-pin chip. Power is pin 4 = V+ and pin 11 = GND. The amplifiers are pins 1/2/3, 7/6/5, 8/9/10 and 14/13/12 for output, IN− and IN+. Add negative feedback from each output to its IN−.'),
    meter: (p, r, u) => (r.powered ? [`out1 ${u.V(r.out?.[0] ?? 0)}`, 'on'] : noPower),
  },
  lm386: {
    ...powered('6', '4', 15), props: {}, needs: [['6'], ['4']], state0: () => ({ on: false, out: 0 }),
    base: () => [['p', '6', '4', 10000, 0]], live: (p, s) => (s.on ? [['', '5', '4', 12, s.out]] : []),
    next: (p, s, m) => { const vp = m.d('6', '4'), on = vp > 3; return { on, out: on ? clamp(vp / 2 + 20 * m.d('3', '2'), 0, vp) : 0 }; },
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.d('6', '4'); r.out = m.d('5', '4'); r.diff = m.d('3', '2'); },
    panel: (p, r, u) => u.supply(r) + u.row('Input (+ − −)', u.V(r.diff)) + u.row('Output', u.V(r.out)) + note('A low-voltage audio power amplifier. Pin 6 is the supply (4 to 12 V), pin 4 is GND, pin 3 is the input and pin 5 drives a speaker through a 220 µF capacitor. With pins 1 and 8 open its gain is about 20.'),
    meter: (p, r, u) => (r.powered ? [`out ${u.V(r.out ?? 0)}`, 'on'] : noPower),
  },
  cd4051: {
    ...powered('16', '8', 18), props: {}, needs: [['16'], ['8'], ['3']], state0: () => ({ on: false, ch: 0, en: false }),
    base: () => [['', '16', '8', 20000, 0]], live: (p, s) => (s.on && s.en ? [['sw', '3', ['13', '14', '15', '12', '1', '5', '2', '4'][s.ch], 70, 0]] : []),
    next: (p, s, m) => {
      const n = supplyState(s, m, 4.5, '16'); if (!n.on) return { ...n, en: false, ch: 0 };
      const en = m.v('6') < n.vcc / 2, ch = (m.v('11') > n.vcc / 2 ? 1 : 0) | (m.v('10') > n.vcc / 2 ? 2 : 0) | (m.v('9') > n.vcc / 2 ? 4 : 0);
      return { ...n, en, ch };
    },
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('16'); r.en = p.state.en; r.ch = p.state.ch; r.common = m.v('3'); },
    panel: (p, r, u) => u.supply(r) + u.row('Enabled', r.en ? 'Yes' : r.powered ? 'No (INH HIGH)' : '-') + u.row('Selected channel', `X${r.ch ?? 0}`) + u.row('Common pin voltage', u.V(r.common)) + note('An 8-to-1 analog multiplexer. Address pins A, B and C (pins 11, 10 and 9) choose which channel X0 to X7 is joined to the common pin 3. Pull INH (pin 6) LOW to enable it; pin 7 (VEE) goes to GND for single-supply signals.'),
    meter: (p, r) => (!r.powered ? noPower : [r.en ? `X${r.ch ?? 0} → common` : 'inhibited', r.en ? 'on' : undefined]),
  },
  hc138: {
    ...powered('16', '8', 6), props: {}, needs: [['16'], ['8']], state0: () => ({ on: false, en: false, sel: 0 }),
    base: () => [['', '16', '8', 20000, 0]],
    live: (p, s) => {
      if (!s.on) return [];
      const pins = ['15', '14', '13', '12', '11', '10', '9', '7'];
      return pins.map((pin, k) => [`y${k}`, pin, '8', 200, s.en && s.sel === k ? 0.05 : s.vcc]);
    },
    next: (p, s, m) => {
      const n = supplyState(s, m, 4.5, '16'); if (!n.on) return { ...n, en: false, sel: 0 };
      const en = m.v('6') > n.vcc / 2 && m.v('4') < n.vcc / 2 && m.v('5') < n.vcc / 2;
      const sel = (m.v('1') > n.vcc / 2 ? 1 : 0) | (m.v('2') > n.vcc / 2 ? 2 : 0) | (m.v('3') > n.vcc / 2 ? 4 : 0);
      return { ...n, en, sel };
    },
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('16'); r.en = p.state.en; r.sel = p.state.sel; r.out = ['15', '14', '13', '12', '11', '10', '9', '7'].map(pin => m.v(pin)); },
    panel: (p, r, u) => u.supply(r) + u.row('Enabled', r.en ? 'Yes' : r.powered ? 'No' : '-') + u.row('Selected output', r.en ? `Y${r.sel} LOW` : 'none') + note('A 3-to-8 decoder. Address inputs A, B and C (pins 1, 2 and 3) choose one output Y0 to Y7 to go LOW. Enable it with E1 (pin 4) and E2 (pin 5) LOW and E3 (pin 6) HIGH. Only the selected output is LOW.'),
    meter: (p, r) => (!r.powered ? noPower : [r.en ? `Y${r.sel ?? 0} active` : 'disabled', r.en ? 'on' : undefined]),
  },
  ads1115: {
    ...powered('vdd', 'gnd', 6), props: { threshold: 2.5 }, needs: [['vdd'], ['gnd']], state0: () => ({ on: false, vcc: 5, alert: false }),
    base: () => [['', 'vdd', 'gnd', 10000, 0], ...['a0', 'a1', 'a2', 'a3'].map(k => [`in${k}`, k, 'gnd', 1e6, 0])],
    live: (p, s) => (s.on ? [['al', 'alrt', 'gnd', 200, s.alert ? 0.05 : s.vcc]] : []),
    next: (p, s, m) => {
      const n = supplyState(s, m, 2, 'vdd'), th = clamp(num(p.props.threshold, 2.5), 0, n.vcc);
      const alert = n.on && ['a0', 'a1', 'a2', 'a3'].some(k => m.v(k) > th);
      return { ...n, alert };
    },
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('vdd'); r.a = ['a0', 'a1', 'a2', 'a3'].map(k => m.v(k)); r.alert = p.state.alert; },
    panel: (p, r, u) => u.slider('threshold', 'Alert threshold', ' V', 0, 5, clamp(num(p.props.threshold, 2.5), 0, 5), 0.05) + u.supply(r)
      + u.row('A0 / A1', `${u.V((r.a ?? [])[0] ?? 0)} / ${u.V((r.a ?? [])[1] ?? 0)}`) + u.row('A2 / A3', `${u.V((r.a ?? [])[2] ?? 0)} / ${u.V((r.a ?? [])[3] ?? 0)}`) + u.row('ALRT', r.alert ? 'LOW - over threshold' : 'HIGH')
      + note('A 16-bit analog-to-digital converter with four single-ended inputs. Feed signals to A0 to A3 and power the board from 5 V. It talks I2C to a board; here the panel shows all four readings and ALRT goes LOW when any input passes the threshold.'),
    meter: (p, r, u) => (r.powered ? [`A0 ${u.V(r.a?.[0] ?? 0)} · A1 ${u.V(r.a?.[1] ?? 0)}`, 'on'] : noPower),
  },
  mcp4725: {
    ...powered('vcc', 'gnd', 6), props: { volts: 2.5 }, needs: [['vcc'], ['gnd'], ['out']], state0: () => ({ on: false, vcc: 5 }),
    base: () => [['', 'vcc', 'gnd', 20000, 0]],
    live: (p, s) => (s.on ? [['o', 'out', 'gnd', 200, clamp(num(p.props.volts, 2.5), 0, s.vcc)]] : []),
    next: (p, s, m) => supplyState(s, m, 2.7),
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('out'); r.vcc = m.v('vcc'); },
    panel: (p, r, u) => u.slider('volts', 'Output voltage', ' V', 0, 5, clamp(num(p.props.volts, 2.5), 0, 5), 0.05) + u.supply(r) + u.row('OUT', u.V(r.voltage)) + note('A 12-bit digital-to-analog converter. A board sends it a number over I2C and it holds a steady voltage from 0 V to VCC on OUT in 4096 steps. Here the slider sets that output voltage. OUT gives only a few milliamps (at most about 25 mA), so drive a motor or lamp through an amplifier or transistor.'),
    meter: (p, r, u) => (r.powered ? [`${u.V(r.voltage ?? 0)} out`, 'on'] : noPower),
  },

  // ---------------------------------------------------------------- 200-part catalogue: displays
  tm1637: {
    ...powered('vcc', 'gnd', 6), props: { value: 1234, colon: false }, needs: [['vcc'], ['gnd']], state0: () => ({ on: false, vcc: 5 }), screen: true,
    base: () => [['', 'vcc', 'gnd', 5000, 0]], live: () => [], next: (p, s, m) => supplyState(s, m, 2.7),
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('vcc'); r.value = clamp(Math.round(num(p.props.value, 1234)), 0, 9999); },
    panel: (p, r, u) => u.slider('value', 'Number to show', '', 0, 9999, clamp(Math.round(num(p.props.value, 1234)), 0, 9999)) + u.toggle('colon', 'Colon', 'On', 'Off') + u.supply(r)
      + u.row('Shown', String(r.value ?? 0).padStart(4, ' ')) + note('A four-digit 7-segment display with a TM1637 driver. On a real module DIO and CLK go to two digital pins and the driver scans all four digits. Here it lights when VCC and GND are powered; use the slider to preview a number.'),
    meter: (p, r) => (r.powered ? [String(r.value ?? 0).padStart(4, ' '), 'on'] : ['display off']),
    draw(g, p, r) {
      g.fillStyle = '#0d0807'; g.fillRect(0, 0, 256, 160);
      const v = clamp(Math.round(num(p.props.value, 1234)), 0, 9999), s = String(v).padStart(4, ' ');
      sevenText(g, s, 16, 24, 44, 112, 10, r?.powered ? '#ff4a3c' : '#2a1412', '#1a0c0a');
      if (p.props.colon && r?.powered) { g.fillStyle = '#ff4a3c'; g.beginPath(); g.arc(248, 58, 6, 0, 7); g.arc(248, 102, 6, 0, 7); g.fill(); }
    },
  },
  max7219seg: {
    ...powered('vcc', 'gnd', 6), props: { value: 12345678 }, needs: [['vcc'], ['gnd']], state0: () => ({ on: false, vcc: 5 }), screen: true,
    base: () => [['', 'vcc', 'gnd', 5000, 0]], live: () => [], next: (p, s, m) => supplyState(s, m, 2.7),
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('vcc'); r.value = clamp(Math.round(num(p.props.value, 12345678)), 0, 99999999); },
    panel: (p, r, u) => u.slider('value', 'Number to show', '', 0, 99999999, clamp(Math.round(num(p.props.value, 12345678)), 0, 99999999), 1) + u.supply(r) + u.row('Shown', String(r.value ?? 0).padStart(8, ' '))
      + note('Eight 7-segment digits driven by one MAX7219 chip. It needs only DIN, CS and CLK from a board. Here it lights with VCC and GND; use the slider to preview a number.'),
    meter: (p, r) => (r.powered ? [String(r.value ?? 0).padStart(8, ' '), 'on'] : ['display off']),
    draw(g, p, r) {
      g.fillStyle = '#0d0807'; g.fillRect(0, 0, 256, 160);
      const v = clamp(Math.round(num(p.props.value, 12345678)), 0, 99999999), s = String(v).padStart(8, ' ');
      sevenText(g, s, 10, 38, 23, 84, 7, r?.powered ? '#ff4a3c' : '#2a1412', '#1a0c0a');
    },
  },

  // ---------------------------------------------------------------- 200-part catalogue: switches, motors, power and communications
  keypad43: {
    props: { key: 1, pressed: false }, needs: [['r1', 'r2', 'r3', 'r4'], ['c1', 'c2', 'c3']],
    base: p => { if (!p.props.pressed) return []; const k = clamp(Math.round(num(p.props.key, 1)), 1, 12) - 1; return [['', `r${Math.floor(k / 3) + 1}`, `c${k % 3 + 1}`, 0.05, 0]]; },
    read: (p, r) => { const k = clamp(Math.round(num(p.props.key, 1)), 1, 12) - 1; r.key = k; r.pressed = !!p.props.pressed; r.on = r.pressed; r.voltage = 0; },
    panel: (p, r, u) => u.toggle('pressed', 'Key', 'Pressed', 'Released') + u.slider('key', 'Which key', ' (1-9, 10=*, 11=0, 12=#)', 1, 12, clamp(Math.round(num(p.props.key, 1)), 1, 12))
      + u.row('Key', `${'123456789*0#'[clamp(Math.round(num(p.props.key, 1)), 1, 12) - 1]}${r.on ? ' is pressed' : ' is released'}`) + u.row('Joins', r.on ? `R${Math.floor((r.key ?? 0) / 3) + 1} to C${(r.key ?? 0) % 3 + 1}` : 'nothing')
      + note('A 4×3 membrane keypad in a telephone layout. Pressing a key joins its row pin to its column pin, so a board can find twelve keys with seven pins by scanning rows and reading columns. Choose a key and press it here.'),
    meter: p => (p.props.pressed ? [`key ${'123456789*0#'[clamp(Math.round(num(p.props.key, 1)), 1, 12) - 1]}`, 'on'] : ['no key']),
  },
  floatswitch: {
    props: { wet: false, nc: false }, flip: 'wet', needs: [['p1'], ['p2']],
    base: p => { const closed = p.props.nc ? !p.props.wet : !!p.props.wet; return closed ? [['', 'p1', 'p2', 0.05, 0]] : []; },
    read: (p, r) => { r.wet = !!p.props.wet; r.nc = !!p.props.nc; r.closed = r.nc ? !r.wet : r.wet; r.on = r.closed; r.voltage = 0; },
    panel: (p, r, u) => u.toggle('wet', 'Float position', 'Wet (raised)', 'Dry (low)') + u.toggle('nc', 'Contact type', 'Normally closed', 'Normally open') + u.row('Contacts', r.closed ? 'Closed (joined)' : 'Open (broken)')
      + note('A float switch on two wires. The floating ring rises with the water and flips the contact. Choose Normally open if it closes when wet, or Normally closed if it opens when wet. Click it to move the float between wet and dry.'),
    meter: p => { const c = p.props.nc ? !p.props.wet : !!p.props.wet; return [c ? `${p.props.wet ? 'WET' : 'dry'} · CLOSED` : 'open', c ? 'on' : undefined]; },

    pose(p, k) { if (p.plunger) { const base = p.plungerBaseY ?? 0; const target = base + (p.props.wet ? 0 : -1.1); p.plunger.position.y += (target - p.plunger.position.y) * Math.min(1, k); } },
  },
  servo360: {
    ...powered('vcc', 'gnd', 7.5), props: {}, needs: [['vcc'], ['gnd'], ['sig']], state0: () => ({ on: false, vcc: 5 }), shows: true,
    base: () => [['p', 'vcc', 'gnd', 250, 0]],
    live: (p, s) => [['s', 'sig', 'gnd', 100000, s.on ? 2.5 : 0]],   // with no signal it rests in the middle: stopped
    next: (p, s, m) => supplyState(s, m, 4),
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.d('vcc', 'gnd'); r.signal = m.d('sig', 'gnd'); r.speed = r.powered ? clamp((r.signal - 2.5) / 2.5, -1, 1) : 0; r.on = r.powered && Math.abs(r.speed) > 0.08; },
    panel: (p, r, u) => u.supply(r) + u.row('Signal', u.V(r.signal)) + u.row('Speed', r.on ? `${Math.round(Math.abs(r.speed) * 100)} % ${r.speed > 0 ? 'one way' : 'the other way'}` : 'stopped') + u.row('Current', u.I(Math.abs(r.current ?? 0)))
      + note('A continuous-rotation servo. About <b>2.5 V</b> on SIG stops it, 0 V spins one way and 5 V spins the other way. A real one expects a 50 Hz PWM pulse; here a DC voltage sets the speed. With nothing on SIG it stands still.'),
    meter: (p, r) => (!r.powered ? noPower : r.on ? [`${r.speed > 0 ? '>>' : '<<'} ${Math.round(Math.abs(r.speed) * 100)}%`, 'on'] : ['stopped']),
    pose(p, k, r, u) { const target = r?.on && !p.burnt ? (r.speed ?? 0) * 28 : 0; p.spin = (p.spin ?? 0) + (target - (p.spin ?? 0)) * Math.min(1, u.dt * 5); if (p.rotor && u.dt) p.rotor.rotation.y += p.spin * u.dt; },
  },
  linearactuator: {
    shows: true, props: {}, needs: [['pos'], ['neg']], base: () => [['', 'pos', 'neg', 8, 0]],
    read: (p, r, m) => { r.voltage = m.d('pos', 'neg'); r.on = Math.abs(r.current ?? 0) > 0.08; r.dir = Math.sign(r.current ?? 0); r.travel = p.travel ?? 0; },
    panel: (p, r, u) => u.row('State', r.on ? (r.dir > 0 ? 'Extending' : 'Retracting') : 'Stopped') + u.row('Travel', `${Math.round((r.travel ?? 0) * 100)} %`) + u.row('Voltage', u.V(r.voltage)) + u.row('Current', u.I(Math.abs(r.current ?? 0)))
      + note('A 12 V DC linear actuator. Positive voltage on + makes the rod extend; swap the leads and it retracts. It takes several amps when it starts, so drive it with a motor driver or relays, never straight from a board pin.'),
    meter: (p, r, u) => (r.on ? [`${r.dir > 0 ? 'extending' : 'retracting'} ${Math.round((r.travel ?? 0) * 100)}%`, 'on'] : [`stopped · ${Math.round((r.travel ?? 0) * 100)}%`]),
    burn: m => over('volts', Math.abs(m.V('pos') - m.V('neg')), 15),
    pose(p, k, r, u) {
      if (r?.on && !p.burnt && u.dt) p.travel = clamp((p.travel ?? 0) + r.dir * u.dt * 0.35, 0, 1);
      if (p.rotor) { if (p.restX == null) p.restX = p.rotor.position.x; p.rotor.position.x = p.restX + (p.travel ?? 0) * 2.4; }
    },
  },
  lipo2s: cell(7.4, 0.12, 8, 'A two-cell lithium-polymer battery pack: <b>7.4 V</b> nominal and 2200 mAh. It is ideal for robot cars and 5 V regulators. Never short a real LiPo, and charge it only with a LiPo balance charger.'),
  lipo3s: cell(11.1, 0.18, 8, 'A three-cell lithium-polymer battery pack: <b>11.1 V</b> nominal and 2200 mAh. It is the usual battery for brushless drone motors and larger robot cars. Never short a real LiPo, and charge it only with a LiPo balance charger.'),
  usbc: cell(5, 0.1, 2.5, 'A USB-C power breakout. It takes <b>5 V</b> from a USB-C charger or power bank and brings it out on the + and − pins. The two 5.1 kΩ resistors on the CC pins tell the charger to supply 5 V.'),
  ams1117: {
    props: {}, needs: [['in'], ['gnd'], ['out']], state0: () => ({ on: false, draw: 0 }),
    live: (p, s) => (s.on ? [['', 'out', 'gnd', 0.08, 3.3], ['in', 'in', 'gnd', 1e5, 0, false, Math.max(0.001, s.draw)]] : [['pass', 'in', 'out', 0.2, 0.7, true]]),
    next: (p, s, m) => {
      const vin = m.d('in', 'gnd'), on = vin > 4.4;
      if (!on) return { on: false, draw: 0 };
      const want = clamp(-m.i(''), 0, 1.0), draw = s.on ? s.draw + (want - s.draw) * 0.7 : want;
      return { on, draw: Math.abs(draw - s.draw) < 2e-4 ? s.draw : draw };
    },
    read: (p, r, m) => { r.vin = m.d('in', 'gnd'); r.voltage = m.d('out', 'gnd'); r.regulated = p.state.on; r.current = p.state.on ? Math.abs(r.current ?? 0) : 0; r.input = p.state.draw; },
    panel: (p, r, u) => u.row('Input', u.V(r.vin)) + u.row('Output', u.V(r.voltage)) + u.row('State', r.regulated ? 'Regulated at 3.3 V' : 'Dropout (input too low)') + u.row('Output current', u.I(r.current)) + u.row('Input current', u.I(r.input))
      + note('An AMS1117 3.3 V low-dropout regulator on a breakout board. It needs about 1.1 V more at IN than it gives at OUT, so 5 V in gives a steady 3.3 V out. It is a linear regulator: it takes as much current as it gives, and the extra voltage turns into heat.'),
    meter: (p, r, u) => (r.regulated ? [`3.3 V · ${u.I(r.current ?? 0)}`, 'on'] : [`dropout ${u.V(r.vin ?? 0)}`, 'bad']),
    burn: m => over('volts', Math.abs(m.V('in') - m.V('gnd')), 15) ?? over('amps', Math.abs(m.I('p')), 1.0),
  },
  eeprom: i2cSensor({
    props: { address: 0, value: 0, locked: false }, min: 1.8,
    fill: (p, r) => { r.address = clamp(Math.round(num(p.props.address, 0)), 0, 255); r.value = clamp(Math.round(num(p.props.value, 0)), 0, 255); r.locked = !!p.props.locked; },
    panel: (p, r, u) => u.slider('address', 'Memory address', '', 0, 255, clamp(Math.round(num(p.props.address, 0)), 0, 255)) + u.slider('value', 'Byte value', '', 0, 255, clamp(Math.round(num(p.props.value, 0)), 0, 255)) + u.toggle('locked', 'Write protect (WP)', 'Protected', 'Writable') + u.supply(r)
      + u.row('Stored byte', `0x${(r.value ?? 0).toString(16).padStart(2, '0').toUpperCase()}`) + note('A 256 Kbit (32 KB) I2C EEPROM. It keeps its bytes when the power is off. WP is write protect: leave it LOW to write, or tie it HIGH to make the memory read-only. Sketches in this editor cannot talk to it; with a real one, use the Wire library to read and write bytes.'),
    meter: (p, r) => [`0x${(r.address ?? 0).toString(16).padStart(2, '0').toUpperCase()} → 0x${(r.value ?? 0).toString(16).padStart(2, '0').toUpperCase()}`, 'on'],
  }),
  canbus: {
    ...powered('vcc', 'gnd', 6), props: { message: false }, needs: [['vcc'], ['gnd'], ['cs', 'so', 'si', 'sck']], state0: () => ({ on: false, vcc: 5 }),
    base: () => [['', 'vcc', 'gnd', 1e5, 0]], live: (p, s) => (s.on ? [['i', 'int', 'gnd', 200, p.props.message ? 0.05 : s.vcc]] : []),
    next: (p, s, m) => supplyState(s, m, 4),
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('vcc'); r.message = !!p.props.message; r.intV = m.v('int'); },
    panel: (p, r, u) => u.toggle('message', 'Receive buffer', 'Message waiting', 'Empty') + u.supply(r) + u.row('INT', !r.powered ? '-' : r.message ? 'LOW - message waiting' : 'HIGH - empty') + note('An MCP2515 CAN controller with a TJA1050 transceiver. It talks SPI to a board and drives the CANH and CANL screw terminals. INT goes LOW while a received message is waiting. On a real bus, put a 120 Ω resistor between CANH and CANL at both ends.'),
    meter: (p, r) => (!r.powered ? noPower : r.message ? ['CAN message waiting', 'on'] : ['CAN idle']),
  },
  pn532: {
    ...powered('vcc', 'gnd', 6), props: { card: false, id: 42 }, needs: [['vcc'], ['gnd']], state0: () => ({ on: false, vcc: 5 }),
    base: () => [['', 'vcc', 'gnd', 1e5, 0]], live: (p, s) => (s.on ? [['i', 'irq', 'gnd', 200, p.props.card ? 0.05 : s.vcc]] : []),
    next: (p, s, m) => supplyState(s, m, 3),
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('vcc'); r.card = !!p.props.card; r.id = clamp(Math.round(num(p.props.id, 42)), 0, 255); r.irqV = m.v('irq'); },
    panel: (p, r, u) => u.toggle('card', 'Card near antenna', 'Card present', 'No card') + (r.card ? u.slider('id', 'Card ID', '', 0, 255, clamp(Math.round(num(p.props.id, 42)), 0, 255)) : '') + u.supply(r)
      + u.row('IRQ', !r.powered ? '-' : r.card ? `LOW - card 0x${(r.id ?? 0).toString(16).padStart(2, '0').toUpperCase()}` : 'HIGH - no card') + note('A 13.56 MHz NFC/RFID reader with a square antenna. It talks I2C and pulls IRQ LOW when a compatible card or phone comes near. Sketches in this editor cannot talk to it; with a real one, use the Adafruit PN532 library.'),
    meter: (p, r) => (!r.powered ? noPower : r.card ? [`card 0x${(r.id ?? 0).toString(16).padStart(2, '0').toUpperCase()}`, 'on'] : ['no card']),
  },
  usbttl: {
    source: { volts: 5, short: 1.5 }, props: {}, needs: [['pos'], ['neg']], state0: () => ({ on: true }),
    base: () => [['', 'pos', 'neg', 0.12, 5]], live: () => [['t', 'txd', 'neg', 1000, 5]], next: () => ({ on: true }),
    panel: (p, r, u) => u.row('USB power', u.V(r.voltage ?? 5)) + u.row('Current', u.I(Math.abs(r.current ?? 0))) + u.row('TXD', 'idle HIGH (5 V)') + u.row('RXD', 'input') + u.row('DTR', 'idle HIGH')
      + note('A CH340G USB-to-TTL serial adapter. It gives your breadboard <b>5 V</b> on VCC from USB and converts USB into UART serial. Connect TXD to the board’s RX pin and RXD to its TX pin. DTR goes LOW when a serial port opens, which can reset an Arduino through a 0.1 µF capacitor.'),
    meter: (p, r, u) => [`5 V · ${u.I(Math.abs(r.current ?? 0))}`, 'on'],
  },


  // ================================================================ 300-part catalogue: connectors, passives, diodes, transistors
  jst2: {
    props: {}, base: () => [['a', 'p1', 'q1', 0.01, 0], ['b', 'p2', 'q2', 0.01, 0]],
    read: (p, r, m) => { r.voltage = m.d('p1', 'q1'); r.current = m.i('a'); },
    panel: (p, r, u) => u.row('Wire 1', 'P1 joined to Q1') + u.row('Wire 2', 'P2 joined to Q2') + u.row('Current', u.I(Math.abs(r.current ?? 0))) + note('A 2-wire JST-XH lead. P1 passes straight to Q1 and P2 to Q2. Use it to connect a LiPo battery or charger to a breadboard circuit.'),
    meter: (p, r, u) => [`JST 2P · ${u.I(Math.abs(r.current ?? 0))}`, Math.abs(r.current ?? 0) > 0.001 ? 'on' : undefined],
  },
  alligator: {
    props: {}, base: () => [['r', 'r1', 'r2', 0.02, 0], ['k', 'k1', 'k2', 0.02, 0]],
    read: (p, r, m) => { r.voltage = m.d('r1', 'r2'); r.current = m.i('r'); },
    panel: (p, r, u) => u.row('Red lead', 'R1 joined to R2') + u.row('Black lead', 'K1 joined to K2') + u.row('Current', u.I(Math.abs(r.current ?? 0))) + note('A pair of clip leads. Each lead is a low-resistance wire between its two ends. Clip them to loose wires, battery posts or component legs.'),
    meter: (p, r, u) => [`clip leads · ${u.I(Math.abs(r.current ?? 0))}`, Math.abs(r.current ?? 0) > 0.001 ? 'on' : undefined],
  },
  fuseholder: {
    props: {}, base: () => [['', 'p1', 'p2', 0.02, 0]],
    read: (p, r, m) => { r.voltage = m.d('p1', 'p2'); r.current = m.i(''); },
    panel: (p, r, u) => u.row('Fuse', '5 A fast glass fuse') + u.row('Current', u.I(Math.abs(r.current ?? 0))) + note('An inline holder for a 5 x 20 mm glass fuse. Put it in series with the positive supply lead. It blows above 5 A to protect the wiring.'),
    meter: (p, r, u) => [`FH 5A · ${u.I(Math.abs(r.current ?? 0))}`, Math.abs(r.current ?? 0) > 0.5 ? 'on' : undefined],
    burn: m => over('amps', Math.abs(m.I('p')), 5),
  },
  powerresistor: {
    props: {}, base: () => [['', 'p1', 'p2', 10, 0]],
    read: (p, r, m) => { r.voltage = m.d('p1', 'p2'); r.current = m.i(''); r.power = Math.abs(r.current * r.voltage); },
    panel: (p, r, u) => u.row('Resistance', '10 Ω') + u.row('Power rating', '5 W') + u.row('Voltage', u.V(r.voltage)) + u.row('Current', u.I(Math.abs(r.current ?? 0))) + u.row('Heat', `${(r.power ?? 0).toFixed(2)} W`) + note('A white 5 W ceramic power resistor. It can safely absorb up to 5 W, about 0.7 A at 10 Ω. In real life it gets very hot.'),
    meter: (p, r, u) => [`10Ω 5W · ${(r.power ?? 0).toFixed(2)} W`, (r.power ?? 0) > 1 ? 'on' : undefined],
    burn: m => over('watts', Math.abs(m.I('p') * (m.V('p1') - m.V('p2'))), 5),
  },
  shunt: {
    props: {}, base: () => [['', 'p1', 'p2', 0.01, 0]],
    read: (p, r, m) => { r.voltage = m.d('p1', 'p2'); r.current = m.i(''); r.power = Math.abs(r.current * r.voltage); },
    panel: (p, r, u) => u.row('Resistance', '0.01 Ω') + u.row('Current', u.I(Math.abs(r.current ?? 0))) + u.row('Voltage drop', u.V(Math.abs(r.voltage ?? 0))) + u.row('Heat', `${(r.power ?? 0).toFixed(2)} W`) + note('A precision 0.01 Ω shunt. Ten amps through it drops only 0.1 V, so it can measure big currents with very little loss.'),
    meter: (p, r, u) => [`shunt · ${u.I(Math.abs(r.current ?? 0))}`, Math.abs(r.current ?? 0) > 0.05 ? 'on' : undefined],
    burn: m => over('watts', Math.abs(m.I('p') * (m.V('p1') - m.V('p2'))), 5),
  },
  ptc: {
    props: {}, state0: () => ({ hot: false }), base: () => [], live: (p, s) => [['', 'p1', 'p2', s.hot ? 200 : 0.15, 0]],
    next: (p, s, m) => ({ hot: s.hot ? Math.abs(m.d('p1', 'p2')) > 1 : Math.abs(m.i('')) > 1 }),
    read: (p, r, m) => { r.voltage = m.d('p1', 'p2'); r.current = m.i(''); r.hot = p.state.hot; },
    panel: (p, r, u) => u.row('State', r.hot ? 'Tripped (hot), about 200 Ω' : 'Normal, 0.15 Ω') + u.row('Hold current', '0.5 A') + u.row('Trip current', '1 A') + u.row('Current', u.I(Math.abs(r.current ?? 0))) + note('A resettable polyfuse. Normally 0.15 Ω. Above about 1 A it heats up and its resistance jumps, so only a small current still flows. Take the power or the short away and it cools down and works again.'),
    meter: (p, r, u) => (r.hot ? ['tripped', 'bad'] : [`PTC · ${u.I(Math.abs(r.current ?? 0))}`, Math.abs(r.current ?? 0) > 0.2 ? 'on' : undefined]),
    burn: m => over('volts', Math.abs(m.V('p1') - m.V('p2')), 30),
  },
  resnet: {
    props: {}, base: () => [1, 2, 3, 4, 5, 6, 7, 8].map(k => [`r${k}`, String(k), '9', 10000, 0]),
    read: (p, r, m) => { r.voltage = m.d('1', '9'); },
    panel: (p, r, u) => u.row('Resistors', '8 x 10 kΩ to pin 9') + u.row('Pin 1 to pin 9', u.R(10000)) + note('A 9-pin bussed resistor network. Pin 9 is the common end and each of pins 1-8 has its own 10 kΩ resistor to it. Great for pull-ups or pull-downs on a data bus.'),
    meter: () => ['8x 10k'],
  },
  crystal32: {
    props: {}, base: () => [['', 'p1', 'p2', 1e9, 0]],
    read: (p, r, m) => { r.voltage = m.d('p1', 'p2'); },
    panel: (p, r, u) => u.row('Frequency', '32.768 kHz') + u.row('Voltage across', u.V(r.voltage)) + note('A watch crystal. At DC it is an open circuit; it only matters for the timing of a real-time clock, where it gives exactly 2^15 ticks per second.'),
    meter: () => ['32.768 kHz'],
  },
  choke: {
    props: {}, base: () => [['a', '1', '2', 0.15, 0], ['b', '3', '4', 0.15, 0]],
    read: (p, r, m) => { r.voltage = m.d('1', '2'); r.current = m.i('a'); },
    panel: (p, r, u) => u.row('Winding 1', 'pins 1-2 · 0.15 Ω') + u.row('Winding 2', 'pins 3-4 · 0.15 Ω') + u.row('Current in winding 1', u.I(Math.abs(r.current ?? 0))) + note('A common-mode choke. Wire winding 1 in series with + and winding 2 in series with -; it passes DC but blocks high-frequency noise on both leads together.'),
    meter: (p, r, u) => [`choke · ${u.I(Math.abs(r.current ?? 0))}`, Math.abs(r.current ?? 0) > 0.01 ? 'on' : undefined],
  },
  phototransistor: {
    props: { light: 50 }, base: p => { const l = pct(p, 'light', 50); return [['', 'c', 'e', Math.round(1e6 * Math.pow(0.0005, l / 100)), 0.1, true]]; },
    read: (p, r, m) => { r.voltage = m.d('c', 'e'); r.current = m.i(''); r.light = pct(p, 'light', 50); },
    panel: (p, r, u) => u.slider('light', 'Light level', ' %', 0, 100, pct(p, 'light', 50)) + u.row('Collector to emitter', u.V(Math.abs(r.voltage ?? 0))) + u.row('Current', u.I(Math.abs(r.current ?? 0))) + note('A clear NPN phototransistor. In the dark it is almost open; light makes it conduct from collector to emitter. With a resistor in the collector lead it turns light into a voltage.'),
    meter: (p, r, u) => [`light ${Math.round(pct(p, 'light', 50))}% · ${u.I(Math.abs(r.current ?? 0))}`, (r.current ?? 0) > 0.001 ? 'on' : undefined],
    burn: m => over('watts', Math.abs(m.I('p') * (m.V('c') - m.V('e'))), 0.2),
  },
  uvled: {
    shows: true, props: {}, base: (p, u) => [['', 'anode', 'cathode', u.ledOhms, 3.2, true]],
    read: (p, r, m) => { r.voltage = m.d('anode', 'cathode'); r.on = !p.burnt && Math.abs(r.current ?? 0) > 0.002; },
    panel: (p, r, u) => u.row('State', r.on ? 'Lit' : 'Off') + u.row('Voltage', u.V(r.voltage)) + u.row('Current', u.I(Math.abs(r.current ?? 0))) + note('A 395 nm ultraviolet LED. It needs a series resistor and drops about 3.2 V. Most of its light is invisible ultraviolet; never look straight into it.'),
    meter: (p, r, u) => (r.on ? [`UV ${u.I(Math.abs(r.current ?? 0))}`, 'on'] : ['off']),
    burn: m => over('amps', Math.abs(m.I('p')), 0.03),
    pose(p, k, r) { const on = r?.on && !p.burnt; for (const m of p.lensMats) { m.emissive.set('#7a4dff'); m.emissiveIntensity = on ? 2.4 : 0; m.color.set(on ? '#6a48e8' : '#4a4580'); } },
  },
  ws2812: {
    shows: true, ...powered('vcc', 'gnd', 6), props: { red: 0, green: 200, blue: 120 }, needs: [['vcc'], ['gnd'], ['din']], state0: () => ({ on: false, vcc: 5, din: 0 }),
    base: () => [['p', 'vcc', 'gnd', 10000, 0], ['d', 'din', 'gnd', 100000, 0]], live: (p, s) => (s.on ? [['do', 'dout', 'gnd', 200, s.din > 1.4 ? s.vcc : 0.05]] : []),
    next: (p, s, m) => { const n = supplyState(s, m, 3.4); return { ...n, din: m.v('din') }; },
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('vcc'); r.din = m.v('din'); [r.red, r.green, r.blue] = (p.pixels?.[0] ?? [num(p.props.red, 0), num(p.props.green, 200), num(p.props.blue, 120)]).map(c => clamp(Math.round(c), 0, 255)); r.on = p.state.on && (p.state.din > 1.4 || !!(p.pixels && p.pixels.some(c => c.some(v => v > 0)))); },
    panel: (p, r, u) => u.slider('red', 'Red', '', 0, 255, num(p.props.red, 0)) + u.slider('green', 'Green', '', 0, 255, num(p.props.green, 200)) + u.slider('blue', 'Blue', '', 0, 255, num(p.props.blue, 120)) + u.supply(r)
      + u.row('Data in', u.V(r.din)) + u.row('Output', r.on ? `${p.pixels ? 'Sketch' : 'Lit'} · RGB ${r.red}, ${r.green}, ${r.blue}` : 'Dark') + note('An addressable RGB LED. It needs 5 V power and a serial data stream on DIN. Here a steady HIGH on DIN (above 1.4 V) is treated as a data signal, and DOUT repeats it to the next LED.'),
    meter: (p, r) => (r.on ? [`RGB ${r.red},${r.green},${r.blue}`, 'on'] : ['off']),
    pose(p, k, r) { const on = r?.on && !p.burnt, px = p.pixels?.[0]; const c = on ? (px ? [px[0] / 255, px[1] / 255, px[2] / 255] : [r.red / 255, r.green / 255, r.blue / 255]) : [0, 0, 0]; for (const m of p.lensMats) { m.color.setRGB(c[0] * .3 + .2, c[1] * .3 + .2, c[2] * .3 + .2); m.emissive.setRGB(c[0], c[1], c[2]); m.emissiveIntensity = on ? 1.8 : 0; } },
  },
  tvsbidir: {
    props: {}, needs: [['p1'], ['p2']],
    base: () => [['a', 'p1', 'p2', 0.5, 15, true], ['b', 'p2', 'p1', 0.5, 15, true]], live: () => [],
    read: (p, r, m) => { r.voltage = m.d('p1', 'p2'); r.clamp = m.on('a') || m.on('b'); },
    panel: (p, r, u) => u.row('Voltage', u.V(r.voltage)) + u.row('State', r.clamp ? 'Clamping a surge' : 'Standby') + note('A bidirectional TVS diode. It blocks either way round below about 15 V and clamps surges of either polarity. In this editor it is a simple pair of back-to-back 15 V clamps.'),
    meter: p => (p.reading?.clamp ? ['CLAMPING', 'on'] : ['standby']),
    burn: m => over('amps', Math.max(Math.abs(m.I('z', '_a')), Math.abs(m.I('z', '_b'))), 20),
  },
  rgbled_ca: {
    shows: true, props: {}, needs: [['r'], ['g'], ['b'], ['a']],
    base: (p, u) => [['r', 'a', 'r', u.ledOhms, u.ledVolts('red'), true], ['g', 'a', 'g', u.ledOhms, u.ledVolts('green'), true], ['b', 'a', 'b', u.ledOhms, u.ledVolts('blue'), true]],
    read: (p, r, m) => { r.redOn = m.on('r') && !p.burnt; r.greenOn = m.on('g') && !p.burnt; r.blueOn = m.on('b') && !p.burnt; r.redI = Math.max(0, m.i('r')); r.greenI = Math.max(0, m.i('g')); r.blueI = Math.max(0, m.i('b')); r.current = r.redI + r.greenI + r.blueI; r.on = r.redOn || r.greenOn || r.blueOn; },
    panel: (p, r, u) => u.row('Red', `${u.I(r.redI ?? 0)}${r.redOn ? '' : ' · off'}`) + u.row('Green', `${u.I(r.greenI ?? 0)}${r.greenOn ? '' : ' · off'}`) + u.row('Blue', `${u.I(r.blueI ?? 0)}${r.blueOn ? '' : ' · off'}`) + note('A common-anode RGB LED. The long A leg goes to +5 V; each cathode (R, G, B) goes through its own resistor to a board pin. Pull a pin LOW to light that colour.'),
    meter: p => { const r = p.reading ?? {}; const lit = [r.redOn && 'R', r.greenOn && 'G', r.blueOn && 'B'].filter(Boolean).join('+'); return [lit || 'off', lit ? 'on' : undefined]; },
    burn: m => over('amps', Math.max(Math.abs(m.I('z', '_r')), Math.abs(m.I('z', '_g')), Math.abs(m.I('z', '_b'))), 0.05),
    pose(p, k, r) { const q = c => r?.[c + 'On'] ? Math.min(1, (r[c + 'I'] ?? 0) / 0.012) : 0, rr = q('red'), gg = q('green'), bb = q('blue'); for (const m of p.lensMats) { const a = Math.max(rr, gg, bb); m.color.setRGB(0.55 + 0.35 * rr, 0.55 + 0.35 * gg, 0.55 + 0.35 * bb); m.emissive.setRGB(rr, gg, bb); m.emissiveIntensity = a > 0.01 ? 1.8 : 0; } },
  },

  // ================================================================ transistors
  tip32: {
    gnd: 'e', props: {}, needs: [['b'], ['c'], ['e']], state0: () => ({ on: false }),
    base: () => [['b', 'e', 'b', 10, 0.8, true]], live: (p, s) => (s.on ? [['', 'e', 'c', 0.15, 0.25, true]] : []),
    next: (p, s, m) => ({ on: m.i('b') > 2e-4 }), read: (p, r, m) => { r.on = p.state.on; r.voltage = m.d('e', 'c'); r.ib = m.i('b'); },
    panel: (p, r, u) => u.row('State', r.on ? 'On' : 'Off') + u.row('Base current', u.I(Math.abs(r.ib ?? 0))) + u.row('Collector current', u.I(Math.abs(r.current ?? 0))) + u.row('Emitter to collector', u.V(r.voltage)) + note('A PNP power transistor. The emitter goes to the positive supply; pulling the base LOW through a 1 kΩ resistor lets current flow to the load on the collector.'),
    meter: (p, r, u) => (r.on ? [`ON · ${u.I(Math.abs(r.current ?? 0))}`, 'on'] : ['off']), burn: m => over('amps', Math.abs(m.I('p')), 3) ?? over('amps', Math.abs(m.I('z', '_b')), 1),
  },
  tip122: {
    shows: false, props: {}, needs: [['b'], ['c'], ['e']], state0: () => ({ on: false }),
    base: () => [['b', 'b', 'e', 5, 1.3, true]], live: (p, s) => (s.on ? [['', 'c', 'e', 0.4, 0.7, true]] : []),
    next: (p, s, m) => ({ on: m.i('b') > 1e-4 }), read: (p, r, m) => { r.on = p.state.on; r.voltage = m.d('c', 'e'); r.ib = m.i('b'); },
    panel: (p, r, u) => u.row('State', r.on ? 'On' : 'Off') + u.row('Base current', u.I(Math.abs(r.ib ?? 0))) + u.row('Collector current', u.I(Math.abs(r.current ?? 0))) + u.row('Collector to emitter', u.V(r.voltage)) + note('A power Darlington transistor. It drops about 1.3 V from base to emitter and about 0.7 V from collector to emitter, and can switch up to 5 A from a tiny base current.'),
    meter: (p, r, u) => (r.on ? [`ON · ${u.I(Math.abs(r.current ?? 0))}`, 'on'] : ['off']), burn: m => over('amps', Math.abs(m.I('p')), 5) ?? over('amps', m.I('z', '_b'), 0.2),
  },
  tip127: {
    shows: false, props: {}, needs: [['b'], ['c'], ['e']], state0: () => ({ on: false }),
    base: () => [['b', 'e', 'b', 5, 1.3, true]], live: (p, s) => (s.on ? [['', 'e', 'c', 0.4, 0.7, true]] : []),
    next: (p, s, m) => ({ on: m.i('b') > 1e-4 }), read: (p, r, m) => { r.on = p.state.on; r.voltage = m.d('e', 'c'); r.ib = m.i('b'); },
    panel: (p, r, u) => u.row('State', r.on ? 'On' : 'Off') + u.row('Base current', u.I(Math.abs(r.ib ?? 0))) + u.row('Collector current', u.I(Math.abs(r.current ?? 0))) + u.row('Emitter to collector', u.V(r.voltage)) + note('A PNP Darlington transistor for switching the positive side of a heavy load. The emitter goes to +; pulling the base LOW through 1 kΩ turns it on.'),
    meter: (p, r, u) => (r.on ? [`ON · ${u.I(Math.abs(r.current ?? 0))}`, 'on'] : ['off']), burn: m => over('amps', Math.abs(m.I('p')), 5) ?? over('amps', m.I('z', '_b'), 0.2),
  },
  igbt: {
    shows: false, props: {}, needs: [['g'], ['c'], ['e']], state0: () => ({ on: false }),
    base: () => [['ge', 'g', 'e', 1e7, 0]], live: (p, s) => (s.on ? [['', 'c', 'e', 0.05, 1.5, true]] : []),
    next: (p, s, m) => ({ on: m.d('g', 'e') > 5 }), read: (p, r, m) => { r.on = p.state.on; r.vge = m.d('g', 'e'); r.voltage = m.d('c', 'e'); },
    panel: (p, r, u) => u.row('Gate to emitter', u.V(r.vge)) + u.row('State', r.on ? 'Conducting (ON)' : 'Blocking (off)') + u.row('Collector current', u.I(Math.abs(r.current ?? 0))) + u.row('Collector to emitter', u.V(r.voltage)) + note('An N-channel IGBT. Drive the gate above 5 V to switch the collector-emitter path on; it then drops about 1.5 V while carrying current.'),
    meter: (p, r, u) => (r.on ? [`ON · ${u.I(Math.abs(r.current ?? 0))}`, 'on'] : ['off']), burn: m => over('amps', Math.abs(m.I('p')), 13) ?? over('volts', Math.abs(m.V('c') - m.V('e')), 600),
  },
  jfet: {
    props: {}, needs: [['d'], ['g'], ['s']], state0: () => ({ vgs: 0, vds: 0, last: null, ...jfetChannel(0, 0) }),
    base: () => [['g', 'g', 's', 100, 0.6, true]], live: (p, s) => [['', 'd', 's', 1 / s.g, 0, false, s.push]],
    next: (p, s, m) => {
      const y = m.d('g', 's'), vds = m.d('d', 's');
      if (Math.abs(y - s.vgs) < 1e-3 && Math.abs(vds - s.vds) < 1e-3) return s;
      const vgs = clamp(homeIn(s.vgs, y, s.last), -40, 0.7);
      return { vgs, vds, last: [s.vgs, y], ...jfetChannel(vgs, vds) };
    },
    read: (p, r, m) => { r.voltage = m.d('d', 's'); r.vgs = m.d('g', 's'); r.current = p.state.push + r.voltage * p.state.g; r.on = Math.abs(r.current) > 1e-5; },
    panel: (p, r, u) => u.row('Gate to source', u.V(r.vgs)) + u.row('State', r.on ? 'Channel conducting' : 'Channel off') + u.row('Drain current', u.I(Math.abs(r.current ?? 0))) + u.row('Drain to source', u.V(r.voltage)) + note('An N-channel JFET. It is ON with no gate voltage: with the gate at the source voltage it lets through up to about 3 mA. A negative gate voltage makes that less, and about -2 V pinches the channel off.'),
    meter: (p, r, u) => (r.on ? [`on · ${u.I(Math.abs(r.current ?? 0))}`, 'on'] : ['pinched off']), burn: m => over('volts', Math.abs(m.V('d') - m.V('s')), 25) ?? over('amps', Math.abs(m.I('z', '_g')), 0.05),
  },
  bd139: {
    shows: false, props: {}, needs: [['b'], ['c'], ['e']], state0: () => ({ on: false }),
    base: () => [['b', 'b', 'e', 10, 0.8, true]], live: (p, s) => (s.on ? [['', 'c', 'e', 0.12, 0.25, true]] : []),
    next: (p, s, m) => ({ on: m.i('b') > 2e-4 }), read: (p, r, m) => { r.on = p.state.on; r.voltage = m.d('c', 'e'); r.ib = m.i('b'); },
    panel: (p, r, u) => u.row('State', r.on ? 'On' : 'Off') + u.row('Base current', u.I(Math.abs(r.ib ?? 0))) + u.row('Collector current', u.I(Math.abs(r.current ?? 0))) + u.row('Collector to emitter', u.V(r.voltage)) + note('A BD139 medium-power NPN transistor in a TO-126 case. A small base current switches up to about 1.5 A with a 0.25 V saturation drop.'),
    meter: (p, r, u) => (r.on ? [`ON · ${u.I(Math.abs(r.current ?? 0))}`, 'on'] : ['off']), burn: m => over('amps', Math.abs(m.I('p')), 1.5) ?? over('amps', Math.abs(m.I('z', '_b')), 0.5),
  },

  // ================================================================ logic and analog ICs
  lm339: {
    ...powered('3', '12', 36), props: {}, needs: [['3'], ['12']], state0: () => ({ on: false, low: [false, false, false, false] }),
    base: () => [['p', '3', '12', 700, 0]],
    live: (p, s) => s.on ? [[['o1', '1', '12', 40, 0.05]], [['o2', '2', '12', 40, 0.05]], [['o3', '14', '12', 40, 0.05]], [['o4', '13', '12', 40, 0.05]]].flatMap((x, k) => s.low[k] ? x : []) : [],
    next: (p, s, m) => { const v = m.d('3', '12'), on = v > 2; return { on, low: on ? [m.d('6', '7') > 0, m.d('4', '5') > 0, m.d('8', '9') > 0, m.d('10', '11') > 0] : [false, false, false, false] }; },
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.d('3', '12'); r.low = p.state.low; r.out = [m.d('1', '12'), m.d('2', '12'), m.d('14', '12'), m.d('13', '12')]; },
    panel: (p, r, u) => u.supply(r) + [1, 2, 3, 4].map((i, k) => u.row(`Comparator ${i}`, r.low?.[k] ? 'Output LOW' : 'Output open (pulled up)')).join('') + note('Four open-collector comparators. An output pulls LOW when its IN- is above its IN+, and is open when IN+ is higher. Add a 10 kΩ pull-up from each used output to +5 V.'),
    meter: (p, r) => (!r.powered ? noPower : [r.low?.some(Boolean) ? `LOW ${r.low.map((v, k) => v ? k + 1 : '').filter(Boolean).join(',')}` : 'all open', r.low?.some(Boolean) ? 'on' : undefined]),
  },
  lm311: {
    ...powered('8', '4', 36), props: {}, needs: [['8'], ['4'], ['1']], state0: () => ({ on: false, low: false }),
    base: () => [['p', '8', '4', 5000, 0]], live: (p, s) => (s.on && s.low ? [['o', '7', '1', 40, 0.05]] : []),
    next: (p, s, m) => { const on = m.d('8', '4') > 3; return { on, low: on && m.d('3', '2') > 0 }; },
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.d('8', '4'); r.low = p.state.low; r.out = m.d('7', '1'); r.diff = m.d('2', '3'); },
    panel: (p, r, u) => u.supply(r) + u.row('IN+ - IN-', u.V(r.diff)) + u.row('Output', !r.powered ? '-' : r.low ? 'Pulling LOW' : 'Open (use pull-up)') + note('A fast comparator with an open-collector output. Pin 8 is V+, pin 1 and pin 4 go to GND, IN+ is pin 2 and IN- is pin 3. The output is pin 7: pull it UP to +5 V with 10 kΩ. It goes LOW when IN- is above IN+. Pins 5 and 6 can stay empty.'),
    meter: (p, r) => (!r.powered ? noPower : r.low ? ['LOW', 'on'] : ['high-Z']),
  },
  tl072: dualOpamp100('A low-noise dual JFET-input op-amp. Power pins 8 (V+) and 4 (V-); amp 1 uses pins 1,2,3 and amp 2 uses pins 7,6,5. Add feedback from each output to its IN-.'),
  tl081: singleOpamp100({ text: 'A single JFET-input op-amp. Pin 7 is V+, pin 4 is GND, IN+ is pin 3, IN- is pin 2 and OUT is pin 6. Add feedback from OUT to IN-.' }),
  op07: singleOpamp100({ text: 'A precision low-offset op-amp. Pin 7 is V+, pin 4 is GND, IN+ is pin 3, IN- is pin 2 and OUT is pin 6. Pins 1 and 8 are optional offset trim.' }),
  cd4052: {
    ...powered('16', '8', 18), props: {}, needs: [['16'], ['8'], ['3'], ['13']], state0: () => ({ on: false, ch: 0, en: false }),
    base: () => [['p', '16', '8', 20000, 0]],
    live: (p, s) => { if (!s.on || !s.en) return []; const xp = ['12', '14', '15', '11'][s.ch], yp = ['1', '5', '2', '4'][s.ch]; return [['x', '13', xp, 70, 0], ['y', '3', yp, 70, 0]]; },
    next: (p, s, m) => { const n = supplyState(s, m, 2.9, '16'); if (!n.on) return { ...n, en: false, ch: 0 }; const en = m.v('6') < n.vcc / 2, ch = (m.v('10') > n.vcc / 2 ? 1 : 0) | (m.v('9') > n.vcc / 2 ? 2 : 0); return { ...n, en, ch }; },
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('16'); r.en = p.state.en; r.ch = p.state.ch; r.x = m.v('13'); r.y = m.v('3'); },
    panel: (p, r, u) => u.supply(r) + u.row('Enabled', r.en ? 'Yes' : r.powered ? 'No (INH HIGH)' : '-') + u.row('Selected channel', `X${r.ch ?? 0} / Y${r.ch ?? 0}`) + u.row('X common', u.V(r.x)) + u.row('Y common', u.V(r.y)) + note('A dual 4-channel analog mux. Address pins A (10) and B (9) choose channel 0-3 for both switches; INH (6) LOW enables them. X0-X3 are pins 12,14,15,11 and XCOM is 13; Y0-Y3 are 1,5,2,4 and YCOM is 3.'),
    meter: (p, r) => (!r.powered ? noPower : [r.en ? `X${r.ch ?? 0} / Y${r.ch ?? 0} on` : 'inhibited', r.en ? 'on' : undefined]),
  },
  cd4066: {
    ...powered('14', '7', 18), props: {}, needs: [['14'], ['7']], state0: () => ({ on: false, sw: [false, false, false, false] }),
    base: () => [['p', '14', '7', 20000, 0]],
    live: (p, s) => { if (!s.on) return []; const pairs = [['1', '2'], ['4', '3'], ['8', '9'], ['11', '10']]; return pairs.flatMap(([a, b], k) => s.sw[k] ? [[`sw${k}`, a, b, 60, 0]] : []); },
    next: (p, s, m) => { const n = supplyState(s, m, 3, '14'); if (!n.on) return { ...n, sw: [false, false, false, false] }; return { ...n, sw: ['13', '5', '6', '12'].map(pin => m.v(pin) > n.vcc / 2) }; },
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('14'); r.sw = p.state.sw; },
    panel: (p, r, u) => u.supply(r) + [1, 2, 3, 4].map((i, k) => u.row(`Switch ${i}`, r.sw?.[k] ? 'Closed' : 'Open')).join('') + note('Four independent analog switches. Switch 1 is pins 1-2 with control 13; switch 2 pins 4-3 with control 5; switch 3 pins 8-9 with control 6; switch 4 pins 11-10 with control 12. A HIGH control closes the switch.'),
    meter: (p, r) => (!r.powered ? noPower : [`${(r.sw ?? []).filter(Boolean).length} closed`, (r.sw ?? []).some(Boolean) ? 'on' : undefined]),
  },
  hc165: {
    ...powered('16', '8', 6), props: {}, needs: [['16'], ['8']], state0: () => ({ on: false, vcc: 5, reg: 0, prevClk: false }),
    base: () => [['p', '16', '8', 20000, 0]],
    live: (p, s) => (s.on ? [['q', '9', '8', 200, (s.reg & 128) ? s.vcc : 0.05], ['qb', '7', '8', 200, (s.reg & 128) ? 0.05 : s.vcc]] : []),
    next: (p, s, m) => {
      const n = supplyState(s, m, 2, '16'); if (!n.on) return { ...n, reg: s.reg, prevClk: false };
      const clk = m.v('2') > n.vcc / 2, shld = m.v('1') > n.vcc / 2, inh = m.v('15') > n.vcc / 2, ser = m.v('10') > n.vcc / 2 ? 1 : 0;
      let reg = s.reg;
      if (!shld) reg = ['11', '12', '13', '14', '3', '4', '5', '6'].reduce((v, pin, k) => v | ((m.v(pin) > n.vcc / 2 ? 1 : 0) << k), 0);
      else if (clk && !s.prevClk && !inh) reg = ((reg << 1) | ser) & 255;
      return { ...n, reg, prevClk: clk };
    },
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('16'); r.reg = p.state.reg; r.qh = m.v('9'); },
    panel: (p, r, u) => u.supply(r) + u.row('Shift register', '0x' + (r.reg ?? 0).toString(16).padStart(2, '0').toUpperCase()) + u.row('QH', (r.reg & 128) ? 'HIGH' : 'LOW') + note('An 8-bit parallel-in serial-out shift register. Pull SH/LD (pin 1) LOW to load A-H (pins 11-14 and 3-6), then hold it HIGH and give CLK (pin 2) rising edges with CLK INH (pin 15) LOW. QH is pin 9, QH-bar is pin 7 and SER is pin 10 for chaining.'),
    meter: (p, r) => (!r.powered ? noPower : [`QH ${(r.reg & 128) ? 1 : 0} · 0x${(r.reg ?? 0).toString(16).padStart(2, '0').toUpperCase()}`, 'on']),
  },
  hc245: {
    ...powered('20', '10', 6), props: {}, needs: [['20'], ['10']], state0: () => ({ on: false, vcc: 5, en: false, dir: true, a: Array(8).fill(0), b: Array(8).fill(0) }),
    base: () => [['p', '20', '10', 20000, 0]],
    live: (p, s) => {
      if (!s.on || !s.en) return []; const out = [];
      if (s.dir) for (let k = 0; k < 8; k++) out.push([`b${k}`, String(18 - k), '10', 50, clamp(s.a[k], 0, s.vcc)]);
      else for (let k = 0; k < 8; k++) out.push([`a${k}`, String(2 + k), '10', 50, clamp(s.b[k], 0, s.vcc)]);
      return out;
    },
    next: (p, s, m) => {
      const n = supplyState(s, m, 1.9, '20'); if (!n.on) return { ...n, en: false, dir: true, a: Array(8).fill(0), b: Array(8).fill(0) };
      const a = Array.from({ length: 8 }, (_, k) => m.v(String(2 + k))), b = Array.from({ length: 8 }, (_, k) => m.v(String(18 - k)));
      return { ...n, en: m.v('19') < n.vcc / 2, dir: m.v('1') > n.vcc / 2, a, b };
    },
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('20'); r.en = p.state.en; r.dir = p.state.dir; },
    panel: (p, r, u) => u.supply(r) + u.row('Outputs', r.en ? 'Enabled' : 'Disabled (high-Z)') + u.row('Direction', r.dir ? 'A -> B' : 'B -> A') + note('Eight non-inverting bidirectional bus buffers. DIR (pin 1) HIGH sends A1-A8 to B1-B8; LOW reverses direction. OE (pin 19) LOW enables the outputs; HIGH floats both buses.'),
    meter: (p, r) => (!r.powered ? noPower : [r.en ? (r.dir ? 'A→B' : 'B→A') : 'high-Z', r.en ? 'on' : undefined]),
  },
  hc573: {
    ...powered('20', '10', 6), props: {}, needs: [['20'], ['10']], state0: () => ({ on: false, vcc: 5, en: false, le: false, q: Array(8).fill(0) }),
    base: () => [['p', '20', '10', 20000, 0]],
    live: (p, s) => (s.on && s.en ? Array.from({ length: 8 }, (_, k) => [`q${k}`, String(19 - k), '10', 50, clamp(s.q[k], 0, s.vcc)]) : []),
    next: (p, s, m) => {
      const n = supplyState(s, m, 1.9, '20'); if (!n.on) return { ...n, en: false, le: false, q: s.q };
      const le = m.v('11') > n.vcc / 2, d = Array.from({ length: 8 }, (_, k) => m.v(String(2 + k)));
      return { ...n, en: m.v('1') < n.vcc / 2, le, q: le ? d : s.q };
    },
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('20'); r.en = p.state.en; r.le = p.state.le; r.q = p.state.q; },
    panel: (p, r, u) => u.supply(r) + u.row('Outputs', r.en ? 'Enabled' : 'High-Z') + u.row('Latch', r.le ? 'Transparent (following D)' : 'Holding') + note('An octal transparent latch. While LE (pin 11) is HIGH, Q follows D (pins 2-9). When LE goes LOW, Q remembers the last value. OE (pin 1) LOW enables Q0-Q7 (pins 19-12); HIGH floats them.'),
    meter: (p, r) => (!r.powered ? noPower : [r.en ? (r.le ? 'transparent' : 'latched') : 'high-Z', r.en ? 'on' : undefined]),
  },
  uln2803: {
    gnd: '9', props: {}, needs: [['9'], ['1', '2', '3', '4', '5', '6', '7', '8'], ['11', '12', '13', '14', '15', '16', '17', '18']], state0: () => ({ outs: 0 }),
    base: () => [1, 2, 3, 4, 5, 6, 7, 8].flatMap(k => [[`i${k}`, String(k), '9', 2700, 1.2, true], [`k${k}`, String(19 - k), '10', 2, 0.9, true]]),
    live: (p, s) => [1, 2, 3, 4, 5, 6, 7, 8].filter(k => s.outs >> (k - 1) & 1).map(k => [`o${k}`, String(19 - k), '9', 1.5, 0.8, true]),
    next: (p, s, m) => ({ outs: [1, 2, 3, 4, 5, 6, 7, 8].reduce((a, k) => a | (m.i(`i${k}`) > 3e-4 ? 1 << (k - 1) : 0), 0) }),
    read: (p, r, m) => { r.outs = [1, 2, 3, 4, 5, 6, 7, 8].filter(k => p.state.outs >> (k - 1) & 1); r.on = r.outs.length > 0; r.current = r.outs.reduce((a, k) => a + m.i(`o${k}`), 0); },
    panel: (p, r, u) => u.row('Outputs on', r.outs?.join(' ') || 'none') + u.row('Total current', u.I(Math.abs(r.current ?? 0))) + note('Eight open-collector Darlington sinks. A HIGH input (pins 1-8) turns its output (pins 18-11) on and pulls it to GND. Wire COM (pin 10) to the load + supply for the internal flyback diodes.'),
    meter: (p, r, u) => (r.on ? [`OUT ${r.outs.join(' ')} · ${u.I(Math.abs(r.current ?? 0))}`, 'on'] : ['all off']), burn: m => over('amps', Math.max(0, ...[1, 2, 3, 4, 5, 6, 7, 8].map(k => Math.abs(m.I('z', `_o${k}`)))), 0.5),
  },
  sn754410: {
    ...powered('16', '4', 7), props: {}, needs: [['16'], ['4'], ['8']], state0: () => ({ on: false, vcc: 5, vm: 0, en1: false, en2: false, in: [false, false, false, false] }),
    base: () => [['p', '16', '4', 20000, 0], ['g5', '5', '4', 0.01, 0], ['g12', '12', '4', 0.01, 0], ['g13', '13', '4', 0.01, 0]],
    live: (p, s) => {
      if (!s.on) return []; const out = [], pins = ['3', '6', '11', '14'];
      [s.en1, s.en1, s.en2, s.en2].forEach((en, k) => { if (en) out.push([`y${k}`, pins[k], '4', 1.2, clamp(s.in[k] ? s.vm : 0.05, 0, 36)]); }); return out;
    },
    next: (p, s, m) => {
      const n = supplyState(s, m, 4, '16'); const vm = Math.max(0, m.d('8', '4'));
      if (!n.on) return { ...n, vm, en1: false, en2: false, in: [false, false, false, false] };
      const en1 = m.v('1') > n.vcc / 2, en2 = m.v('9') > n.vcc / 2;
      return { ...n, vm, en1, en2, in: ['2', '7', '10', '15'].map(pin => m.v(pin) > n.vcc / 2) };
    },
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('16'); r.vm = p.state.vm; r.en1 = p.state.en1; r.en2 = p.state.en2; r.out = ['3', '6', '11', '14'].map(pin => m.d(pin, '4')); },
    panel: (p, r, u) => u.supply(r) + u.row('Motor supply', u.V(r.vm)) + u.row('Enable 1,2 / 3,4', `${r.en1 ? 'ON' : 'off'} / ${r.en2 ? 'ON' : 'off'}`) + [1, 2, 3, 4].map((i, k) => u.row(`Output ${i}`, u.V((r.out ?? [])[k] ?? 0))).join('')
      + note('A quad half-H motor driver. Each output follows its input (1A->1Y, 2A->2Y, 3A->3Y, 4A->4Y) when its enable pair is HIGH; when the enable is LOW the output is high impedance. VCC2 pin 8 is the motor supply.'),
    meter: (p, r, u) => (r.powered ? [`VM ${u.V(r.vm ?? 0)} · ${r.en1 ? '1,2' : ''}${r.en2 ? ' 3,4' : ''}`, 'on'] : noPower),
    burn: m => (['4', '5', '12', '13'].some(g => m.joined('8', g)) ? back(m.V('8') - m.V('4')) ?? over('volts', m.V('8') - m.V('4'), 36) : null),
  },
  mcp3008: {
    ...powered('16', '9', 6), props: {}, needs: [['16'], ['9'], ['14']], state0: () => ({ on: false, vcc: 5 }),
    base: () => [['p', '16', '9', 20000, 0], ['g', '14', '9', 0.01, 0], ...Array.from({ length: 8 }, (_, k) => [`ch${k}`, String(1 + k), '9', 1e6, 0])],
    live: () => [], next: (p, s, m) => supplyState(s, m, 2.7, '16'),
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('16'); const vref = m.v('15') > 0.2 ? m.v('15') : m.v('16'); r.ref = vref; r.v = Array.from({ length: 8 }, (_, k) => m.v(String(1 + k))); r.codes = r.v.map(v => Math.round(clamp(v / Math.max(0.1, vref), 0, 1) * 1023)); },
    panel: (p, r, u) => u.supply(r) + u.row('Reference', u.V(r.ref ?? 0)) + [0, 1, 2, 3, 4, 5, 6, 7].map(k => u.row(`CH${k} / code`, `${u.V((r.v ?? [])[k] ?? 0)} · ${(r.codes ?? [])[k] ?? 0}`)).join('')
      + note('An 8-channel 10-bit ADC. Put analog signals on CH0-CH7 (pins 1-8), wire VDD and VREF to your reference, and read the channels over SPI using CS (10), DIN (11), DOUT (12) and CLK (13). Here the panel shows the converted code for each pin.'),
    meter: (p, r, u) => (r.powered ? [`CH0 ${((r.codes ?? [])[0] ?? 0)} · CH1 ${((r.codes ?? [])[1] ?? 0)}`, 'on'] : noPower),
  },
  max232: {
    ...powered('16', '15', 6), props: {}, needs: [['16'], ['15']], state0: () => ({ on: false, vcc: 5, t1: false, t2: false, r1: false, r2: false }),
    base: () => [['p', '16', '15', 20000, 0], ['d1', '13', '15', 5000, 0], ['d2', '8', '15', 5000, 0], ['u1', '16', '11', 4e5, 0], ['u2', '16', '10', 4e5, 0]],
    live: (p, s) => (s.on ? [['t1o', '14', '15', 200, s.t1 ? 0.05 : s.vcc], ['t2o', '7', '15', 200, s.t2 ? 0.05 : s.vcc], ['r1o', '12', '15', 200, s.r1 ? 0.05 : s.vcc], ['r2o', '9', '15', 200, s.r2 ? 0.05 : s.vcc]] : []),
    next: (p, s, m) => { const n = supplyState(s, m, 4.4, '16'); if (!n.on) return { ...n, t1: false, t2: false, r1: false, r2: false }; return { ...n, t1: m.v('11') > 1.5, t2: m.v('10') > 1.5, r1: m.v('13') > 1.5, r2: m.v('8') > 1.5 }; },
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('16'); r.t = [m.v('14'), m.v('7')]; r.r = [m.v('12'), m.v('9')]; },
    panel: (p, r, u) => u.supply(r) + u.row('T1 / T2 outputs', `${u.V((r.t ?? [])[0] ?? 0)} / ${u.V((r.t ?? [])[1] ?? 0)}`) + u.row('R1 / R2 outputs', `${u.V((r.r ?? [])[0] ?? 0)} / ${u.V((r.r ?? [])[1] ?? 0)}`) + note('A dual RS-232 driver/receiver. It needs four small capacitors on pins 1-6 in real life. In this editor the RS-232 levels are simplified to 0 V and 5 V: every channel inverts. T1OUT/T2OUT are the opposite of T1IN/T2IN, and R1OUT/R2OUT are the opposite of R1IN/R2IN, so a signal sent through both comes out the same.'),
    meter: (p, r, u) => (r.powered ? [`T1 ${u.V(r.t?.[0] ?? 0)} · R1 ${u.V(r.r?.[0] ?? 0)}`, 'on'] : noPower),
  },
  max485: {
    ...powered('8', '5', 6), props: {}, needs: [['8'], ['5']], state0: () => ({ on: false, vcc: 5, de: false, re: true, di: false, ro: false }),
    base: () => [['p', '8', '5', 20000, 0], ['a', '6', '5', 1e6, 0], ['b', '7', '5', 1e6, 0]],
    live: (p, s) => {
      if (!s.on) return []; const out = [];
      if (s.de) { out.push(['a', '6', '5', 50, s.di ? s.vcc : 0.05], ['b', '7', '5', 50, s.di ? 0.05 : s.vcc]); }
      else if (s.re) out.push(['ro', '1', '5', 50, s.ro ? s.vcc : 0.05]);
      return out;
    },
    next: (p, s, m) => { const n = supplyState(s, m, 4.4, '8'); if (!n.on) return { ...n, de: false, re: true, di: false, ro: false }; return { ...n, de: m.v('3') > n.vcc / 2, re: m.v('2') < n.vcc / 2, di: m.v('4') > n.vcc / 2, ro: m.d('6', '7') > 0.05 }; },
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('8'); r.de = p.state.de; r.diff = m.d('6', '7'); r.ro = m.v('1'); },
    panel: (p, r, u) => u.supply(r) + u.row('Mode', r.de ? 'Transmitting' : 'Receiving') + u.row('A - B', u.V(r.diff)) + u.row('RO', u.V(r.ro)) + note('A half-duplex RS-485 transceiver. DE HIGH transmits DI onto A/B (opposite phases); DE LOW and RE LOW receives and puts A-B on RO. It has no internal termination.'),
    meter: (p, r, u) => (r.powered ? [r.de ? `TX · A-B ${u.V(r.diff ?? 0)}` : `RX · RO ${u.V(r.ro ?? 0)}`, 'on'] : noPower),
  },
  pcf8574: {
    ...powered('16', '8', 6), props: { o0: true, o1: true, o2: true, o3: true, o4: true, o5: true, o6: true, o7: true }, needs: [['16'], ['8']], state0: () => ({ on: false, vcc: 5, intLow: false }),
    base: p => { const pins = ['4', '5', '6', '7', '9', '10', '11', '12']; return [['p', '16', '8', 20000, 0], ...pins.flatMap((pin, i) => p.props['o' + i] ? [[`u${i}`, '16', pin, 100000, 0]] : [[`l${i}`, pin, '8', 50, 0]])]; },
    live: (p, s) => (s.on && s.intLow ? [['i', '13', '8', 200, 0.05]] : []),
    next: (p, s, m) => { const n = supplyState(s, m, 2.4, '16'); const pins = ['4', '5', '6', '7', '9', '10', '11', '12']; let low = false; if (n.on) for (let i = 0; i < 8; i++) if (p.props['o' + i] && m.v(pins[i]) < n.vcc / 2) low = true; return { ...n, intLow: n.on && low }; },
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('16'); r.in = ['4', '5', '6', '7', '9', '10', '11', '12'].map(pin => m.v(pin) > (m.v('16') || 5) / 2); r.intLow = p.state.intLow; },
    panel: (p, r, u) => [0, 1, 2, 3, 4, 5, 6, 7].map(i => u.toggle('o' + i, `P${i}`, 'HIGH', 'LOW')).join('') + u.supply(r) + u.row('INT', r.intLow ? 'LOW - input changed' : 'HIGH') + note('An 8-bit I2C I/O expander. A pin set HIGH is weakly pulled up and can be pulled low by a button; a pin set LOW is strongly driven low. INT (pin 13) is open-drain and pulls LOW when a HIGH pin is pulled low.'),
    meter: (p, r) => (!r.powered ? noPower : [r.intLow ? 'INT LOW' : 'I/O ok', r.intLow ? 'on' : undefined]),
  },
  a4988: {
    ...powered('vdd', 'gnd', 6), props: { jog: false }, needs: [['vdd'], ['gnd'], ['vmot']], state0: () => ({ on: false, vcc: 5, vmot: 0, enabled: false, steps: 0, prevStep: false, ms: 0, angle: 0, dir: 1 }),
    base: () => [['p', 'vdd', 'gnd', 20000, 0], ['g2', 'gnd2', 'gnd', 0.01, 0], ['pu_slp', 'vdd', 'slp', 100000, 0], ...['step', 'dir', 'ms1', 'ms2', 'ms3', 'en', 'rst'].map(pin => ['pd_' + pin, pin, 'gnd', pin === 'rst' ? 1e7 : 100000, 0])],
    live: (p, s) => (s.enabled && s.on ? [['ca', '1a', '1b', 1.5, s.vmot * Math.cos(s.angle ?? 0)], ['cb', '2a', '2b', 1.5, s.vmot * Math.sin(s.angle ?? 0)]] : []),
    next: (p, s, m) => {
      const n = supplyState(s, m, 3, 'vdd'), vmot = Math.max(0, m.d('vmot', 'gnd')), enabled = n.on && vmot > 7 && m.v('en') < n.vcc / 2 && m.v('slp') > n.vcc / 2 && m.v('rst') > n.vcc / 2;
      const dir = m.v('dir') > n.vcc / 2 ? 1 : -1;
      const stepHigh = m.v('step') > n.vcc / 2 || !!p.props.jog, ms = [m.v('ms1'), m.v('ms2'), m.v('ms3')].reduce((sum, v, i) => sum + (v > n.vcc / 2 ? 1 << i : 0), 0), parts = ms === 7 ? 16 : [1, 2, 4, 8][ms & 3];
      const move = enabled && stepHigh && !s.prevStep;
      return { ...s, ...n, vmot, enabled, steps: (s.steps ?? 0) + (move ? 1 : 0), prevStep: stepHigh, ms, dir, angle: (s.angle ?? 0) + (move ? dir * (Math.PI / 100) / parts : 0) };
    },
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('vdd'); r.vmot = p.state.vmot; r.enabled = p.state.enabled; r.steps = p.state.steps; r.ms = p.state.ms; r.angle = p.state.angle ?? 0; r.dir = p.state.dir ?? 1; },
    panel: (p, r, u) => u.supply(r) + u.row('Motor supply', u.V(r.vmot)) + u.row('Driver', r.enabled ? 'Enabled' : 'Disabled') + u.row('Microstep', r.ms === 7 ? '1/16' : ['full', '1/2', '1/4', '1/8'][(r.ms ?? 0) & 3]) + u.row('STEP pulses counted', r.steps ?? 0) + u.row('Rotor angle', `${Math.round((r.angle ?? 0) * 180 / Math.PI) % 360} deg`) + u.toggle('jog', 'STEP pulse (test)', 'High', 'Low') + note('An A4988 bipolar stepper driver carrier. Leave EN LOW, join RST to SLP (SLP is pulled HIGH on the board), connect VMOT to 8-35 V and pulse STEP with DIR set. MS1 HIGH gives half steps, MS2 quarter steps, MS1 and MS2 eighth steps and all three sixteenth steps. Wire 1A/1B to one stepper coil and 2A/2B to the other: the outputs follow the rotor angle in this editor, so pulsing STEP turns the motor. Use the STEP pulse button here or wire a switch or sketch to the STEP pin.'),
    meter: (p, r) => (!r.powered ? noPower : [r.enabled ? `steps ${r.steps}` : 'disabled', r.enabled ? 'on' : undefined]),
    burn: m => (m.joined('vmot', 'gnd') || m.joined('vmot', 'gnd2') ? back(m.V('vmot') - m.V('gnd')) ?? over('volts', m.V('vmot') - m.V('gnd'), 35) : null),
  },
  tb6612: {
    ...powered('vcc', 'gnd', 6), props: {}, needs: [['vcc'], ['gnd'], ['vm']], state0: () => ({ on: false, vcc: 5, vm: 0, a: 'Z', b: 'Z' }),
    base: () => [['p', 'vcc', 'gnd', 20000, 0], ['g2', 'gnd2', 'gnd', 0.01, 0], ['g3', 'gnd3', 'gnd', 0.01, 0], ...['pwma', 'ain1', 'ain2', 'stby', 'bin1', 'bin2', 'pwmb'].map(pin => ['d_' + pin, pin, 'gnd', 200000, 0])],
    live: (p, s) => {
      if (!s.on) return []; const out = [], set = (pins, code) => { if (code === 'F') out.push([pins[0], 'gnd', 0.5, s.vm], [pins[1], 'gnd', 0.5, 0.05]); else if (code === 'R') out.push([pins[0], 'gnd', 0.5, 0.05], [pins[1], 'gnd', 0.5, s.vm]); else if (code === 'B') out.push([pins[0], 'gnd', 0.5, 0.05], [pins[1], 'gnd', 0.5, 0.05]); };
      set(['ao1', 'ao2'], s.a); set(['bo1', 'bo2'], s.b); return out.map(([pin, ref, ohms, volts], i) => [`o${i}`, pin, ref, ohms, clamp(volts, 0, 15)]);
    },
    next: (p, s, m) => {
      const n = supplyState(s, m, 2.7, 'vcc'), vm = Math.max(0, m.d('vm', 'gnd')), stby = m.v('stby') > n.vcc / 2;
      const code = (pwm, i1, i2) => { if (!n.on || !stby || !pwm) return 'Z'; return i1 && !i2 ? 'F' : !i1 && i2 ? 'R' : i1 && i2 ? 'B' : 'C'; };
      return { ...n, vm, a: code(m.v('pwma') > n.vcc / 2, m.v('ain1') > n.vcc / 2, m.v('ain2') > n.vcc / 2), b: code(m.v('pwmb') > n.vcc / 2, m.v('bin1') > n.vcc / 2, m.v('bin2') > n.vcc / 2) };
    },
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('vcc'); r.vm = p.state.vm; r.a = p.state.a; r.b = p.state.b; },
    panel: (p, r, u) => u.supply(r) + u.row('Motor supply', u.V(r.vm)) + u.row('Motor A', r.a === 'F' ? 'Forward' : r.a === 'R' ? 'Reverse' : r.a === 'B' ? 'Brake' : r.a === 'C' ? 'Coast' : 'Off (high-Z)') + u.row('Motor B', r.b === 'F' ? 'Forward' : r.b === 'R' ? 'Reverse' : r.b === 'B' ? 'Brake' : r.b === 'C' ? 'Coast' : 'Off (high-Z)') + note('A dual H-bridge motor driver. STBY must be HIGH. For motor A, AIN1/AIN2 set direction and PWMA enables it; AO1/AO2 drive the motor. Motor B uses BIN1/BIN2, PWMB and BO1/BO2. VM is the motor supply up to 15 V.'),
    meter: (p, r, u) => (r.powered ? [`A ${r.a} · B ${r.b} · ${u.V(r.vm ?? 0)}`, (r.a !== 'Z' || r.b !== 'Z') ? 'on' : undefined] : noPower),
    burn: m => (['gnd', 'gnd2', 'gnd3'].some(g => m.joined('vm', g)) ? back(m.V('vm') - m.V('gnd')) ?? over('volts', m.V('vm') - m.V('gnd'), 15) : null),
  },
  tl431: {
    props: {}, needs: [['ref'], ['anode'], ['cathode']], state0: () => ({ set: 2.5, ref: -1, active: false }),
    base: () => [['r', 'ref', 'anode', 2.5e6, 0]], live: (p, s) => [['', 'cathode', 'anode', 0.3, s.set, true]],
    next: (p, s, m) => {
      const ref = m.d('ref', 'anode'), v = m.d('cathode', 'anode'), active = m.i('') > 1e-5;
      if (Math.abs(ref - 2.5) < 2e-3) return { ...s, ref, active };
      const stuck = Math.abs(ref - s.ref) < 1e-4;                                    // REF does not follow the cathode: it is used as a switch
      const set = stuck ? (ref > 2.5 ? 2 : 36) : clamp(s.set + v * 2.5 / Math.max(ref, 0.05) - v, 2, 36);
      return { set: Math.abs(set - s.set) < 1e-4 ? s.set : set, ref, active };
    },
    read: (p, r, m) => { r.active = p.state.active; r.voltage = m.d('cathode', 'anode'); r.ref = m.d('ref', 'anode'); },
    panel: (p, r, u) => u.row('State', r.active ? 'Conducting' : 'Off') + u.row('Cathode to anode', u.V(r.voltage)) + u.row('Reference', u.V(r.ref)) + u.row('Current', u.I(Math.abs(r.current ?? 0))) + note('A TL431 shunt reference. It takes just enough current to keep REF 2.5 V above the anode. Join REF to the cathode for 2.5 V, or feed REF from a divider between cathode and anode for more: two equal resistors give 5 V. Feed the cathode from + through 220 Ω to 1 kΩ.'),
    meter: (p, r, u) => (r.active ? [`${u.V(r.voltage)} ref`, 'on'] : ['off']), burn: m => over('amps', Math.abs(m.I('p')), 0.1) ?? over('volts', m.V('cathode') - m.V('anode'), 37),
  },
  lm3914: {
    ...powered('3', '2', 25), props: {}, needs: [['3'], ['2'], ['5']], state0: () => ({ on: false, vcc: 5, count: 0, mode: 'dot', level: 0, sink: '' }),
    base: () => [['p', '3', '2', 1000, 0], ['sig', '5', '2', 1e6, 0], ['div', '6', '4', 12000, 0], ['rlo', '4', '2', 1e6, 0], ['adj', '8', '2', 1e6, 0]],
    live: (p, s) => {
      if (!s.on) return [];
      const ohms = s.sink.split(','), out = [['ref', '7', '8', 10, 1.25]];
      LM3914_LEDS.forEach((pin, k) => { if (s.mode === 'bar' ? k < s.count : k === s.count - 1) out.push([`l${k}`, pin, '2', +ohms[k] || 300, 0]); });
      return out;
    },
    next: (p, s, m) => {
      const n = supplyState(s, m, 3, '3');
      if (!n.on) return { ...n, count: 0, mode: 'dot', level: 0, sink: '' };
      const lo = m.d('4', '2'), span = m.d('6', '4'), level = span > 0.02 ? clamp((m.d('5', '2') - lo) / span, 0, 1) : 0;
      const sink = LM3914_LEDS.map(pin => Math.round(clamp(m.d(pin, '2') / 0.01, 20, 1e5))).join();     // each output takes a steady 10 mA
      return { ...n, level: Math.abs(level - s.level) < 1e-4 ? s.level : level, count: Math.floor(level * 10 + 0.05), mode: m.d('9', '2') > n.vcc - 0.4 ? 'bar' : 'dot', sink };
    },
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('3'); r.count = p.state.count; r.mode = p.state.mode; r.level = p.state.level; r.ref = m.d('7', '8'); },
    panel: (p, r, u) => u.supply(r) + u.row('Mode', r.mode === 'bar' ? 'Bar' : 'Dot') + u.row('Signal level', `${Math.round((r.level ?? 0) * 100)} %`) + u.row('LEDs lit', r.count ?? 0) + note('A 10-step linear LED display driver. The signal on pin 5 is compared with a divider between RLO (pin 4) and RHI (pin 6). REFOUT (pin 7) gives 1.25 V above REFADJ (pin 8), so join pin 6 to 7 and pins 4 and 8 to GND for a 0 to 1.25 V meter. Each output on pins 1 and 18-10 takes about 10 mA from an LED cathode. Tie MODE (pin 9) to V+ for bar mode; leave it open for dot mode.'),
    meter: (p, r) => (!r.powered ? noPower : [`${r.count ?? 0}/10 ${r.mode}`, (r.count ?? 0) > 0 ? 'on' : undefined]),
  },
  ds1307: {
    ...powered('8', '4', 6), props: { time: '12:00', sqw: false }, needs: [['8'], ['4']], state0: () => ({ on: false, vcc: 5 }),
    base: () => [['p', '8', '4', 20000, 0]], live: (p, s) => (s.on && p.props.sqw ? [['q', '7', '4', 200, 0.05]] : []),
    next: (p, s, m) => supplyState(s, m, 4.4, '8'),
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('8'); r.time = String(p.props.time ?? '12:00').slice(0, 8); r.sqw = !!p.props.sqw; },
    panel: (p, r, u) => `<div class="label">Time</div><div class="chips"><input data-textprop="time" maxlength="8" value="${String(p.props.time ?? '12:00').replace(/"/g, '&quot;')}" style="width:90px"></div>` + u.toggle('sqw', 'SQW output', 'LOW', 'Off') + u.supply(r)
      + u.row('Time', r.time ?? '') + u.row('SQW', r.sqw ? 'LOW' : 'Open (use pull-up)') + note('A DS1307 real-time clock. Connect a 32.768 kHz crystal across X1/X2 (pins 1-2) and a 3 V coin cell from VBAT (pin 3) to GND. It talks I2C on SDA (5) and SCL (6); SQW (7) is an open-drain square-wave output.'),
    meter: (p, r) => (r.powered ? [r.time ?? '--:--', 'on'] : noPower),
  },
  tc4427: {
    ...powered('6', '3', 18), props: {}, needs: [['6'], ['3']], state0: () => ({ on: false, vcc: 0, a: false, b: false }),
    base: () => [['p', '6', '3', 20000, 0], ['da', '2', '3', 1e6, 0], ['db', '4', '3', 1e6, 0]], live: (p, s) => (s.on ? [['oa', '7', '3', 8, s.a ? s.vcc : 0.05], ['ob', '5', '3', 8, s.b ? s.vcc : 0.05]] : []),
    next: (p, s, m) => { const n = supplyState(s, m, 4, '6'); return { ...n, a: n.on && m.v('2') > 1.6, b: n.on && m.v('4') > 1.6 }; },
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('6'); r.a = m.v('7'); r.b = m.v('5'); r.ina = m.v('2'); r.inb = m.v('4'); },
    panel: (p, r, u) => u.supply(r) + u.row('IN A / OUT A', `${u.V(r.ina ?? 0)} / ${u.V(r.a ?? 0)}`) + u.row('IN B / OUT B', `${u.V(r.inb ?? 0)} / ${u.V(r.b ?? 0)}`) + note('A dual non-inverting MOSFET gate driver. Pin 6 is VDD (4.5 to 18 V) and pin 3 is GND. IN A (pin 2) drives OUT A (pin 7) and IN B (pin 4) drives OUT B (pin 5) with strong 1.5 A pulses. A HIGH of 2.4 V is enough on the inputs, whatever VDD is, so a 3.3 V or 5 V board pin can drive a 12 V gate.'),
    meter: (p, r, u) => (r.powered ? [`A ${u.V(r.a ?? 0)} · B ${u.V(r.b ?? 0)}`, 'on'] : noPower),
  },

  // ================================================================ displays
  lcd12864: {
    ...screenBase({ props: { text: 'CircuitForge 3D\n128 x 64 LCD' } }),
    panel: (p, r, u) => textPanel(p, r, u, 'Text to show', 'A 128x64 graphic LCD. Type up to four lines of text; on a real module you draw pixels and text over SPI using SCK, SDA, RST, DC and CS.'),
    meter: (p, r) => (r.powered ? ['128x64 on', 'on'] : ['off']),
    draw(g, p, r) { g.fillStyle = '#0b2a4a'; g.fillRect(0, 0, 256, 160); g.strokeStyle = '#2d6fb8'; g.lineWidth = 10; g.strokeRect(5, 5, 246, 150); const ink = r?.powered ? '#e8f7ff' : '#22415c'; g.fillStyle = ink; g.font = 'bold 17px ui-monospace, Consolas, monospace'; g.textBaseline = 'top'; const lines = String(p.shown ?? p.props.text ?? '').split('\n').slice(0, 4); lines.forEach((ln, i) => g.fillText(ln.slice(0, 16), 16, 18 + i * 32)); },
  },
  ht16k33: {
    ...screenBase({ props: { text: 'CF3D' }, ohms: 10000 }),
    panel: (p, r, u) => textPanel(p, r, u, 'Characters (up to 4)', 'A 4-character 14-segment alphanumeric display with an HT16K33 I2C backpack. Type up to four letters, digits or symbols.'),
    meter: (p, r) => (r.powered ? [String(r.text ?? '').toUpperCase().slice(0, 4) || '----', 'on'] : ['off']),
    draw(g, p, r) { g.fillStyle = '#100606'; g.fillRect(0, 0, 256, 160); const t = String(p.props.text ?? '').toUpperCase().slice(0, 4).padEnd(4, ' '); g.fillStyle = r?.powered ? '#ff3b30' : '#381414'; g.font = 'bold 82px ui-monospace, Consolas, monospace'; g.textBaseline = 'middle'; g.textAlign = 'center'; [...t].forEach((ch, i) => g.fillText(ch, 36 + i * 62, 84)); g.textAlign = 'left'; },
  },
  tm1638: {
    ...screenBase({ props: { text: '12345678' }, ohms: 5000 }),
    panel: (p, r, u) => textPanel(p, r, u, 'Digits (up to 8)', 'An 8-digit 7-segment display with a TM1638 controller. Type up to eight digits or letters to preview the display.'),
    meter: (p, r) => (r.powered ? [String(r.text ?? '').padStart(8, ' ').slice(0, 8), 'on'] : ['off']),
    draw(g, p, r) { g.fillStyle = '#0d0807'; g.fillRect(0, 0, 256, 160); const t = String(p.props.text ?? '').replace(/[^0-9A-Fa-f\-]/g, '').toUpperCase().slice(-8).padStart(8, ' '); sevenText(g, t, 8, 42, 25, 76, 6, r?.powered ? '#ff4a3c' : '#2a1412', '#1a0c0a'); },
  },
  lcd1602_3v3: {
    ...screenBase({ props: { text: '3.3 V LCD\nReady!' }, min: 2.3, ohms: 10000 }),
    panel: (p, r, u) => textPanel(p, r, u, 'Text to show', 'A 16x2 character LCD made for 3.3 V boards. It works the same as the 5 V LCD but needs only 3.3 V on VCC.'),
    meter: (p, r) => (r.powered ? ['LCD 3.3V on', 'on'] : ['off']),
    draw(g, p, r) { g.fillStyle = r?.powered ? '#176a8c' : '#0c2a3d'; g.fillRect(0, 0, 256, 160); g.fillStyle = r?.powered ? '#eefaff' : '#244150'; g.font = 'bold 25px ui-monospace, Consolas, monospace'; g.textBaseline = 'top'; String(p.shown ?? p.props.text ?? '').split('\n').slice(0, 2).forEach((ln, i) => g.fillText(ln.slice(0, 16), 10, 24 + i * 68)); },
  },

  // ================================================================ switches, motors, power and communications
  toggle6: { props: { right: false }, flip: 'right', needs: [['2'], ['5']], base: p => p.props.right ? [['', '2', '3', 0.05, 0], ['b', '5', '6', 0.05, 0]] : [['', '2', '1', 0.05, 0], ['b', '5', '4', 0.05, 0]], read: (p, r) => { r.right = !!p.props.right; r.on = true; r.voltage = 0; }, panel: (p, r, u) => u.toggle('right', 'Lever', 'Right', 'Left') + u.row('Pole 1', r.right ? '2 joined to 3' : '2 joined to 1') + u.row('Pole 2', r.right ? '5 joined to 6' : '5 joined to 4') + note('A 6-pin DPDT toggle switch. Two changeover contacts move together: 2 connects to 1 or 3, and 5 connects to 4 or 6. Click the lever or use the panel to flip it.'), meter: p => [p.props.right ? 'right' : 'left', 'on'],
    pose(p, k) { if (p.tumbler) { const target = p.props.right ? -0.62 : 0.62; p.tumbler.rotation.z += (target - p.tumbler.rotation.z) * Math.min(1, k); } } },
  slide6: { props: { right: false }, flip: 'right', needs: [['2'], ['5']], base: p => p.props.right ? [['', '2', '3', 0.05, 0], ['b', '5', '6', 0.05, 0]] : [['', '2', '1', 0.05, 0], ['b', '5', '4', 0.05, 0]], read: (p, r) => { r.right = !!p.props.right; r.on = true; r.voltage = 0; }, panel: (p, r, u) => u.toggle('right', 'Slide', 'Right', 'Left') + u.row('Pole 1', r.right ? '2 joined to 3' : '2 joined to 1') + u.row('Pole 2', r.right ? '5 joined to 6' : '5 joined to 4') + note('A compact 6-pin DPDT slide switch. The two common pins are 2 and 5; each connects to its left throw (1,4) or right throw (3,6). Click the knob or use the panel to slide it.'), meter: p => [p.props.right ? 'right' : 'left', 'on'],
    pose(p, k) { if (p.slider) { const target = p.props.right ? 0.55 : -0.55; p.slider.position.x += (target - p.slider.position.x) * Math.min(1, k); } } },
  footswitch: { props: { pressed: false }, press: 'pressed', needs: [['p1'], ['p2']], base: p => [['', 'p1', 'p2', p.props.pressed ? 0.05 : 1e6, 0]], read: (p, r, m) => { r.pressed = !!p.props.pressed; r.on = r.pressed; r.voltage = m.d('p1', 'p2'); }, panel: (p, r, u) => u.toggle('pressed', 'Pedal', 'Pressed', 'Released') + u.row('Contacts', r.pressed ? 'Closed' : 'Open') + u.row('Voltage across', u.V(r.voltage)) + note('A momentary foot switch. Its two terminals are joined while the pedal is held down. Click and hold the pedal in simulate mode, or use the button here.'), meter: p => (p.props.pressed ? ['PRESSED', 'on'] : ['open']),
    pose(p, k) { if (p.plunger) { const target = p.props.pressed ? 0.14 : 0; p.plunger.rotation.x += (target - p.plunger.rotation.x) * Math.min(1, k); } } },
  keyswitch: { props: { on: false }, flip: 'on', needs: [['p1'], ['p2']], base: p => [['', 'p1', 'p2', p.props.on ? 0.05 : 1e6, 0]], read: (p, r, m) => { r.on = !!p.props.on; r.voltage = m.d('p1', 'p2'); }, panel: (p, r, u) => u.toggle('on', 'Key', 'Turned on', 'Off') + u.row('Contacts', r.on ? 'Closed' : 'Open') + note('A key-operated switch. Turn the key to close the contacts; it stays in that position until turned back. Click the key or use the panel.'), meter: p => (p.props.on ? ['KEY ON', 'on'] : ['key off']),
    pose(p, k) { if (p.tumbler) { const target = p.props.on ? -Math.PI / 4 : 0; p.tumbler.rotation.y += (target - p.tumbler.rotation.y) * Math.min(1, k); } } },
  pushbutton_illum: {
    shows: true, props: { pressed: false }, press: 'pressed', needs: [['1a', '1b'], ['2a', '2b']],
    base: (p, u) => [['j1', '1a', '1b', 0.01, 0], ['j2', '2a', '2b', 0.01, 0], ...(p.props.pressed ? [['s', '1a', '2a', 0.05, 0]] : []), ['led', 'ledp', 'ledn', u.ledOhms, u.ledVolts('green'), true]],
    read: (p, r, m) => { r.pressed = !!p.props.pressed; r.on = r.pressed; r.ledOn = m.on('led') && !p.burnt; r.ledI = Math.max(0, m.i('led')); r.current = r.ledI; },
    panel: (p, r, u) => u.toggle('pressed', 'Button', 'Pressed', 'Released') + u.row('Switch', r.pressed ? 'Closed (1 joined to 2)' : 'Open') + u.row('LED', r.ledOn ? `On · ${u.I(r.ledI ?? 0)}` : 'Off') + note('A metal panel pushbutton with a green LED ring. Pins 1a/1b and 2a/2b are the two switch sides; pressing joins them. LED+ is the anode of the LED and LED− the cathode.'),
    meter: (p, r, u) => (p.burnt ? ['burnt out', 'bad'] : [r.ledOn ? `LED ${u.I(r.ledI ?? 0)}` : r.pressed ? 'PRESSED' : 'off', r.ledOn || r.pressed ? 'on' : undefined]),
    burn: m => over('amps', Math.abs(m.I('z', '_led')), 0.03),
    pose(p, k, r) { const on = r?.ledOn && !p.burnt; for (const m of p.lensMats) { m.emissive.set('#22ff77'); m.emissiveIntensity = on ? 2.4 : 0; } if (p.plunger) { const base = p.plungerBaseY ?? 1.08; const target = base - (p.props.pressed ? 0.12 : 0); p.plunger.position.y += (target - p.plunger.position.y) * Math.min(1, k); } },
  },
  relay2: {
    ...powered('vcc', 'gnd', 6), props: {}, needs: [['vcc'], ['gnd'], ['in1', 'in2']], state0: () => ({ on: false, vcc: 5, on1: false, on2: false }),
    base: () => [['d1', 'in1', 'gnd', 1e5, 0], ['d2', 'in2', 'gnd', 1e5, 0]],
    live: (p, s) => {
      const o1 = s.on1, o2 = s.on2;
      return [['c1', 'com1', o1 ? 'no1' : 'nc1', o1 ? 0.05 : 1e7, 0], ['c1b', 'com1', o1 ? 'nc1' : 'no1', o1 ? 1e7 : 0.05, 0],
        ['c2', 'com2', o2 ? 'no2' : 'nc2', o2 ? 0.05 : 1e7, 0], ['c2b', 'com2', o2 ? 'nc2' : 'no2', o2 ? 1e7 : 0.05, 0],
        ['coil1', 'vcc', 'gnd', o1 ? 70 : 1e5, 0], ['coil2', 'vcc', 'gnd', o2 ? 70 : 1e5, 0]];
    },
    next: (p, s, m) => { const n = supplyState(s, m, 3.5); return { ...n, on1: n.on && m.v('in1') > n.vcc / 2, on2: n.on && m.v('in2') > n.vcc / 2 }; },
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('vcc'); r.on1 = p.state.on1; r.on2 = p.state.on2; },
    panel: (p, r, u) => u.supply(r) + u.row('Relay 1', r.on1 ? 'ON · COM1 joined to NO1' : 'off · COM1 joined to NC1') + u.row('Relay 2', r.on2 ? 'ON · COM2 joined to NO2' : 'off · COM2 joined to NC2') + note('Two relays with optocoupler inputs. Drive IN1 or IN2 HIGH to energise a relay. The contacts are isolated: COM is joined to NO when on and to NC when off.'),
    meter: (p, r) => (!r.powered ? noPower : [`${r.on1 ? 1 : 0}${r.on2 ? 1 : 0} relays on`, (r.on1 || r.on2) ? 'on' : undefined]),
  },
  ssr: {
    props: {}, needs: [['inp'], ['inn'], ['out1'], ['out2']], state0: () => ({ on: false }),
    base: () => [['led', 'inp', 'inn', 800, 1.1, true]], live: (p, s) => [['sw', 'out1', 'out2', s.on ? 0.2 : 1e7, 0]],
    next: (p, s, m) => ({ on: m.d('inp', 'inn') > 2.9 }),
    read: (p, r, m) => { r.on = p.state.on; r.voltage = m.d('inp', 'inn'); r.load = m.d('out1', 'out2'); r.current = Math.abs(m.i('sw')); },
    panel: (p, r, u) => u.row('Control voltage', u.V(r.voltage)) + u.row('State', r.on ? 'ON - output switch closed' : 'Off - output open') + u.row('Load current', u.I(r.current ?? 0)) + note('A solid-state relay. 3 V or more, with + on IN+ and - on IN-, turns the output switch between OUT1 and OUT2 on. The control input draws about 5 mA through its internal resistor.'),
    meter: (p, r, u) => (r.on ? [`ON · ${u.I(r.current ?? 0)}`, 'on'] : ['off']),
    burn: m => over('volts', Math.abs(m.V('inp') - m.V('inn')), 32) ?? over('amps', Math.abs(m.I('z', '_sw')), 5),
  },
  solenoidvalve: load({ ohms: 30, on: 0.28, max: 15, oneWay: false, words: ['Open', 'Closed', 'flowing', 'closed'], text: 'A 12 V solenoid water valve. When current flows in its coil, the valve opens and water flows. Use a relay or MOSFET and a flyback diode; never power it from a board pin.' }),
  motor_encoder: {
    shows: true, gnd: 'gnd', props: {}, needs: [['pos'], ['neg'], ['vcc'], ['gnd'], ['a'], ['b']], state0: () => ({ on: false, vcc: 5, dir: 0, a: false, b: false }),
    base: () => [['', 'pos', 'neg', 12, 0], ['e', 'vcc', 'gnd', 10000, 0]],
    live: (p, s) => (s.on ? [['oa', 'a', 'gnd', 200, s.a ? s.vcc : 0.05], ['ob', 'b', 'gnd', 200, s.b ? s.vcc : 0.05]] : []),
    next: (p, s, m) => { const n = supplyState(s, m, 3, 'vcc'), dir = Math.sign(m.d('pos', 'neg')); return { ...n, dir, a: n.on && dir > 0, b: n.on && dir < 0 }; },
    read: (p, r, m) => { r.poweredEnc = p.state.on; r.voltage = m.d('pos', 'neg'); r.on = Math.abs(r.current ?? 0) > 0.02; r.dir = p.state.dir || Math.sign(r.current ?? 0); r.encA = p.state.a; r.encB = p.state.b; r.voltageA = m.v('a'); r.voltageB = m.v('b'); },
    panel: (p, r, u) => u.row('Motor', r.on ? (r.dir > 0 ? 'Spinning forward' : 'Spinning backwards') : 'Stopped') + u.row('Voltage', u.V(r.voltage)) + u.row('Current', u.I(Math.abs(r.current ?? 0))) + u.row('Encoder A / B', `A ${r.voltageA > 2.5 ? 'HIGH' : 'low'} · B ${r.voltageB > 2.5 ? 'HIGH' : 'low'}`) + note('A TT gear motor with a Hall encoder on the back. In this editor the encoder gives a steady direction signal: A is HIGH when the wheel turns forward and B is HIGH when it turns backwards. A real encoder gives fast pulses on both channels.'),
    meter: (p, r, u) => (r.on ? [`${r.dir > 0 ? '>>' : '<<'} ${u.I(Math.abs(r.current ?? 0))}`, 'on'] : ['stopped']),
    burn: m => over('volts', Math.abs(m.V('pos') - m.V('neg')), 13) ?? (m.joined('vcc', 'gnd') ? back(m.V('vcc') - m.V('gnd')) ?? over('volts', m.V('vcc') - m.V('gnd'), 6.5) : null),
    pose(p, k, r, u) { const target = Math.max(-1, Math.min(1, (r?.current ?? 0) / 0.3)) * 24; p.spin = (p.spin ?? 0) + (target - (p.spin ?? 0)) * Math.min(1, u.dt * 4); if (p.rotor && u.dt) p.rotor.rotation.x += p.spin * u.dt; },
  },
  stepper_nema17: {
    shows: true, props: {}, needs: [['a1'], ['a2'], ['b1'], ['b2']], base: () => [['a', 'a1', 'a2', 30, 0], ['b', 'b1', 'b2', 30, 0]], live: () => [],
    read: (p, r, m) => { const ia = m.i('a'), ib = m.i('b'); r.a = Math.abs(ia); r.b = Math.abs(ib); r.ia = ia; r.ib = ib; r.current = r.a + r.b; r.on = r.current > 0.05; r.angle = r.on ? Math.atan2(ib, ia) : null; },
    panel: (p, r, u) => u.row('Coil A current', u.I(r.a ?? 0)) + u.row('Coil B current', u.I(r.b ?? 0)) + u.row('State', r.on ? 'Holding' : 'Free') + u.row('Rotor angle', r.angle == null ? '-' : `${Math.round(r.angle * 180 / Math.PI)} deg`) + note('A bipolar NEMA 17 stepper motor with two 30 ohm coils: A1-A2 and B1-B2. It needs an A4988 or similar stepper driver. The rotor lines up with the coil currents; drive the two coils through a stepper driver and pulse STEP to turn it.'),
    meter: (p, r, u) => (r.on ? [`holding ${u.I(r.current ?? 0)}`, 'on'] : ['free']),
    burn: m => over('amps', Math.max(Math.abs(m.I('z', '_a')), Math.abs(m.I('z', '_b'))), 2),
    pose(p, k, r, u) { if (r?.on && r.angle != null && p.rotor) { let cur = p.stepperAngle ?? r.angle; const d = Math.atan2(Math.sin(r.angle - cur), Math.cos(r.angle - cur)); cur += d * Math.min(1, (u?.dt ?? 1) * 10); p.stepperAngle = cur; p.rotor.rotation.y = cur; } },
  },
  peristalticpump: load({ ohms: 34, on: 0.17, max: 13, oneWay: true, words: ['Pumping', 'Stopped', 'pumping', 'stopped'], text: 'A 12 V peristaltic pump. It runs on 12 V and needs a MOSFET or relay; it draws about 0.35 A. The rollers squeeze the tube, so only the tube touches the liquid.', pose(p, k, r, u) { const to = r?.on ? Math.min(1, r.current / 0.35) * 26 : 0; p.spin = (p.spin ?? 0) + (to - (p.spin ?? 0)) * Math.min(1, u.dt * 2.5); if (p.rotor && u.dt) p.rotor.rotation.y += p.spin * u.dt; } }),
  siren: load({ ohms: 24, on: 0.25, max: 15, oneWay: true, words: ['Sounding', 'Silent', 'sounding', 'silent'], text: 'A 12 V electronic alarm siren. It draws about 0.5 A and makes a loud wail whenever power is applied. Switch it with a relay or transistor, never directly from a board pin.' }),
  lipo4s: cell(14.8, 0.15, 10, 'A four-cell lithium-polymer battery pack: <b>14.8 V</b> nominal and 5000 mAh. It is used for larger robot cars and drones. Never short a LiPo or let a cell go below 3.0 V; charge it only with a LiPo balance charger.'),
  lipo6s: cell(22.2, 0.2, 10, 'A six-cell lithium-polymer battery pack: <b>22.2 V</b> nominal and 5000 mAh. It powers large drones and powerful robot motors. Never short a LiPo or let a cell go below 3.0 V; charge it only with a balance charger.'),
  tp4056: {
    props: { charge: true }, needs: [['inp'], ['inn'], ['bp'], ['bn']], state0: () => ({ on: false, draw: 0 }),
    live: (p, s) => (s.on && p.props.charge ? [['', 'bp', 'bn', 0.4, 4.2], ['in', 'inp', 'inn', 1e5, 0, false, Math.max(0.001, s.draw)]] : []),
    next: (p, s, m) => { const vin = m.d('inp', 'inn'), on = vin > 4.3; if (!on || !p.props.charge) return { on, draw: 0 }; const want = clamp(-m.i('') / 1.0, 0, 1.0), draw = s.on ? s.draw + (want - s.draw) * 0.7 : want; return { on, draw: Math.abs(draw - s.draw) < 2e-4 ? s.draw : draw }; },
    read: (p, r, m) => { r.powered = p.state.on; r.vin = m.d('inp', 'inn'); r.voltage = m.d('bp', 'bn'); r.charging = p.state.on && !!p.props.charge; r.current = p.state.on ? Math.abs(r.current ?? 0) : 0; },
    panel: (p, r, u) => u.toggle('charge', 'Charger', 'Charging', 'Off') + u.row('Input', u.V(r.vin)) + u.row('Battery terminals', u.V(r.voltage)) + u.row('State', r.charging ? 'Charging at 4.2 V' : r.powered ? 'Off' : 'No input') + u.row('Charge current', u.I(r.current ?? 0)) + note('A TP4056 1S Li-ion charger module. Feed IN+ and IN- from 5 V through the USB socket; B+ and B- give 4.2 V to a single Li-ion cell. In this editor it acts as a 4.2 V charger supply when enabled.'),
    meter: (p, r, u) => (r.charging ? [`charging · ${u.I(r.current ?? 0)}`, 'on'] : r.powered ? ['charger off'] : noPower),
    burn: m => back(m.V('inp') - m.V('inn')) ?? over('volts', Math.abs(m.V('inp') - m.V('inn')), 9),
  },
  lm7809: fixedReg100({ volts: 9, drop: 2, maxv: 35, text: 'A 7809 fixed 9 V linear regulator. It needs at least 2 V more at IN than it gives at OUT, so feed it 11 V or more. The extra voltage becomes heat.' }),
  lm7812: fixedReg100({ volts: 12, drop: 2, maxv: 35, text: 'A 7812 fixed 12 V linear regulator. Feed IN from 14 V or more and take 12 V from OUT. It can give about 1 A and gets warm under load.' }),
  sla12: cell(12, 0.03, 40, 'A sealed lead-acid battery: <b>12 V</b>, 7 Ah. It gives a very steady 12 V and can supply many amps for pumps, linear actuators and robots. Always fuse the positive lead; a real one can deliver hundreds of amps into a short.'),
  wall12v: cell(12, 0.15, 3, 'A 12 V 2 A wall adapter. It gives a steady 12 V for relays, pumps, fans and actuators. Check the polarity of a real barrel plug, and never short it.'),
  buckboost: {
    props: { volts: 12 }, needs: [['inp'], ['inn'], ['outn'], ['outp']], state0: () => ({ on: false, draw: 0, vout: 0 }),
    base: () => [['g', 'inn', 'outn', 0.01, 0]],
    live: (p, s) => (s.on ? [['', 'outp', 'outn', 0.06, s.vout], ['in', 'inp', 'inn', 1e5, 0, false, Math.max(0.001, s.draw)]] : [['pass', 'inp', 'outp', 0.3, 0.7, true]]),
    next: (p, s, m) => { const vin = m.d('inp', 'inn'), set = clamp(num(p.props.volts, 12), 4, 35), on = vin > 3.5; if (!on) return { on: false, draw: 0, vout: 0 }; const want = clamp(-m.i('') * set / (0.85 * Math.max(vin, 0.5)), 0, 4), draw = s.on ? s.draw + (want - s.draw) * 0.7 : want; return { on, draw: Math.abs(draw - s.draw) < 2e-4 ? s.draw : draw, vout: set }; },
    read: (p, r, m) => { r.powered = p.state.on; r.vin = m.d('inp', 'inn'); r.voltage = m.d('outp', 'outn'); r.current = p.state.on ? Math.abs(r.current ?? 0) : 0; r.input = p.state.draw; },
    panel: (p, r, u) => u.slider('volts', 'Output voltage', ' V', 4, 35, clamp(num(p.props.volts, 12), 4, 35), 0.5) + u.row('Input', u.V(r.vin)) + u.row('Output', u.V(r.voltage)) + u.row('Output current', u.I(r.current ?? 0)) + u.row('Input current', u.I(r.input ?? 0)) + note('An adjustable buck-boost DC-DC converter. It accepts 3.5-32 V and gives the output set by the slider, from 4 to 35 V. The output can be higher or lower than the input.'),
    meter: (p, r, u) => (r.powered ? [`${u.V(r.voltage ?? 0)} · ${u.I(r.current ?? 0)}`, 'on'] : ['off']),
    burn: m => back(m.V('inp') - m.V('inn')) ?? over('volts', Math.abs(m.V('inp') - m.V('inn')), 36),
    pose(p, k) { if (p.knob) { const target = -(clamp(num(p.props.volts, 12), 4, 35) - 4) / 31 * Math.PI * 1.5; p.knob.rotation.y += (target - p.knob.rotation.y) * Math.min(1, k); } },
  },
  esp01: i2cSensor({
    props: { connected: false }, min: 2.9, max: 3.9,
    fill: (p, r) => { r.connected = !!p.props.connected; },
    panel: (p, r, u) => u.toggle('connected', 'Wi-Fi', 'Connected', 'Off') + u.supply(r) + u.row('State', r.connected ? 'Connected to Wi-Fi' : 'Not connected') + note('An ESP-01 Wi-Fi module. It needs a clean 3.3 V supply and CH_PD HIGH; TXD/RXD are 3.3 V serial. Click it to connect or disconnect.'),
    meter: (p, r) => [`${r.connected ? 'Wi-Fi ON' : 'Wi-Fi off'}`, 'on'],
  }),
  hm10: { ...i2cSensor({
    props: { connected: false }, min: 3,
    fill: (p, r) => { r.connected = !!p.props.connected; },
    panel: (p, r, u) => u.toggle('connected', 'Bluetooth', 'Phone connected', 'Advertising') + u.supply(r) + u.row('STATE', r.connected ? 'HIGH' : 'LOW') + note('An HM-10 Bluetooth Low Energy serial module. Wire TXD to the board RX and RXD to the board TX. Click it to connect or advertise.'),
    meter: (p, r) => [`${r.connected ? 'BLE connected' : 'BLE advertising'}`, 'on'],
  }), live: (p, s) => (s.on ? [['st', 'state', 'gnd', 200, p.props.connected ? Math.min(3.3, s.vcc) : 0.05]] : []) },
  hc06: i2cSensor({
    props: { connected: false }, min: 3,
    fill: (p, r) => { r.connected = !!p.props.connected; },
    panel: (p, r, u) => u.toggle('connected', 'Bluetooth', 'Paired', 'Waiting') + u.supply(r) + u.row('State', r.connected ? 'Paired' : 'Not paired') + note('An HC-06 Bluetooth serial module. Pair it from a phone and exchange serial text. Click it to pair or disconnect.'),
    meter: (p, r) => [`${r.connected ? 'paired' : 'waiting'}`, 'on'],
  }),
  gsm: {
    ...powered('vcc', 'gnd', 4.6), props: { registered: false, signal: 18, ring: false }, needs: [['vcc'], ['gnd'], ['txd'], ['rxd']], state0: () => ({ on: false, vcc: 4 }),
    base: () => [['p', 'vcc', 'gnd', 20000, 0]], live: (p, s) => (s.on ? [['ri', 'ri', 'gnd', 200, p.props.ring ? 0.05 : s.vcc]] : []),
    next: (p, s, m) => supplyState(s, m, 3.4),
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('vcc'); r.registered = !!p.props.registered; r.signal = clamp(Math.round(num(p.props.signal, 18)), 0, 31); r.ring = !!p.props.ring; r.ri = m.v('ri'); },
    panel: (p, r, u) => u.toggle('registered', 'Network', 'Registered', 'No service') + u.slider('signal', 'Signal strength', ' /31', 0, 31, clamp(Math.round(num(p.props.signal, 18)), 0, 31)) + u.toggle('ring', 'Incoming call', 'Ringing', 'Idle') + u.supply(r)
      + u.row('RI', !r.powered ? '-' : r.ring ? 'LOW - ringing' : 'HIGH') + note('A SIM800L GSM module. It needs 3.4-4.4 V at up to 2 A from a dedicated supply. TXD/RXD are 3.3 V serial. RI goes LOW during an incoming call.'),
    meter: (p, r) => (!r.powered ? noPower : r.registered ? [`GSM · ${r.signal}/31`, 'on'] : ['no service']),
  },
  lora: {
    ...powered('vcc', 'gnd', 3.9), props: { message: false, rssi: -80 }, needs: [['vcc'], ['gnd']], state0: () => ({ on: false, vcc: 3.3 }),
    base: () => [['p', 'vcc', 'gnd', 20000, 0]], live: (p, s) => (s.on ? [['d', 'dio0', 'gnd', 200, p.props.message ? s.vcc : 0.05]] : []),
    next: (p, s, m) => supplyState(s, m, 2.7),
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('vcc'); r.message = !!p.props.message; r.rssi = clamp(Math.round(num(p.props.rssi, -80)), -130, -20); r.dio0 = m.v('dio0'); },
    panel: (p, r, u) => u.toggle('message', 'Packet', 'Packet received', 'Listening') + u.slider('rssi', 'Signal strength', ' dBm', -130, -20, clamp(Math.round(num(p.props.rssi, -80)), -130, -20)) + u.supply(r)
      + u.row('DIO0', !r.powered ? '-' : r.message ? 'HIGH - packet ready' : 'LOW') + note('An SX1278 LoRa module on the 433 MHz band. Wire VCC to 3.3 V. NSS, SCK, MOSI and MISO are SPI; DIO0 goes HIGH when a packet arrives.'),
    meter: (p, r) => (!r.powered ? noPower : r.message ? [`RX ${r.rssi} dBm`, 'on'] : ['listening']),
  },
  fingerprint: i2cSensor({
    props: { matched: false, id: 1 }, min: 4.1, max: 6.5,
    fill: (p, r) => { r.matched = !!p.props.matched; r.id = clamp(Math.round(num(p.props.id, 1)), 0, 255); },
    panel: (p, r, u) => u.toggle('matched', 'Finger', 'Match found', 'No finger') + u.slider('id', 'Template ID', '', 0, 255, clamp(Math.round(num(p.props.id, 1)), 0, 255)) + u.supply(r)
      + u.row('Result', r.matched ? `Match ID ${r.id}` : 'no match') + note('An R307 optical fingerprint sensor for 4.2 to 6 V, so feed it 5 V. Store fingerprints and search them; TXD/RXD are serial. Click it to place a finger and choose which template it matches.'),
    meter: (p, r) => [`${r.matched ? `ID ${r.id} matched` : 'no finger'}`, r.matched ? 'on' : undefined],
  }),
  flash: i2cSensor({
    props: { locked: false, address: 0, value: 255 }, min: 2.7,
    fill: (p, r) => { r.locked = !!p.props.locked; r.address = clamp(Math.round(num(p.props.address, 0)), 0, 255); r.value = clamp(Math.round(num(p.props.value, 255)), 0, 255); },
    panel: (p, r, u) => u.toggle('locked', 'Write protect', 'Protected', 'Writable') + u.slider('address', 'Address', '', 0, 255, clamp(Math.round(num(p.props.address, 0)), 0, 255)) + u.slider('value', 'Byte', '', 0, 255, clamp(Math.round(num(p.props.value, 255)), 0, 255)) + u.supply(r)
      + u.row('Stored byte', `0x${(r.value ?? 0).toString(16).padStart(2, '0').toUpperCase()}`) + u.row('State', r.locked ? 'Write protected' : 'Writable') + note('A W25Q64 8 MB SPI flash module. It keeps data when powered off and is much faster to write than an EEPROM. Use WP/HOLD HIGH for normal use.'),
    meter: (p, r) => [`${r.locked ? 'locked' : 'ok'} · 0x${(r.address ?? 0).toString(16).padStart(2, '0').toUpperCase()}`, 'on'],
  }),

  // ================================================================ sensors
  mq4: gasSensor({ label: 'Methane', ao: f => 0.08 + 0.84 * f, doAt: 0.45, noteText: 'A tin-oxide sensor for methane and natural gas. <b>AO</b> rises from about 0.4 V towards VCC with gas; <b>DO</b> goes LOW above the trimmer setting. It needs a warm-up and is not a safety-certified detector.', meterOn: 'GAS HIGH', meterOff: 'clean' }),
  mq5: gasSensor({ label: 'LPG', ao: f => 0.08 + 0.84 * f, doAt: 0.45, noteText: 'A tin-oxide sensor for LPG and natural gas. <b>AO</b> rises from about 0.4 V towards VCC with gas; <b>DO</b> goes LOW above the trimmer setting. It needs a warm-up and is not a safety-certified detector.', meterOn: 'GAS HIGH', meterOff: 'clean' }),
  mq8: gasSensor({ label: 'Hydrogen', ao: f => 0.08 + 0.84 * f, doAt: 0.45, noteText: 'A tin-oxide sensor for hydrogen. <b>AO</b> rises from about 0.4 V towards VCC with gas; <b>DO</b> goes LOW above the trimmer setting. It needs a warm-up and is not a safety-certified detector.', meterOn: 'H2 HIGH', meterOff: 'clean' }),
  sharp: analogSensor({
    props: { distance: 10 }, volts: p => { const d = clamp(num(p.props.distance, 10), 10, 80); return 0.13 + 21.7 / d; }, min: 4.4,
    read: (p, r) => { r.distance = clamp(Math.round(num(p.props.distance, 10)), 10, 80); },
    panel: (p, r, u) => u.slider('distance', 'Distance', ' cm', 10, 80, clamp(num(p.props.distance, 10), 10, 80)) + u.supply(r) + u.row('Output', u.V(r.voltage)) + u.row('Distance', `${r.distance} cm`) + note('A Sharp GP2Y0A21 infrared distance sensor. Its output is about 2.3 V at 10 cm, 1.2 V at 20 cm and 0.4 V at 80 cm. It is not linear, so use a calibration curve in a sketch.'),
    meter: (p, r, u) => [`${r.distance} cm · ${u.V(r.voltage)}`, 'on'],
  }),
  us100: {
    ...powered('vcc', 'gnd', 6), props: { distance: 100 }, needs: [['vcc'], ['gnd'], ['trig'], ['echo']], state0: () => ({ on: false, vcc: 5, echo: false }),
    base: () => [['p', 'vcc', 'gnd', 1e5, 0]], live: (p, s) => (s.on ? [['e', 'echo', 'gnd', 200, s.echo ? s.vcc : 0.05]] : []),
    next: (p, s, m) => { const n = supplyState(s, m, 2.3); return { ...n, echo: n.on && m.d('trig', 'gnd') > n.vcc / 2 }; },
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('vcc'); r.distance = clamp(Math.round(num(p.props.distance, 100)), 2, 450); r.echo = p.state.echo; },
    panel: (p, r, u) => u.slider('distance', 'Distance', ' cm', 2, 450, clamp(num(p.props.distance, 100), 2, 450)) + u.supply(r) + u.row('ECHO', r.echo ? 'HIGH' : 'LOW') + u.row('Distance', `${r.distance} cm`) + note('An ultrasonic distance sensor like the HC-SR04 that also works at 3.3 V. Wire VCC to 3.3 or 5 V, GND to GND, TRIG and ECHO to two digital pins. A HIGH pulse on TRIG starts a measurement; ECHO goes HIGH while the sound travels. Slide the distance; a sketch reads it with pulseIn or NewPing.'),
    meter: (p, r, u) => (r.powered ? [`${r.distance} cm · echo ${r.echo ? 'HIGH' : 'LOW'}`, 'on'] : noPower),
  },
  pms5003: i2cSensor({
    props: { pm1: 5, pm25: 8, pm10: 12 }, min: 4.4,
    fill: (p, r) => { r.pm1 = clamp(Math.round(num(p.props.pm1, 5)), 0, 1000); r.pm25 = clamp(Math.round(num(p.props.pm25, 8)), 0, 1000); r.pm10 = clamp(Math.round(num(p.props.pm10, 12)), 0, 1000); },
    panel: (p, r, u) => u.slider('pm1', 'PM1.0', ' µg/m³', 0, 500, clamp(num(p.props.pm1, 5), 0, 500)) + u.slider('pm25', 'PM2.5', ' µg/m³', 0, 500, clamp(num(p.props.pm25, 8), 0, 500)) + u.slider('pm10', 'PM10', ' µg/m³', 0, 500, clamp(num(p.props.pm10, 12), 0, 500)) + u.supply(r)
      + u.row('Reading', `${r.pm1} / ${r.pm25} / ${r.pm10} µg/m³`) + note('A laser particulate sensor. A tiny fan draws air past a laser and a photodiode counts scattered light to estimate PM1.0, PM2.5 and PM10. It talks serial at 9600 baud and needs 5 V.'),
    meter: (p, r) => [`PM2.5 ${r.pm25} µg/m³`, 'on'],
  }),
  scd30: i2cSensor({
    props: { co2: 600, temp: 24, humidity: 45 }, min: 3,
    fill: (p, r) => { r.co2 = clamp(Math.round(num(p.props.co2, 600)), 400, 10000); r.temp = clamp(num(p.props.temp, 24), -40, 70); r.humidity = clamp(num(p.props.humidity, 45), 0, 100); },
    panel: (p, r, u) => u.slider('co2', 'CO2', ' ppm', 400, 5000, clamp(num(p.props.co2, 600), 400, 5000), 10) + u.slider('temp', 'Temperature', ' °C', -40, 70, clamp(num(p.props.temp, 24), -40, 70), 0.5) + u.slider('humidity', 'Humidity', ' %', 0, 100, clamp(num(p.props.humidity, 45), 0, 100)) + u.supply(r)
      + u.row('CO2', `${r.co2} ppm`) + u.row('Temperature / RH', `${(r.temp ?? 0).toFixed(1)} °C / ${Math.round(r.humidity ?? 0)} %`) + note('A precise NDIR CO2 sensor with built-in temperature and humidity compensation. It measures 400 to 10000 ppm over I2C.'),
    meter: (p, r) => [`${r.co2} ppm · ${(r.temp ?? 0).toFixed(1)} °C`, 'on'],
  }),
  max6675: i2cSensor({
    props: { temp: 25 }, min: 3, need: [['vcc'], ['gnd'], ['sck'], ['cs'], ['so']],
    fill: (p, r) => { r.temp = clamp(num(p.props.temp, 25), 0, 1024); },
    panel: (p, r, u) => u.slider('temp', 'Thermocouple temperature', ' °C', 0, 1024, clamp(num(p.props.temp, 25), 0, 1024), 1) + u.supply(r) + u.row('Reading', `${(r.temp ?? 0).toFixed(1)} °C`) + note('A K-type thermocouple amplifier. It reads from 0 to 1024 °C and sends a 12-bit value over SPI. The thermocouple wires connect to the screw terminal on the board.'),
    meter: (p, r) => [`${(r.temp ?? 0).toFixed(1)} °C`, 'on'],
  }),
  max31865: i2cSensor({
    props: { temp: 25 }, min: 3, pwr: 'vin', need: [['vin'], ['gnd'], ['sck'], ['sdi'], ['sdo'], ['cs']],
    fill: (p, r) => { r.temp = clamp(num(p.props.temp, 25), -200, 850); },
    panel: (p, r, u) => u.slider('temp', 'RTD temperature', ' °C', -200, 850, clamp(num(p.props.temp, 25), -200, 850), 1) + u.supply(r) + u.row('Reading', `${(r.temp ?? 0).toFixed(1)} °C`) + note('A PT100/PT1000 RTD amplifier. Connect the RTD to the screw terminal and read the temperature over SPI from -200 to 850 °C.'),
    meter: (p, r) => [`${(r.temp ?? 0).toFixed(1)} °C`, 'on'],
  }),
  mpu9250: imu9('An MPU9250 9-axis motion sensor. It has an accelerometer, gyroscope and magnetometer on one chip. Power from 5 V or 3.3 V; AD0 sets the I2C address.'),
  icm20948: imu9('An ICM-20948 9-axis IMU. It measures acceleration, rotation and magnetic heading. Use I2C on SDA/SCL with AD0 low for address 0x68.'),
  ms5611: i2cSensor({
    props: { pressure: 1013.25 }, min: 2.8,
    fill: (p, r) => { const pr = clamp(num(p.props.pressure, 1013.25), 300, 1100); r.pressure = pr; r.altitude = 44330 * (1 - Math.pow(pr / 1013.25, 1 / 5.255)); },
    panel: (p, r, u) => u.slider('pressure', 'Pressure', ' hPa', 300, 1100, clamp(num(p.props.pressure, 1013.25), 300, 1100), 0.1) + u.supply(r) + u.row('Pressure', `${(r.pressure ?? 0).toFixed(2)} hPa`) + u.row('Altitude (rough)', `${(r.altitude ?? 0).toFixed(1)} m`) + note('A high-resolution MS5611 barometer. It measures pressure from 300 to 1100 hPa and can resolve altitude changes of a few centimetres, which makes it popular in drones.'),
    meter: (p, r) => [`${(r.pressure ?? 0).toFixed(1)} hPa`, 'on'],
  }),
  bmp390: i2cSensor({
    props: { pressure: 1013.25, temp: 24 }, min: 2.7,
    fill: (p, r) => { r.pressure = clamp(num(p.props.pressure, 1013.25), 300, 1250); r.temp = clamp(num(p.props.temp, 24), -40, 85); r.altitude = 44330 * (1 - Math.pow(r.pressure / 1013.25, 1 / 5.255)); },
    panel: (p, r, u) => u.slider('pressure', 'Pressure', ' hPa', 300, 1250, clamp(num(p.props.pressure, 1013.25), 300, 1250), 0.1) + u.slider('temp', 'Temperature', ' °C', -40, 85, clamp(num(p.props.temp, 24), -40, 85), 0.1) + u.supply(r)
      + u.row('Pressure', `${(r.pressure ?? 0).toFixed(2)} hPa`) + u.row('Altitude (rough)', `${(r.altitude ?? 0).toFixed(1)} m`) + note('A precise digital barometer and altimeter from Bosch. It measures pressure from 300 to 1250 hPa and temperature from -40 to 85 °C.'),
    meter: (p, r) => [`${(r.pressure ?? 0).toFixed(1)} hPa`, 'on'],
  }),
  bme680: i2cSensor({
    props: { temp: 24, humidity: 45, pressure: 1013.25, gas: 50 }, min: 2.7,
    fill: (p, r) => { r.temp = clamp(num(p.props.temp, 24), -40, 85); r.humidity = clamp(num(p.props.humidity, 45), 0, 100); r.pressure = clamp(num(p.props.pressure, 1013.25), 300, 1100); r.gas = clamp(Math.round(num(p.props.gas, 50)), 0, 100); },
    panel: (p, r, u) => u.slider('temp', 'Temperature', ' °C', -40, 85, clamp(num(p.props.temp, 24), -40, 85), 0.5) + u.slider('humidity', 'Humidity', ' %', 0, 100, clamp(num(p.props.humidity, 45), 0, 100)) + u.slider('pressure', 'Pressure', ' hPa', 300, 1100, clamp(num(p.props.pressure, 1013.25), 300, 1100), 0.5) + u.slider('gas', 'VOC gas', ' %', 0, 100, clamp(num(p.props.gas, 50), 0, 100)) + u.supply(r)
      + u.row('Reading', `${(r.temp ?? 0).toFixed(1)} °C · ${Math.round(r.humidity ?? 0)} % · ${(r.pressure ?? 0).toFixed(1)} hPa`) + note('A four-in-one environmental sensor measuring temperature, humidity, pressure and volatile organic gases. A tiny hot plate inside heats up for the gas reading.'),
    meter: (p, r) => [`${(r.temp ?? 0).toFixed(1)} °C · ${Math.round(r.humidity ?? 0)}%`, 'on'],
  }),
  aht20: i2cSensor({
    props: { temp: 24, humidity: 45 }, min: 2.2,
    fill: (p, r) => { r.temp = clamp(num(p.props.temp, 24), -40, 85); r.humidity = clamp(num(p.props.humidity, 45), 0, 100); },
    panel: (p, r, u) => u.slider('temp', 'Temperature', ' °C', -40, 85, clamp(num(p.props.temp, 24), -40, 85), 0.5) + u.slider('humidity', 'Humidity', ' %', 0, 100, clamp(num(p.props.humidity, 45), 0, 100)) + u.supply(r)
      + u.row('Reading', `${(r.temp ?? 0).toFixed(1)} °C · ${Math.round(r.humidity ?? 0)} %`) + note('A cheap and accurate I2C temperature and humidity sensor. It works from 2.2 to 5.5 V and is a modern replacement for the DHT11.'),
    meter: (p, r) => [`${(r.temp ?? 0).toFixed(1)} °C · ${Math.round(r.humidity ?? 0)}%`, 'on'],
  }),
  sht40: i2cSensor({
    props: { temp: 24, humidity: 45 }, min: 1.7,
    fill: (p, r) => { r.temp = clamp(num(p.props.temp, 24), -40, 125); r.humidity = clamp(num(p.props.humidity, 45), 0, 100); },
    panel: (p, r, u) => u.slider('temp', 'Temperature', ' °C', -40, 125, clamp(num(p.props.temp, 24), -40, 125), 0.1) + u.slider('humidity', 'Humidity', ' %', 0, 100, clamp(num(p.props.humidity, 45), 0, 100), 0.1) + u.supply(r)
      + u.row('Reading', `${(r.temp ?? 0).toFixed(1)} °C · ${Math.round(r.humidity ?? 0)} %`) + note('A high-accuracy digital temperature and humidity sensor. It needs only 1.7 to 3.6 V on the bare chip, and the breakout accepts 5 V logic and power.'),
    meter: (p, r) => [`${(r.temp ?? 0).toFixed(1)} °C · ${Math.round(r.humidity ?? 0)}%`, 'on'],
  }),
  tmp117: i2cSensor({
    props: { temp: 25 }, min: 1.8,
    fill: (p, r) => { r.temp = clamp(num(p.props.temp, 25), -40, 125); },
    panel: (p, r, u) => u.slider('temp', 'Temperature', ' °C', -40, 125, clamp(num(p.props.temp, 25), -40, 125), 0.1) + u.supply(r) + u.row('Reading', `${(r.temp ?? 0).toFixed(2)} °C`) + note('A precision digital thermometer with about 0.1 °C accuracy from -40 to 125 °C. It is used in thermometers, calibration and thermal monitoring.'),
    meter: (p, r) => [`${(r.temp ?? 0).toFixed(2)} °C`, 'on'],
  }),
  tsl2591: i2cSensor({
    props: { lux: 500 }, min: 2.6,
    fill: (p, r) => { r.lux = clamp(Math.round(num(p.props.lux, 500)), 0, 88000); },
    panel: (p, r, u) => u.slider('lux', 'Light', ' lx', 0, 88000, clamp(num(p.props.lux, 500), 0, 88000), 10) + u.supply(r) + u.row('Reading', `${r.lux} lx`) + note('A high-dynamic-range light sensor with separate visible and infrared channels. It measures from moonlight (about 1 lx) to direct sunlight (up to 88000 lx).'),
    meter: (p, r) => [`${r.lux} lx`, 'on'],
  }),
  adxl345: i2cSensor({
    props: { ax: 0, ay: 0, az: 1 }, min: 2.7,
    fill: (p, r) => { for (const k of ['ax', 'ay', 'az']) r[k] = clamp(num(p.props[k], k === 'az' ? 1 : 0), -16, 16); },
    panel: (p, r, u) => u.slider('ax', 'Acceleration X', ' g', -8, 8, clamp(num(p.props.ax, 0), -8, 8), 0.1) + u.slider('ay', 'Acceleration Y', ' g', -8, 8, clamp(num(p.props.ay, 0), -8, 8), 0.1) + u.slider('az', 'Acceleration Z', ' g', -8, 8, clamp(num(p.props.az, 1), -8, 8), 0.1) + u.supply(r)
      + u.row('Reading', `${(r.ax ?? 0).toFixed(2)} / ${(r.ay ?? 0).toFixed(2)} / ${(r.az ?? 0).toFixed(2)} g`) + note('A 3-axis digital accelerometer with selectable ±2, ±4, ±8 and ±16 g ranges. It also detects free-fall, taps and activity. CS HIGH selects I2C.'),
    meter: (p, r) => [`${(r.ax ?? 0).toFixed(1)}g · ${(r.ay ?? 0).toFixed(1)}g`, 'on'],
  }),
  vl53l1x: i2cSensor({
    props: { distance: 500 }, min: 2.7,
    fill: (p, r) => { r.distance = clamp(Math.round(num(p.props.distance, 500)), 40, 4000); },
    panel: (p, r, u) => u.slider('distance', 'Distance', ' mm', 40, 4000, clamp(num(p.props.distance, 500), 40, 4000), 10) + u.supply(r) + u.row('Distance', `${r.distance} mm`) + note('A long-range laser time-of-flight sensor. It measures up to 4 m and works in the dark, with a narrow field of view for drones and robots.'),
    meter: (p, r) => [`${r.distance} mm`, 'on'],
  }),
  as5600: i2cSensor({
    props: { angle: 0 }, min: 3,
    fill: (p, r) => { r.angle = ((num(p.props.angle, 0) % 360) + 360) % 360; },
    panel: (p, r, u) => u.slider('angle', 'Shaft angle', '°', 0, 359, clamp(Math.round(num(p.props.angle, 0)), 0, 359)) + u.supply(r) + u.row('Angle', `${Math.round(r.angle ?? 0)}°`) + note('A contactless 12-bit magnetic rotary encoder. A diametrically magnetised magnet on the end of a shaft turns above the chip and it measures the angle from 0 to 360 degrees.'),
    meter: (p, r) => [`${Math.round(r.angle ?? 0)}°`, 'on'],
  }),
  rcwl0516: {
    ...toggleOutModule({ props: { motion: false }, pin: 'out', label: 'Radar motion', onText: 'Motion detected', offText: 'No motion', top: 3.3, min: 3.9, max: 28, text: 'An RCWL-0516 microwave radar motion sensor. It uses Doppler shift of a 3.2 GHz signal to detect movement through plastic and thin walls. OUT goes HIGH (3.3 V) while motion is detected. Pulling CDS below 0.7 V switches it off; leave it empty to keep it on. 3V3 is an output for a small load.' }),
    state0: () => ({ on: false, vcc: 5, off: false }),
    live: (p, s) => (s.on ? [['o', 'out', 'gnd', 200, p.props.motion && !s.off ? 3.3 : 0.05], ['reg', 'v33', 'gnd', 5, 3.3], ['cds', 'cds', 'gnd', 1e6, 3.3]] : []),
    next: (p, s, m) => { const n = supplyState(s, m, 3.9); return { ...n, off: n.on && s.on && m.v('cds') < 0.7 }; },
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('out'); r.vcc = m.v('vcc'); r.active = !!p.props.motion && !p.state.off; },
  },
  knock: toggleOutModule({ props: { knock: false }, pin: 'out', label: 'Knock', onText: 'Knocked', offText: 'Still', top: 5, min: 3, text: 'A piezo knock sensor module. The piezo disc turns a tap into a voltage pulse, and the comparator on the board sends a digital HIGH to OUT. Click the module to knock it; turn the trimmer on a real board to set sensitivity.' }),
  max4466: analogSensor({
    props: { level: 0 }, volts: (p, s) => 0.5 * s.vcc + 0.35 * s.vcc * pct(p, 'level', 0) / 100, min: 2.4,
    read: (p, r) => { r.level = pct(p, 'level', 0); },
    panel: (p, r, u) => u.slider('level', 'Sound level', ' %', 0, 100, pct(p, 'level', 0)) + u.supply(r) + u.row('OUT', u.V(r.voltage)) + u.row('Sound level', `${Math.round(r.level ?? 0)} %`) + note('A MAX4466 electret microphone amplifier. Its output rests near half the supply and swings above and below it as sound arrives. The tiny trimmer sets the gain.'),
    meter: (p, r, u) => [`level ${Math.round(r.level ?? 0)}% · ${u.V(r.voltage)}`, 'on'],
  }),
  ad8232: {
    ...powered('vcc', 'gnd', 6), props: { bpm: 72, leads: true }, needs: [['vcc'], ['gnd'], ['out']], state0: () => ({ on: false, vcc: 3.3 }),
    base: () => [['p', 'vcc', 'gnd', 20000, 0]],
    live: (p, s) => (s.on ? [['o', 'out', 'gnd', 200, s.vcc * .5], ['lm', 'lom', 'gnd', 200, p.props.leads !== false ? 0.05 : s.vcc], ['lp', 'lop', 'gnd', 200, p.props.leads !== false ? 0.05 : s.vcc]] : []),
    next: (p, s, m) => supplyState(s, m, 3),
    read: (p, r, m) => { r.powered = p.state.on; r.voltage = m.v('vcc'); r.out = m.v('out'); r.bpm = clamp(Math.round(num(p.props.bpm, 72)), 30, 200); r.leads = p.props.leads !== false; r.lom = m.v('lom'); r.lop = m.v('lop'); },
    panel: (p, r, u) => u.slider('bpm', 'Heart rate', ' BPM', 30, 200, clamp(Math.round(num(p.props.bpm, 72)), 30, 200)) + u.toggle('leads', 'Electrodes', 'Attached', 'Off') + u.supply(r) + u.row('OUT', u.V(r.out)) + u.row('Leads off', r.leads ? 'no' : 'YES - check pads') + note('An AD8232 single-lead ECG front end. OUT is an analog heartbeat signal centred near half of 3.3 V. LO- and LO+ go HIGH when an electrode loses contact.'),
    meter: (p, r, u) => (!r.powered ? noPower : r.leads ? [`${r.bpm} BPM · ${u.V(r.out ?? 0)}`, 'on'] : ['leads off']),
  },
  tfmini: i2cSensor({
    props: { distance: 100 }, min: 4,
    fill: (p, r) => { r.distance = clamp(Math.round(num(p.props.distance, 100)), 20, 800); },
    panel: (p, r, u) => u.slider('distance', 'Distance', ' cm', 20, 800, clamp(num(p.props.distance, 100), 20, 800), 5) + u.supply(r) + u.row('Distance', `${r.distance} cm`) + note('A TF-Luna single-point LiDAR. It measures 20 cm to 8 m with infrared light and sends readings over serial at 115200 baud.'),
    meter: (p, r) => [`${r.distance} cm`, 'on'],
  }),
  loadcell: {
    gnd: 'en', props: { weight: 0 }, needs: [['ep'], ['en'], ['ap'], ['an']],
    base: p => { const w = clamp(num(p.props.weight, 0), 0, 20), d = w / 20 * 0.35; return [['r1', 'ep', 'ap', 350 - d, 0], ['r2', 'ap', 'en', 350 + d, 0], ['r3', 'ep', 'an', 350 + d, 0], ['r4', 'an', 'en', 350 - d, 0]]; },
    live: () => [],
    read: (p, r, m) => { r.weight = clamp(num(p.props.weight, 0), 0, 20); r.excitation = m.d('ep', 'en'); r.voltage = m.d('ap', 'an') * 1000; r.bridge = m.d('ep', 'an'); r.current = Math.abs(r.excitation) / 350; },
    panel: (p, r, u) => u.slider('weight', 'Weight on cell', ' kg', 0, 20, clamp(num(p.props.weight, 0), 0, 20), 0.1) + u.row('Excitation', u.V(r.excitation)) + u.row('Bridge output', `${(r.voltage ?? 0).toFixed(2)} mV`) + u.row('Bridge current', u.I(r.current ?? 0)) + note('A 20 kg bar load cell. Four 350 Ω strain gauges form a bridge: at no load A+ and A- sit at equal voltage; a load lifts A+ above A-, by 5 mV at 20 kg with 5 V across the bridge. Connect E+/E- to 5 V and GND and A+/A- to an HX711.'),
    meter: (p, r) => [`${(r.weight ?? 0).toFixed(1)} kg · ${(r.voltage ?? 0).toFixed(1)} mV`],
  },

};

function supplyState(s, m, least, vcc = 'vcc') { const v = m.v(vcc), on = v > least; return { on, vcc: on ? (Math.abs(v - s.vcc) < 0.02 ? s.vcc : v) : s.vcc }; }
function flexOhms(p) { return Math.round(25000 + 75000 * clamp(num(p.props.bend, 0), 0, 90) / 90); }
function fsrOhms(p) { const f = pct(p, 'force', 0); return f < 1 ? 1e6 : Math.round(20000 / f); }
function tdsVolts(ppm) {
  const ec = 2 * clamp(ppm, 0, 1000);
  let v = clamp(ec / 857, 0, 2.3);
  for (let i = 0; i < 8; i++) {
    const f = 133.42 * v ** 3 - 255.86 * v ** 2 + 857.39 * v - ec, df = 400.26 * v ** 2 - 511.72 * v + 857.39;
    v = clamp(v - f / df, 0, 2.4);
  }
  return clamp(v, 0, 2.3);
}
function rgbHex(r, g, b) { return '#' + [r, g, b].map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('').toUpperCase(); }
function shine(r) { return Math.min(1, (Math.abs(r.current ?? 0) * 60 / 9) ** 1.4); }
const bits = n => n.toString(2).padStart(8, '0');
/** the figures on a panel meter */
function digits(g, v, unit, ink, paper) {
  const a = Math.abs(v), text = (a < 0.0005 ? 0 : v).toFixed(a >= 100 ? 0 : a >= 10 ? 1 : 2);
  g.fillStyle = paper; g.fillRect(0, 0, 256, 160); g.fillStyle = ink; g.textBaseline = 'alphabetic';
  g.font = 'bold 84px Consolas, "Courier New", monospace'; g.textAlign = 'right'; g.fillText(text.replace('-', '−'), 244, 98, 232);
  g.font = 'bold 34px Consolas, "Courier New", monospace'; g.fillText(unit, 244, 144); g.textAlign = 'left';
}

for (const [type, d] of Object.entries(MORE)) d.type = type;
export const MORE_TYPES = Object.keys(MORE);
export const MORE_SOURCES = MORE_TYPES.filter(t => MORE[t].source);
/** parts that see every single pulse of a sketch */
export const CLOCKED = new Set(MORE_TYPES.filter(t => MORE[t].clock));
/** these sit across the middle gap of a breadboard */
export const MORE_CHIPS = ['optocoupler', 'shift595', 'counter4017', 'uln2003', 'bargraph', 'lm393', 'lm741', 'lm324', 'lm386', 'cd4051', 'hc138',
  'lm339', 'lm311', 'tl072', 'tl081', 'op07', 'cd4052', 'cd4066', 'hc165', 'hc245', 'hc573', 'uln2803', 'sn754410', 'mcp3008', 'max232', 'max485', 'pcf8574', 'lm3914', 'ds1307', 'tc4427',
  'a4988', 'tb6612', 'esp01'];
export const isPot = t => t === 'pot' || t === 'trimpot' || t === 'slidepot';
/** worked by hand while simulating: a click flips it, or it is held down */
export const flips = t => MORE[t]?.flip, presses = t => MORE[t]?.press;

/** the elements of a part as the solver wants them; n(leg) numbers a leg */
export const elementsOf = (p, list, n) => list.map(([name, a, b, ohms, volts, diode, amps]) => ({ id: name ? `z${p.id}_${name}` : `p${p.id}`, a: n(a), b: n(b), G: 1 / ohms, E: volts, ...(diode ? { diode: true } : {}), ...(amps ? { I: -amps } : {}) }));
/** reads a solved circuit through the legs of one part */
export const readerOf = (p, res, n) => {
  const V = pin => res.V[n(pin)] ?? 0, d = (a, b) => V(a) - V(b), g = MORE[p.type].gnd, id = name => (name ? `z${p.id}_${name}` : `p${p.id}`);
  return { d, v: pin => (g ? d(pin, g) : V(pin)), i: name => res.current.get(id(name)) ?? 0, on: name => res.on.get(id(name)) ?? false };
};
