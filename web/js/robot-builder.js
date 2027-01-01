// The robot builder: a sentence like "a button that lights three red LEDs" becomes a whole circuit: the parts, their places on a breadboard,
// the wires and the Arduino code. It works from the words alone, in this browser: nothing is sent anywhere, so it also works offline.
//
//   understand(text) -> { input, outputs, ... }     what was asked for
//   compose(wish, layout) -> state                  the circuit, in the same form as a saved file
//
// main.js puts the circuit on the bench, tidies its wires and lets the robot (robot.js) build it.

import { reordered } from './schematic/geom.js';

const RED = '#e53935', BLACK = '#222222', SIGNALS = ['#f0b400', '#2e9e44', '#1e6fd9', '#ff7f00', '#8e44ad', '#0aa5a5', '#9c6b30'];
const ROW_Z = { a: 5.5, b: 4.5, c: 3.5, d: 2.5, e: 1.5, f: -1.5, g: -2.5, h: -3.5, i: -4.5, j: -5.5 };

// ================================================================ the words it knows, in English, French and Chinese
const COLORS = { red: /\bred\b|\brouges?\b|红/, green: /\bgreen\b|\bverte?s?\b|绿/, blue: /\bblue\b|\bbleue?s?\b|蓝/, yellow: /\byellow\b|\bamber\b|\bjaunes?\b|黄/, white: /\bwhite\b|\bblanc(he)?s?\b|白/ };
const NUMBERS = [[/\b(two|deux|a pair of)\b|两|二/, 2], [/\b(three|trois)\b|三/, 3], [/\b(four|quatre)\b|四/, 4], [/\b(five|cinq)\b|五/, 5], [/\b(six)\b|六/, 6], [/\b(seven|sept)\b|七/, 7], [/\b(eight|huit)\b|八/, 8]];

