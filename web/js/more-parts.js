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
const BARS = Array.from({ length: 10 }, (_, i) => i + 1);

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
      + note('Measures temperature, humidity and air pressure in one small I2C sensor, used in weather stations. Wire VCC to 5 V, GND to GND, SDA to A4 and SCL to A5. In a sketch use the Adafruit BME280 library.'),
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
};

function supplyState(s, m, least, vcc = 'vcc') { const v = m.v(vcc), on = v > least; return { on, vcc: on ? (Math.abs(v - s.vcc) < 0.02 ? s.vcc : v) : s.vcc }; }
function flexOhms(p) { return Math.round(25000 + 75000 * clamp(num(p.props.bend, 0), 0, 90) / 90); }
function fsrOhms(p) { const f = pct(p, 'force', 0); return f < 1 ? 1e6 : Math.round(20000 / f); }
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
export const MORE_CHIPS = ['optocoupler', 'shift595', 'counter4017', 'uln2003', 'bargraph'];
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