/** what it can sense with. read: the code that fills `value`; when: the test for "something is happening"; max: the largest value */
const INPUTS = {
  hcsr04: { say: /ultraso|distance|\bparking\b|how (far|close)|hc-?sr04|超声|距离/, name: 'Distance', unit: ' cm', max: 100, when: 'value < 20', tip: 'Select the distance sensor and move something closer than 20 cm.' },
  tmp36: { say: /temperature|thermomet|\bhot\b|\bheat|\bcold\b|\bchaud|\bchaleur|\btmp ?36\b|温度|热/, name: 'Temp', unit: ' C', max: 50, when: 'value > 30', tip: 'Select the temperature sensor and make it warmer than 30 °C.' },
  soil: { say: /\bsoil\b|moisture|\bplants?\b|\bdry\b|humidité du sol|\bplantes?\b|土壤|植物/, name: 'Soil', unit: '%', max: 100, when: 'value < 35', tip: 'Select the soil sensor and make the soil drier than 35 %.' },
  mq2: { say: /\bgas\b|\bsmoke\b|\bmq-?2\b|\bgaz\b|\bfumée|气体|烟/, name: 'Gas', unit: '%', max: 100, when: 'value > 50', tip: 'Select the gas sensor and raise the gas above 50 %.' },
  sound: { say: /\bsound (sensor|level|meter)|\bloud|\bclap|\bnoise|microphone|\bbruit\b|噪音|声音传感|麦克风/, name: 'Sound', unit: '%', max: 100, when: 'value > 70', tip: 'Select the sound sensor and make it louder than 70 %.' },
  pir: { say: /\bmotion|\bpir\b|\bmovement|\bburglar|\bintruder|someone (moves|walks|comes)|\bmouvement|运动|人体/, name: 'Motion', when: 'digitalRead(SENSOR) == HIGH', tip: 'Select the motion sensor and make something move.' },
  captouch: { say: /\btouch|\btactile|\btoucher|触摸/, name: 'Touch', when: 'digitalRead(SENSOR) == HIGH', tip: 'Press Simulate, then hold the touch sensor.' },
  ir: { say: /\bobstacle|\binfrared|\binfrarouge|红外|障碍/, name: 'Wall', when: 'digitalRead(SENSOR) == LOW', tip: 'Select the infrared sensor and put something in front of it.' },
  ldr: { say: /\bdark|\bnight ?-?light|\bphotoresist|\bldr\b|light sensor|\bbrightness\b|\bdaylight|\bnuit\b|\bsombre|capteur de lumière|光敏|光线|天黑|夜灯/, name: 'Light', unit: '%', max: 100, when: 'value < 40', tip: 'Select the photoresistor and make the room darker.' },
  pot: { say: /\bpotentiomet|\bknob|\bdial\b|\bdimmer|\bdimm|\bpot\b|\bturn(ing)? a\b|\bbouton rotatif|\bvariateur|旋钮|电位器|调光/, name: 'Knob', unit: '%', max: 100, when: 'value > 50', tip: 'Select the potentiometer and turn it.' },
  pushbutton: { say: /\bbuttons?\b|\bpress|\bdoorbell|\bpush\b|\bbouton|\bpoussoir|\bsonnette|按钮|按键|门铃/, name: 'Button', when: 'digitalRead(BUTTON) == LOW', tip: 'Press Simulate, then hold the button.' },
};
const OUTPUTS = {
  traffic: /traffic|stop ?light|feux? (de circulation|tricolore)|红绿灯|交通灯/,
  lcd1602: /\blcd\b|\bdisplay|\bscreen\b|\bécran|\bshows?\b|\baffich|显示|屏/,
  oled096: /\boled\b/,
  servo: /\bservo|\bgate\b|\bbarrier|\bdoor\b(?!bell)|\bbarrière|\bporte\b|舵机|闸门/,
  fan: /\bfans?\b|\bventilat|风扇/,
  motor: /\bmotors?\b|\bmoteur|\bpump|\bpompe|电机|马达|水泵/,
  buzzer: /\bbuzz|\bbeep|\balarm|\bsiren|\bdoorbell|\bbell\b|\btone\b|\bmelod|\bmusic|\bspeaker|\bsonnerie|\balarme|\bsonnette|\bbip\b|蜂鸣|警报|铃|报警/,
  led: /\bleds?\b|\blights?\b(?! (sensor|level))|\blamps?\b|\bblink|\bflash|\blampes?\b|\blumières?\b(?! ambiante)|\bclignot|\bnight ?-?light|\bchas(e|er|ing)\b|\bknight rider|灯|闪/,
};
// parts it knows by name but cannot build with yet: it says so instead of leaving them out in silence
const OTHERS = { Relay: /\brelays?\b|\brelais\b|继电器/, Joystick: /joystick|摇杆/, Keypad: /keypad|键盘/, 'Stepper motor': /stepper|步进/, RFID: /\brfid\b/, Bluetooth: /bluetooth|蓝牙/, 'RGB LED': /\brgb\b/, 'RGB LED strip': /neopixel|ws2812/, '7-segment display': /7.?seg|seven.?seg|数码管/, 'Flame sensor': /\bflames?\b|\bfire\b|火焰/, 'Rain sensor': /\brain\b|\bpluie\b|雨/, GPS: /\bgps\b/, Solenoid: /solenoid/, Camera: /\bcamera\b|摄像/, 'Wi-Fi': /wi-?fi/ };

/** what a sentence asks for, or null when it names nothing that can light up, move, sound or be read */
export function understand(text) {
  let s = ` ${String(text).toLowerCase().normalize('NFC')} `.replace(/servo[ -]?(motor|moteur)/g, 'servo');
  const left = Object.keys(OTHERS).filter(k => OTHERS[k].test(s));
  for (const k of left) s = s.replace(new RegExp(OTHERS[k].source, 'g'), ' ');
  const colors = Object.keys(COLORS).filter(c => COLORS[c].test(s));
  let input = Object.keys(INPUTS).find(k => INPUTS[k].say.test(s)) ?? null;
  const has = k => OUTPUTS[k].test(s), traffic = has('traffic'), outputs = [];
  const plain = /\b(without|no|sans) (an? |any |une? )?(arduino|code|board|computer|carte)|\bbatter(y|ies)\b|\bpile\b|不用(编程|代码|arduino)|电池/.test(s) && (!input || input === 'pushbutton');
  const oled = has('oled096');
  if (has('led') || traffic || colors.length) outputs.push('led');
  for (const k of ['buzzer', 'servo', 'fan', 'motor']) if (has(k) && !(k === 'motor' && has('fan'))) outputs.push(k);
  if (oled || has('lcd1602')) outputs.push(oled ? 'oled096' : 'lcd1602');
  if (!input && !outputs.length) return null;
  if (!outputs.length) outputs.push(INPUTS[input].max && input !== 'pot' ? 'lcd1602' : 'led');           // only a sensor was named: show what it says
  // how many LEDs: "3 red LEDs", "three LEDs", "a red and a green LED"
  let leds = 0;
  if (outputs.includes('led')) {
    const digit = s.match(/(\d+)\s*(?:个|盏|颗)?\s*(?:[a-zé]+\s+){0,2}(?:leds?\b|lights?\b|lamps?\b|灯)/), word = NUMBERS.find(([re]) => re.test(s));
    leds = traffic ? 3 : digit ? +digit[1] : word && new RegExp(`(?:${word[0].source})[^,.]{0,14}?(?:\\bleds?\\b|\\blights\\b|\\blamps\\b|\\blampes\\b|灯)`).test(s) ? word[1] : /chas(e|er|ing)|knight rider/.test(s) ? 6 : /\bleds\b|\blights\b/.test(s) && colors.length < 2 && !/\b(a|an|one|une?) [a-z]* ?led/.test(s) ? 3 : 1;
    leds = Math.max(1, colors.length, Math.min(8, leds));
  }
  return {
    input, outputs, leds, traffic, plain, left,
    colors: traffic ? ['red', 'yellow', 'green'] : colors.length ? colors : leds > 1 ? ['red', 'yellow', 'green', 'blue'] : ['red'],
    fade: /\bfad(e|es|ing)|\bbreath|\bpulse|\bfondu|呼吸|渐/.test(s), chase: /chas(e|er|ing)|knight rider|one after|流水/.test(s) || leds > 3,
    toggle: /\btoggle|\bon and off|\bswitch(es)? (it )?on|\bbascul|切换|开关/.test(s) && input && !INPUTS[input].max,
  };
}

// ================================================================ the circuit
// the legs of each part from its middle, in holes, at rot 0; wide: how many columns its body covers; back: it lies better turned half round
export const SHAPES = {
  pushbutton: { pins: { '1a': [-1, 1.5], '1b': [-1, -1.5], '2a': [1, 1.5], '2b': [1, -1.5] }, wide: 4 }, pot: { pins: { end1: [-1, 1], wiper: [0, 1], end2: [1, 1] }, wide: 5 }, ldr: { pins: { p1: [-1, 0], p2: [1, 0] }, wide: 3 },
  resistor: { pins: { p1: [-2, 0], p2: [2, 0] }, wide: 5 }, led: { pins: { anode: [0.5, 0], cathode: [-0.5, 0] }, wide: 3 }, tmp36: { pins: { vcc: [-1, 0], out: [0, 0], gnd: [1, 0] }, wide: 4 },
  pir: { pins: { vcc: [-1, 0], out: [0, 0], gnd: [1, 0] }, wide: 6 }, hcsr04: { pins: { vcc: [-1.5, 0], trig: [-0.5, 0], echo: [0.5, 0], gnd: [1.5, 0] }, wide: 10 }, soil: { pins: { vcc: [-1, 0], gnd: [0, 0], out: [1, 0] }, wide: 6, back: true },
  sound: { pins: { vcc: [-1, 0], gnd: [0, 0], out: [1, 0] }, wide: 6 }, captouch: { pins: { vcc: [-1, 0], gnd: [0, 0], out: [1, 0] }, wide: 6 }, ir: { pins: { vcc: [-1, 0], gnd: [0, 0], out: [1, 0] }, wide: 6 },
  mq2: { pins: { vcc: [-2, 0], gnd: [-1, 0], do: [0, 0], ao: [1, 0] }, wide: 7 }, buzzer: { pins: { pos: [1.5, 0], neg: [-1.5, 0] }, wide: 6 }, abuzzer: { pins: { pos: [1.5, 0], neg: [-1.5, 0] }, wide: 6 },
  lcd1602: { pins: { vcc: [-1.5, 0], gnd: [-0.5, 0], sda: [0.5, 0], scl: [1.5, 0] }, wide: 10 }, oled096: { pins: { vcc: [-1.5, 0], gnd: [-0.5, 0], sda: [0.5, 0], scl: [1.5, 0] }, wide: 6 },
  mosfet: { pins: { g: [0, 0], d: [1, 0], s: [-1, 0] }, wide: 4 }, diode: { pins: { anode: [-2, 0], cathode: [2, 0] }, wide: 5 }, switch: { pins: { left: [-1, 0], common: [0, 0], right: [1, 0] }, wide: 4 },
};
const round = v => +v.toFixed(3), turned = ([x, z], rot) => (rot === 2 ? [-x, -z] : [x, z]);

/** a breadboard that hands out places from left to right, in its near and its far half */
function bench(layout, wide) {
  const first = wide ? 1 : 16, last = wide ? 60 : 45, parts = [], wires = [], used = new Set(), next = { near: first + 1, far: first + 1 };
  let id = 1;
  const board = id++;
  parts.push({ id: board, type: wide ? 'breadboard' : 'halfboard', x: 0, z: 0, rot: 0, props: {} });
  const hole = key => ({ kind: 'hole', board, hole: key });
  const add = (type, x, z, rot = 0, props = {}) => { const p = { id: id++, type, x: round(x), z: round(z), rot, props: reordered(type) ? { ...props, pinout: 2 } : props }; parts.push(p); return p; };      // 2: with its legs in the order of the real part
  /** put a part in, its leftmost leg in this column; gives back which strip each leg is in */
  function plug(type, col, row, { rot = 0, props = {} } = {}) {
    const pins = Object.entries(SHAPES[type].pins).map(([n, at]) => [n, turned(at, rot)]), x0 = Math.min(...pins.map(p => p[1][0])), z0 = Math.max(...pins.map(p => p[1][1]));
    const p = add(type, col - 30.5 - x0, ROW_Z[row] - z0, rot, props), legs = {};
    for (const [n, [x, z]] of pins) { const c = Math.round(p.x + x + 30.5), r = Object.keys(ROW_Z).find(k => Math.abs(ROW_Z[k] - p.z - z) < 0.1); if (c < first || c > last || !r) return { full: true }; used.add(`${r}${c}`); legs[n] = { col: c, half: 'abcde'.includes(r) ? 'near' : 'far' }; }
    return { part: p, legs };
  }
  /** columns of its own for a part */
  const room = (half, n) => { const c = next[half]; next[half] += n + 1; return c; };
  /** an open hole in a strip */
  const inStrip = ({ col, half }) => { const key = [...(half === 'near' ? 'abcde' : 'jihgf')].map(r => `${r}${col}`).find(k => !used.has(k)); used.add(key); return hole(key); };
  const rails = layout.holes.filter(h => /^[FN][pn]\d/.test(h.key) && (wide || Math.abs(h.x) < 14.6));
  const inRail = (rail, x) => { const h = rails.filter(h => h.key.startsWith(rail) && !used.has(h.key)).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0]; used.add(h.key); railed.add(rail); return hole(h.key); };
  const railed = new Set(), end = e => (e.col ? inStrip(e) : { kind: 'pin', part: e[0], pin: e[1] });
  const wire = (a, b, color) => { wires.push({ id: 1000 + wires.length, a, b, color, joints: [] }); };
  const power = (leg, plus) => wire(inStrip(leg), inRail((leg.half === 'near' ? 'N' : 'F') + (plus ? 'p' : 'n'), leg.col - 30.5), plus ? RED : BLACK);
  return {
    parts, wires, add, plug, room, end, wire, power, inRail,
    right: wide ? 31 : 16, left: wide ? -31 : -16,
    full: () => next.near > last + 2 || next.far > last + 2,
    /** where a part's columns end, so that both halves stay clear of a part that lies across the middle */
    level() { next.near = next.far = Math.max(next.near, next.far); },
    /** the supply on the far rails, and a pair of wires to the near ones when something there needs them */
    supply(pos, neg, x) {
      wire(pos, inRail('Fp', x), RED); wire(neg, inRail('Fn', x), BLACK);
      const edge = (last - 30.5) - 0.5;
      if (railed.has('Np')) wire(inRail('Fp', edge), inRail('Np', edge), RED);
      if (railed.has('Nn')) wire(inRail('Fn', edge), inRail('Nn', edge), BLACK);
    },
  };
}

/** builds what was understood: { state, tip, parts: [types] } */
export function compose(wish, layout) {
  for (const wide of [false, true]) { const made = (wish.plain ? withBattery : withArduino)(wish, bench(layout, wide)); if (made) return made; }
  return null;
}
const done = (b, tip) => ({ state: { version: 3, parts: b.parts, wires: b.wires }, tip, types: b.parts.map(p => p.type) });
/** an LED with its resistor: the current comes in at `from` and leaves at the − rail */
function light(b, color, ohms = 330) {
  const col = b.room('near', 6), r = b.plug('resistor', col, 'd', { props: { ohms } }), l = b.plug('led', col + 4, 'b', { rot: 2, props: { color } });
  if (r.full || l.full) return null;
  b.power(l.legs.cathode, false);
  return r.legs.p1;
}

/** no computer: a 9 V battery, a switch or a button, and what it turns on */
function withBattery(wish, b) {
  const pressed = wish.input === 'pushbutton', type = pressed ? 'pushbutton' : 'switch', cut = b.plug(type, b.room('near', SHAPES[type].wide), pressed ? 'e' : 'c', { props: pressed ? {} : { slide: 'right' } });
  if (cut.full) return null;
  b.level();
  const [from, to] = pressed ? [cut.legs['1a'], cut.legs['2a']] : [cut.legs.common, cut.legs.right], outs = wish.outputs.filter(o => o === 'led' || o === 'buzzer');
  if (!outs.length) outs.push('led');
  b.power(from, true);
  const feed = leg => b.wire(b.end(to), b.end(leg), SIGNALS[0]);
  // one strip has room for four wires: more LEDs are fed one from the other
  let last = null;
  const chain = leg => { b.wire(b.end(last ?? to), b.end(leg), SIGNALS[0]); last = leg; };
  for (let i = 0; i < (outs.includes('led') ? wish.leds : 0); i++) { const leg = light(b, wish.colors[i % wish.colors.length], 470); if (!leg) return null; chain(leg); }
  if (outs.includes('buzzer')) { const z = b.plug('abuzzer', b.room('far', 6) + 1, 'h', { rot: 2 }); if (z.full) return null; feed(z.legs.pos); b.power(z.legs.neg, false); }
  if (b.full()) return null;
  const bat = b.add('battery', b.left - 8, 0);
  b.supply({ kind: 'pin', part: bat.id, pin: 'pos' }, { kind: 'pin', part: bat.id, pin: 'neg' }, b.left);
  return done(b, pressed ? 'Press Simulate, then hold the button.' : 'Click the switch to turn it off and on.');
}

/** an Arduino Uno that reads one thing and works the others */
function withArduino(wish, b) {
  const { input, outputs } = wish, uno = b.add('arduino', 0, -24, 2), S = INPUTS[input], pin = n => ({ kind: 'pin', part: uno.id, pin: n }), code = { top: [], setup: [], read: [], notes: [] };
  let n = 0;
  const signal = (leg, p) => b.wire(b.end(leg), pin(p), SIGNALS[n++ % SIGNALS.length]);

  // ---- what it reads
  if (input) {
    const shape = SHAPES[input], far = b.room('far', shape.wide), inset = Math.floor((shape.wide - (input === 'mq2' ? 4 : ['hcsr04'].includes(input) ? 4 : 3)) / 2);
    if (input === 'pushbutton') {
      const p = b.plug('pushbutton', far, 'e'); if (p.full) return null;
      b.level(); signal(p.legs['1b'], 'd2'); b.power(p.legs['2b'], false);
      code.top.push('const int BUTTON = 2;'); code.setup.push('pinMode(BUTTON, INPUT_PULLUP);      // LOW while the button is held');
    } else if (input === 'ldr') {
      const p = b.plug('ldr', far, 'h'), r = b.plug('resistor', b.room('far', 3) - 2, 'g', { props: { ohms: 10000 } }); if (p.full || r.full) return null;
      b.power(p.legs.p1, true); signal(p.legs.p2, 'a0'); b.power(r.legs.p2, false);
      code.top.push('const int SENSOR = A0;'); code.read.push('int value = constrain(map(analogRead(SENSOR), 0, 614, 0, 100), 0, 100);');
    } else {
      const p = b.plug(input, far + inset, input === 'pot' ? 'g' : input === 'soil' ? 'g' : 'h', { rot: shape.back ? 2 : 0 }); if (p.full) return null;
      const L = p.legs;
      b.power(L.vcc ?? L.end2, true); b.power(L.gnd ?? L.end1, false);
      if (input === 'hcsr04') {
        signal(L.trig, 'd12'); signal(L.echo, 'd13');
        code.top.push('const int TRIG = 12;', 'const int ECHO = 13;'); code.setup.push('pinMode(TRIG, OUTPUT);', 'pinMode(ECHO, INPUT);');
        code.read.push('digitalWrite(TRIG, HIGH);', 'delayMicroseconds(10);', 'digitalWrite(TRIG, LOW);', 'int value = pulseIn(ECHO, HIGH) / 58;       // centimetres');
      } else if (S.max) {
        signal(L.ao ?? L.out ?? L.wiper, 'a0'); code.top.push('const int SENSOR = A0;');
        code.read.push(input === 'tmp36' ? 'int value = (analogRead(SENSOR) * 5.0 / 1023 - 0.5) * 100;   // degrees Celsius'
          : `int value = constrain(map(analogRead(SENSOR), ${{ pot: '0, 1023', mq2: '20, 920' }[input] ?? '0, 675'}, 0, 100), 0, 100);`);
      } else { signal(L.out, 'd2'); code.top.push('const int SENSOR = 2;'); code.setup.push('pinMode(SENSOR, INPUT);'); }
    }
    if (wish.toggle) { code.top.push('bool on = false;', 'bool before = false;'); code.read.push(`bool now = ${S.when};`, 'if (now && !before) on = !on;       // each press changes it', 'before = now;'); }
    else code.read.push(`bool on = ${S.when};`);
  }
  const level = !!S?.max, knob = input === 'pot';

  // ---- what it works
  const act = [], idle = [];                                                         // with something to read, and without
  if (outputs.some(o => o === 'lcd1602' || o === 'oled096')) {
    const type = outputs.find(o => o === 'lcd1602' || o === 'oled096'), w = SHAPES[type].wide, s = b.plug(type, b.room('far', w) + (w - 4) / 2, 'h'); if (s.full) return null;
    b.power(s.legs.vcc, true); b.power(s.legs.gnd, false); signal(s.legs.sda, 'a4'); signal(s.legs.scl, 'a5');
    const lcd = type === 'lcd1602', name = lcd ? 'lcd' : 'display';
    code.top.unshift(...(lcd ? ['#include <Wire.h>', '#include <LiquidCrystal_I2C.h>', '', 'LiquidCrystal_I2C lcd(0x27, 16, 2);'] : ['#include <Wire.h>', '#include <Adafruit_GFX.h>', '#include <Adafruit_SSD1306.h>', '', 'Adafruit_SSD1306 display(128, 64, &Wire, -1);']));
    code.setup.push(...(lcd ? ['lcd.init();', 'lcd.backlight();'] : ['display.begin(SSD1306_SWITCHCAPVCC, 0x3C);', 'display.setTextSize(2);', 'display.setTextColor(SSD1306_WHITE);']));
    const clear = lcd ? ['lcd.clear();'] : ['display.clearDisplay();', 'display.setCursor(0, 0);'], show = lcd ? [] : ['display.display();'], line2 = lcd ? 'lcd.setCursor(0, 1);' : 'display.setCursor(0, 24);';
    act.push(...clear, ...(level ? [`${name}.print("${S.name}: ");`, `${name}.print(value);`, `${name}.print("${S.unit}");`, line2] : S ? [`${name}.print("${S.name}");`, line2] : []), ...(knob ? [] : [`${name}.print(on ? "ON" : "off");`]), ...show);
    idle.push(...clear, `${name}.print("Seconds:");`, line2, `${name}.print(millis() / 1000);`, ...show);
  }
  if (wish.leds) {
    const pwm = !wish.traffic && wish.leds === 1 && (knob || (!input && wish.fade)), pins = pwm ? [9] : Array.from({ length: wish.leds }, (_, i) => 3 + i);
    for (let i = 0; i < wish.leds; i++) { const leg = light(b, wish.colors[i % wish.colors.length]); if (!leg) return null; signal(leg, `d${pins[i]}`); }
    if (wish.leds === 1) {
      code.top.push(`const int LED = ${pins[0]};`); code.setup.push('pinMode(LED, OUTPUT);');
      act.push(pwm ? 'analogWrite(LED, map(value, 0, 100, 0, 255));' : 'digitalWrite(LED, on ? HIGH : LOW);');
      idle.push(...(pwm ? ['for (int b = 0; b <= 255; b += 5) { analogWrite(LED, b); delay(15); }', 'for (int b = 255; b >= 0; b -= 5) { analogWrite(LED, b); delay(15); }'] : ['digitalWrite(LED, HIGH);', 'delay(500);', 'digitalWrite(LED, LOW);', 'delay(500);']));
    } else {
      code.top.push(`const int LEDS[] = {${pins.join(', ')}};`, `const int COUNT = ${wish.leds};`); code.setup.push('for (int i = 0; i < COUNT; i++) pinMode(LEDS[i], OUTPUT);');
      const all = v => `for (int i = 0; i < COUNT; i++) digitalWrite(LEDS[i], ${v});`;
      const lamp = (i, ms) => [`digitalWrite(LEDS[${i}], HIGH);`, `delay(${ms});`, `digitalWrite(LEDS[${i}], LOW);`];
      const traffic = ['// green, then yellow, then red', ...lamp(2, 3000), ...lamp(1, 1000), ...lamp(0, 3000)];
      if (wish.traffic && input && !knob) act.push('digitalWrite(LEDS[2], on ? LOW : HIGH);    // green until something happens', 'if (on) {', ...[...lamp(1, 1000), ...lamp(0, 3000)].map(l => `  ${l}`), '}');
      else act.push(!level ? '// all of them together' : input === 'hcsr04' ? '// the closer it is, the more LEDs are lit' : '// the more it reads, the more LEDs are lit', all(!level ? 'on ? HIGH : LOW' : input === 'hcsr04' ? `(${S.max} - value) * COUNT / ${S.max} >= i ? HIGH : LOW` : `value * COUNT / ${S.max} > i ? HIGH : LOW`));
      idle.push(...(wish.traffic ? traffic : wish.chase ? ['for (int i = 0; i < COUNT; i++) {', '  digitalWrite(LEDS[i], HIGH);', '  delay(120);', '  digitalWrite(LEDS[i], LOW);', '}'] : [all('HIGH'), 'delay(500);', all('LOW'), 'delay(500);']));
    }
  }
  if (outputs.includes('buzzer')) {
    const z = b.plug('buzzer', b.room('near', 6) + 1, 'c', { rot: 2 }); if (z.full) return null;
    signal(z.legs.pos, 'd11'); b.power(z.legs.neg, false);
    code.top.push('const int BUZZER = 11;'); code.setup.push('pinMode(BUZZER, OUTPUT);');
    act.push(...(knob ? ['tone(BUZZER, map(value, 0, 100, 200, 2000));'] : ['if (on) tone(BUZZER, 880);', 'else noTone(BUZZER);'])); idle.push('tone(BUZZER, 880);', 'delay(200);', 'noTone(BUZZER);', 'delay(800);');
  }
  const mover = ['fan', 'motor'].find(o => outputs.includes(o));
  if (mover) {                                                                       // a pin is too weak for a motor: a MOSFET switches it, and a diode catches its kick
    const m = b.plug('mosfet', b.room('near', 4), 'c'), d = b.plug('diode', b.room('near', 6), 'c'); if (m.full || d.full) return null;
    const M = b.add(mover, b.right + 7, mover === 'fan' ? 4 : -3), leg = p => ({ kind: 'pin', part: M.id, pin: p });
    signal(m.legs.g, 'd10'); b.power(m.legs.s, false); b.wire(b.end(m.legs.d), b.end(d.legs.anode), SIGNALS[3]); b.power(d.legs.cathode, true);
    b.wire(b.end(d.legs.cathode), leg('pos'), RED); b.wire(b.end(d.legs.anode), leg('neg'), SIGNALS[3]);
    code.top.push('const int MOTOR = 10;'); code.setup.push('pinMode(MOTOR, OUTPUT);');
    act.push(knob ? 'analogWrite(MOTOR, map(value, 0, 100, 0, 255));' : 'digitalWrite(MOTOR, on ? HIGH : LOW);'); idle.push('digitalWrite(MOTOR, HIGH);', 'delay(2000);', 'digitalWrite(MOTOR, LOW);', 'delay(2000);');
  }
  if (outputs.includes('servo')) {
    const V = b.add('servo', b.right + (mover ? 22 : 10), 5), leg = p => ({ kind: 'pin', part: V.id, pin: p }), x = b.right - 4;
    b.wire(leg('vcc'), b.inRail('Np', x), RED); b.wire(leg('gnd'), b.inRail('Nn', x), BLACK); b.wire(leg('sig'), pin('d9'), SIGNALS[n++ % SIGNALS.length]);
    code.top.unshift('#include <Servo.h>', '', 'Servo arm;'); code.setup.push('arm.attach(9);');
    act.push(knob ? 'arm.write(map(value, 0, 100, 0, 180));' : 'arm.write(on ? 120 : 20);'); idle.push('arm.write(20);', 'delay(1000);', 'arm.write(160);', 'delay(1000);');
  }
  if (b.full()) return null;
  b.supply(pin('5v'), pin('gnd'), 0);
  const body = input ? [...code.read, '', ...act, `delay(${outputs.some(o => /lcd|oled/.test(o)) ? 200 : 30});`] : outputs.some(o => /lcd|oled/.test(o)) && outputs.length === 1 ? [...idle, 'delay(250);'] : idle, tab = l => (l ? `  ${l}` : '');
  uno.props = { modes: {}, sketch: ['// Written by the robot builder. Change it as you like.', ...code.top, '', 'void setup() {', ...code.setup.map(tab), '}', '', 'void loop() {', ...body.map(tab), '}', ''].join('\n') };
  return done(b, S?.tip ?? 'Press Simulate to start it.');
}

/** a few things to try, shown as buttons */
export const IDEAS = ['Traffic light', 'Doorbell with a button and a buzzer', 'Night light that turns on in the dark', 'Fan that starts when it gets hot', 'Distance alarm with 4 LEDs and a buzzer', 'Servo that follows a knob', 'Three LEDs with a battery, no code'];
