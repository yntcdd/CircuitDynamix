// What every pin of every part is for, shown on the Parts page under "Pinout".
// Each pin is [id in the simulator, name, what it does], in the order the legs sit on the part.
// Keep it in step with the pins of the 3D models: tools/check_pinouts.mjs compares the two.

const V5 = 'Power in. Connect it to 5 V.';
const V33 = 'Power in. Connect it to 3.3 V. A real one can be damaged by 5 V.';
const V35 = 'Power in. It works from 3.3 V or 5 V.';
const GND = 'Ground, 0 V. Join it to the − side of your supply and to the GND of your board.';
const SDA = 'I²C data. Messages travel both ways on it. On an Arduino Uno it goes to A4.';
const SCL = 'I²C clock. The board ticks it to time each bit of data. On an Arduino Uno it goes to A5.';
const NODATA = 'Data line. In this editor the screen only needs power, so it can stay empty.';
const NOCLOCK = 'Clock line. In this editor the screen only needs power, so it can stay empty.';
const MOSI = 'SPI data from the board to the module.';
const MISO = 'SPI data from the module back to the board.';
const SCK = 'SPI clock. The board ticks it to time each bit of data.';
const EITHER = 'One end. Both legs are the same, so it works either way round.';
const EITHER2 = 'The other end. Current goes in at one leg and out at the other.';

const pin = (id, name, text) => [id, name, text];
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i + 1));

const POWER = [
  pin('3v3', '3V3', 'Gives 3.3 V, for sensors and modules that cannot take 5 V.'),
  pin('5v', '5V', 'Gives 5 V to the rest of your circuit. Wire it to the + rail.'),
  pin('gnd', 'GND', 'Ground, 0 V. Every part in the circuit has to share it. Wire it to the − rail.'),
  pin('vin', 'VIN', 'Power in from a battery, 7 to 12 V on a real board. Here the board runs from USB, so it can stay empty.'),
];
const PLAIN_A = i => pin(`a${i}`, `A${i}`, `Analog input ${i}. analogRead turns its voltage into a number from 0 to 1023.`);
const PLAIN_D = i => pin(`d${i}`, `D${i}`, `Digital pin ${i}. Set it HIGH or LOW, or read a button with it.`);
const SPECIAL = {
  a4: 'Analog input 4. Also SDA, the data line for I²C screens and sensors.',
  a5: 'Analog input 5. Also SCL, the clock line for I²C screens and sensors.',
  d0: 'Digital pin 0. Also RX, which receives serial data from the computer. Leave it free if you use the Serial monitor.',
  d1: 'Digital pin 1. Also TX, which sends serial data to the computer. Leave it free if you use the Serial monitor.',
  d2: 'Digital pin 2. It can also interrupt the sketch the moment its level changes.',
  d3: 'Digital pin 3. It can fade with analogWrite (PWM), and can interrupt the sketch.',
  d5: 'Digital pin 5. It can fade with analogWrite (PWM).',
  d6: 'Digital pin 6. It can fade with analogWrite (PWM).',
  d9: 'Digital pin 9. It can fade with analogWrite (PWM).',
  d10: 'Digital pin 10. It can fade with analogWrite (PWM). Also SS, which picks an SPI module.',
  d11: 'Digital pin 11. It can fade with analogWrite (PWM). Also MOSI, SPI data out.',
  d12: 'Digital pin 12. Also MISO, SPI data in.',
  d13: 'Digital pin 13. Also SCK, the SPI clock, and the small LED on the board itself.',
};
const board = (special = {}) => {
  const a = range(6, i => PLAIN_A(i - 1)), d = range(14, i => PLAIN_D(i - 1));
  return [...POWER, ...a, ...d].map(([id, name, text]) => [id, name, special[id] ?? text]);
};
const LEONARDO = {
  d0: 'Digital pin 0. Also RX, which receives serial data from another device.',
  d1: 'Digital pin 1. Also TX, which sends serial data to another device.',
  d2: 'Digital pin 2. On a real Leonardo it is also SDA, the I²C data line.',
  d3: 'Digital pin 3. It can fade with analogWrite (PWM). On a real Leonardo it is also SCL, the I²C clock.',
  d5: SPECIAL.d5, d6: SPECIAL.d6, d9: SPECIAL.d9,
  d10: 'Digital pin 10. It can fade with analogWrite (PWM).',
  d11: 'Digital pin 11. It can fade with analogWrite (PWM).',
  d13: 'Digital pin 13. It can fade with analogWrite (PWM). Also the small LED on the board itself.',
};
const MEGA = {
  d0: SPECIAL.d0, d1: SPECIAL.d1, d2: 'Digital pin 2. It can fade with analogWrite (PWM), and can interrupt the sketch.', d3: SPECIAL.d3,
  ...Object.fromEntries([4, 5, 6, 7, 8, 9, 10, 11, 12].map(i => [`d${i}`, `Digital pin ${i}. It can fade with analogWrite (PWM).`])),
  d13: LEONARDO.d13,
};

const sensor = out => [pin('vcc', 'VCC', V5), pin('gnd', 'GND', GND), pin('out', 'OUT', out)];
/** the output sits between the two power pins */
const between = (v, name, out) => [pin('vcc', 'VCC', v), pin('out', name, out), pin('gnd', 'GND', GND)];
const screen = (v, sda, scl) => [pin('vcc', 'VCC', v), pin('gnd', 'GND', GND), pin('sda', 'SDA', sda), pin('scl', 'SCL', scl)];
const twoEnds = () => [pin('p1', '1', EITHER), pin('p2', '2', EITHER2)];
const coil = (a, b) => [pin('pos', '+', a), pin('neg', '−', b)];
const diode = [pin('anode', 'Anode +', 'Current goes in here.'), pin('cathode', 'Cathode −', 'Current comes out here. The band on the body marks this end.')];
const dip = n => range(2 * n, i => {
  const lever = i <= n ? i : 2 * n + 1 - i;
  return pin(String(i), `S${lever}`, i <= n ? `Front end of switch ${lever}. With the lever ON it joins pin ${2 * n + 1 - i} behind it.` : `Back end of switch ${lever}. With the lever ON it joins pin ${lever} in front of it.`);
});
const segment = (s, where) => pin(s, s.toUpperCase(), `Segment ${s.toUpperCase()}, ${where}. Give it its own resistor.`);
const SEG_AT = { a: 'the bar at the top', b: 'the upper bar on the right', c: 'the lower bar on the right', d: 'the bar at the bottom', e: 'the lower bar on the left', f: 'the upper bar on the left', g: 'the bar in the middle' };
const DOT = 'DP, the decimal point. Give it its own resistor.';
const COM = 'The common pin, shared by all the segments. Join it to − for common cathode, or to + for common anode.';
const COM2 = 'The same common pin again. It is joined to the other COM inside, so you only need one.';

const GATE_IN = 'Input on the 7400, 7408, 7432 and 7486.';
const GATE_OUT = 'Output on the 7400, 7408, 7432 and 7486.';

export const PINOUT = {
  // development boards
  arduino: board(SPECIAL), nano: board(SPECIAL), leonardo: board(LEONARDO), m2560: board(MEGA),
  esp32: board(), esp8266: board(), pico: board(),
  atmega328p: [
    pin('1', 'RESET', 'Restarts the chip when it is pulled LOW. Hold it HIGH with a 10 kΩ resistor to 5 V.'),
    pin('2', 'PD0', 'Digital pin 0 of an Uno. Also RX, serial data in.'),
    pin('3', 'PD1', 'Digital pin 1 of an Uno. Also TX, serial data out.'),
    pin('4', 'PD2', 'Digital pin 2 of an Uno. It can interrupt the sketch.'),
    pin('5', 'PD3', 'Digital pin 3 of an Uno. PWM, and it can interrupt the sketch.'),
    pin('6', 'PD4', 'Digital pin 4 of an Uno.'),
    pin('7', 'VCC', 'Power in, 5 V.'),
    pin('8', 'GND', 'Ground, 0 V.'),
    pin('9', 'XTAL1', 'One leg of the 16 MHz crystal goes here.'),
    pin('10', 'XTAL2', 'The other leg of the 16 MHz crystal goes here.'),
    pin('11', 'PD5', 'Digital pin 5 of an Uno, with PWM.'),
    pin('12', 'PD6', 'Digital pin 6 of an Uno, with PWM.'),
    pin('13', 'PD7', 'Digital pin 7 of an Uno.'),
    pin('14', 'PB0', 'Digital pin 8 of an Uno.'),
    pin('15', 'PB1', 'Digital pin 9 of an Uno, with PWM.'),
    pin('16', 'PB2', 'Digital pin 10 of an Uno, with PWM. Also SS for SPI.'),
    pin('17', 'PB3', 'Digital pin 11 of an Uno, with PWM. Also MOSI, SPI data out.'),
    pin('18', 'PB4', 'Digital pin 12 of an Uno. Also MISO, SPI data in.'),
    pin('19', 'PB5', 'Digital pin 13 of an Uno. Also SCK, the SPI clock.'),
    pin('20', 'AVCC', 'Power for the analog inputs. Join it to 5 V, even if you do not use them.'),
    pin('21', 'AREF', 'The voltage analogRead counts as full scale. Leave it empty to use 5 V.'),
    pin('22', 'GND', 'Ground, 0 V. Joined to pin 8 inside.'),
    pin('23', 'PC0', 'Analog input A0 of an Uno.'),
    pin('24', 'PC1', 'Analog input A1 of an Uno.'),
    pin('25', 'PC2', 'Analog input A2 of an Uno.'),
    pin('26', 'PC3', 'Analog input A3 of an Uno.'),
    pin('27', 'PC4', 'Analog input A4 of an Uno. Also SDA, I²C data.'),
    pin('28', 'PC5', 'Analog input A5 of an Uno. Also SCL, the I²C clock.'),
  ],

  // breadboards and wires: these have holes and ends instead of pins
  breadboard: [
    pin('+', '+', 'The long red rail. All its holes are joined, so it carries power along the board. There is one on each side, and the two are not joined.'),
    pin('−', '−', 'The long blue rail. All its holes are joined, and it carries ground along the board. There is one on each side, and the two are not joined.'),
    pin('a–e', 'a–e', 'The five holes of one column on the near half. They are joined to each other and to nothing else.'),
    pin('f–j', 'f–j', 'The five holes of one column on the far half. The middle gap keeps them apart from a–e.'),
  ],
  bbps: [pin('gnd', 'GND', 'Ground, 0 V, shared by both outputs. Wire it to the − rail.'), pin('3v3', '3V3', 'Gives 3.3 V.'), pin('5v', '5V', 'Gives 5 V, for logic chips.')],
  wire: [pin('1', '1', 'One end. Push it into any hole, or join it to any pin.'), pin('2', '2', 'The other end. Whatever it touches is now joined to the first end.')],

  // passives
  resistor: twoEnds(), ceramic: twoEnds(), inductor: twoEnds(), fuse: twoEnds(), ldr: twoEnds(), thermistor: twoEnds(),
  crystal: [pin('p1', '1', 'Goes to one clock pin of the chip. Both legs are the same.'), pin('p2', '2', 'Goes to the other clock pin of the chip.')],
  pot: [
    pin('end1', 'End 1', 'One end of the track inside. Usually goes to +.'),
    pin('wiper', 'Wiper', 'The middle leg. It slides along the track as you turn the knob, so its voltage moves between the two ends.'),
    pin('end2', 'End 2', 'The other end of the track. Usually goes to −.'),
  ],
  capacitor: [pin('neg', '−', 'The shorter leg, on the side with the stripe. It goes towards −.'), pin('pos', '+', 'The longer leg. It goes towards +. A real one can burst if it is connected backwards.')],
  transformer: [
    pin('pri1', 'PRI 1', 'One end of the primary coil, where power goes in.'),
    pin('pri2', 'PRI 2', 'The other end of the primary coil.'),
    pin('sec1', 'SEC 1', 'One end of the secondary coil, where power comes out.'),
    pin('sec2', 'SEC 2', 'The other end of the secondary coil.'),
  ],

  // diodes, LEDs and fuses
  led: [pin('cathode', 'Cathode −', 'The shorter leg, on the flat side of the rim. Current comes out here, so it goes to −.'), pin('anode', 'Anode +', 'The longer leg. Current goes in here, through a resistor.')],
  irled: [pin('cathode', 'Cathode −', 'The shorter leg, on the flat side of the rim. Current comes out here, so it goes to −.'), pin('anode', 'Anode +', 'The longer leg. Current goes in here, through a resistor.')],
  photodiode: [pin('cathode', 'Cathode −', 'The shorter leg. To measure light it goes to +, because this part is used backwards.'), pin('anode', 'Anode +', 'The longer leg. It goes through a resistor to −. The voltage where they meet rises with the light.')],
  rgbled: [
    pin('g', 'G', 'Anode of the green LED. Give it its own resistor.'),
    pin('k', 'K', 'The common cathode, shared by all three colours. It is the longest leg and goes to −.'),
    pin('r', 'R', 'Anode of the red LED. Give it its own resistor.'),
    pin('b', 'B', 'Anode of the blue LED. Give it its own resistor.'),
  ],
  diode, schottky: diode,
  zener: [pin('anode', 'Anode +', 'Goes to − when you use it to hold a voltage steady.'), pin('cathode', 'Cathode −', 'The end with the band. It goes to + through a resistor, and the steady voltage appears here.')],

  // sensors
  pir: between(V5, 'OUT', 'Goes HIGH while something warm is moving, and LOW when all is still.'),
  hcsr501: between(V5, 'OUT', 'Goes HIGH, to 3.3 V, while it sees someone move.'),
  ir: sensor('Goes LOW when something is close, and stays HIGH when nothing is there.'),
  sound: sensor('A voltage that rises as the sound gets louder. Read it on an analog pin.'),
  soil: sensor('A voltage that rises as the soil gets wetter. Read it on an analog pin. Many real modules do the opposite: high when dry, low when wet.'),
  hall: sensor('Goes LOW when a magnet is near, and stays HIGH when there is none.'),
  dht11: between(V35, 'DATA', 'Sends the temperature and humidity on one wire. A bare sensor needs a 10 kΩ resistor from here to VCC. Most modules have it on the board.'),
  ds18b20: [pin('gnd', 'GND', GND), pin('out', 'DQ', 'Sends the temperature on one wire. A real one needs a 4.7 kΩ resistor from here to VDD.'), pin('vcc', 'VDD', V5)],
  mq2: [pin('vcc', 'VCC', V5), pin('gnd', 'GND', GND), pin('do', 'DO', 'Digital output. Goes LOW when there is too much gas.'), pin('ao', 'AO', 'Analog output. Its voltage rises with the amount of gas.')],
  hcsr04: [pin('vcc', 'VCC', V5), pin('trig', 'TRIG', 'Trigger. Make it HIGH for 10 microseconds to send out a click of sound.'), pin('echo', 'ECHO', 'Stays HIGH for as long as the sound takes to come back. Time it with pulseIn.'), pin('gnd', 'GND', GND)],
  bmp280: screen(V33, SDA, SCL),
  rotaryencoder: [
    pin('vcc', 'VCC', V5), pin('gnd', 'GND', GND),
    pin('clk', 'CLK', 'The first of two pulse outputs. It changes at every click of the knob.'),
    pin('dt', 'DT', 'The second pulse output. If it changes after CLK the knob turned one way, and if before, the other.'),
    pin('sw', 'SW', 'The push button in the knob. LOW while it is pressed.'),
  ],
  joystick: [
    pin('vcc', 'VCC', V5), pin('gnd', 'GND', GND),
    pin('vrx', 'VRX', 'Left and right, as a voltage. Read it on an analog pin. It rests in the middle.'),
    pin('vry', 'VRY', 'Up and down, as a voltage. Read it on an analog pin. It rests in the middle.'),
    pin('sw', 'SW', 'The button under the stick. LOW while it is pressed.'),
  ],
  rfid: [
    pin('vcc', '3.3V', V33), pin('gnd', 'GND', GND),
    pin('sda', 'SDA', 'Chip select. The board pulls it LOW to talk to this module.'),
    pin('sck', 'SCK', SCK), pin('mosi', 'MOSI', MOSI), pin('miso', 'MISO', MISO),
    pin('irq', 'IRQ', 'Interrupt, LOW when active. In this editor it goes LOW when a card is close. A real one does that only after a sketch sets it up over SPI.'),
    pin('rst', 'RST', 'Reset. HIGH to run, LOW to switch the reader off.'),
  ],

  // transistors
  npn: [
    pin('e', 'Emitter', 'Current leaves here. It usually goes to −.'),
    pin('b', 'Base', 'The control leg. A small current in here, through about 1 kΩ, turns the transistor on.'),
    pin('c', 'Collector', 'The big current comes in here, from the − side of the motor or lamp.'),
  ],
  pnp: [
    pin('e', 'Emitter', 'Current comes in here. It usually goes to +.'),
    pin('b', 'Base', 'The control leg. Pull it towards − through about 1 kΩ to turn the transistor on.'),
    pin('c', 'Collector', 'The big current leaves here, to the + side of the motor or lamp.'),
  ],
  mosfet: [
    pin('s', 'Source', 'Current leaves here. It goes to −.'),
    pin('g', 'Gate', 'The control leg. A voltage above the source turns it on, and it takes almost no current. Here 2 V is enough. A real 2N7000 needs about 4.5 V, and many big ones need 10 V.'),
    pin('d', 'Drain', 'The big current comes in here, from the − side of the motor or lamp.'),
  ],

  // chips
  timer555: [
    pin('1', 'GND', 'Ground, 0 V.'),
    pin('2', 'TRIG', 'Trigger. When it falls below a third of the supply, the output goes HIGH.'),
    pin('3', 'OUT', 'The output. It drives an LED through a resistor.'),
    pin('4', 'RESET', 'Forces the output LOW when it is LOW. Join it to + when you do not need it.'),
    pin('5', 'CTRL', 'Control voltage, which shifts the switching levels. Usually left empty, or given a 10 nF capacitor to −.'),
    pin('6', 'THRES', 'Threshold. When it rises above two thirds of the supply, the output goes LOW.'),
    pin('7', 'DISCH', 'Discharge. It empties the timing capacitor to − while the output is LOW.'),
    pin('8', 'VCC', 'Power in, 5 V.'),
  ],
  ic14: [
    pin('1', '1', `${GATE_IN} Output on the 7402. Input on the 7404.`),
    pin('2', '2', `${GATE_IN} Input on the 7402. Output on the 7404.`),
    pin('3', '3', `${GATE_OUT} Input on the 7402. Input on the 7404.`),
    pin('4', '4', `${GATE_IN} Output on the 7402. Output on the 7404.`),
    pin('5', '5', `${GATE_IN} Input on the 7402. Input on the 7404.`),
    pin('6', '6', `${GATE_OUT} Input on the 7402. Output on the 7404.`),
    pin('7', 'GND', 'Ground, 0 V. The same on every one of these chips.'),
    pin('8', '8', `${GATE_OUT} Input on the 7402. Output on the 7404.`),
    pin('9', '9', `${GATE_IN} Input on the 7402. Input on the 7404.`),
    pin('10', '10', `${GATE_IN} Output on the 7402. Output on the 7404.`),
    pin('11', '11', `${GATE_OUT} Input on the 7402. Input on the 7404.`),
    pin('12', '12', `${GATE_IN} Input on the 7402. Output on the 7404.`),
    pin('13', '13', `${GATE_IN} Output on the 7402. Input on the 7404.`),
    pin('14', 'VCC', 'Power in, 5 V. The same on every one of these chips.'),
  ],
  ic16: [
    pin('1', 'B', 'Number input worth 2.'),
    pin('2', 'C', 'Number input worth 4.'),
    pin('3', 'LT', 'Lamp test. LOW lights every segment. Leave it HIGH.'),
    pin('4', 'BI/RBO', 'Blanking. LOW turns every segment off. Leave it HIGH.'),
    pin('5', 'RBI', 'LOW hides a zero, for the empty places in front of a number. Leave it HIGH.'),
    pin('6', 'D', 'Number input worth 8.'),
    pin('7', 'A', 'Number input worth 1.'),
    pin('8', 'GND', 'Ground, 0 V.'),
    ...['e', 'd', 'c', 'b', 'a', 'g', 'f'].map((s, i) => pin(String(9 + i), s, `Output for segment ${s.toUpperCase()}. It goes LOW to light it. Use a resistor.`)),
    pin('16', 'VCC', 'Power in, 5 V.'),
  ],
  dff7474: [
    pin('1', '1CLR', 'Clear for bit 1. LOW sets Q to 0. Leave it HIGH.'),
    pin('2', '1D', 'Data for bit 1: the value to remember.'),
    pin('3', '1CLK', 'Clock for bit 1. The moment it goes from LOW to HIGH, D is stored.'),
    pin('4', '1PRE', 'Preset for bit 1. LOW sets Q to 1. Leave it HIGH.'),
    pin('5', '1Q', 'Bit 1, as it was stored.'),
    pin('6', '1Q̄', 'Bit 1 turned round: LOW when Q is HIGH.'),
    pin('7', 'GND', 'Ground, 0 V.'),
    pin('8', '2Q̄', 'Bit 2 turned round: LOW when Q is HIGH.'),
    pin('9', '2Q', 'Bit 2, as it was stored.'),
    pin('10', '2PRE', 'Preset for bit 2. LOW sets Q to 1. Leave it HIGH.'),
    pin('11', '2CLK', 'Clock for bit 2. The moment it goes from LOW to HIGH, D is stored.'),
    pin('12', '2D', 'Data for bit 2: the value to remember.'),
    pin('13', '2CLR', 'Clear for bit 2. LOW sets Q to 0. Leave it HIGH.'),
    pin('14', 'VCC', 'Power in, 5 V.'),
  ],
  adder7483: [
    pin('1', 'S2', 'Answer bit worth 2.'), pin('2', 'B2', 'Second number, bit worth 2.'), pin('3', 'A2', 'First number, bit worth 2.'),
    pin('4', 'S1', 'Answer bit worth 1.'), pin('5', 'A1', 'First number, bit worth 1.'), pin('6', 'B1', 'Second number, bit worth 1.'),
    pin('7', 'C0', 'Carry in from another adder. Join it to GND if there is none.'), pin('8', 'GND', 'Ground, 0 V.'),
    pin('9', 'C4', 'Carry out, worth 16. HIGH when the answer is over 15.'), pin('10', 'S4', 'Answer bit worth 8.'),
    pin('11', 'B4', 'Second number, bit worth 8.'), pin('12', 'A4', 'First number, bit worth 8.'), pin('13', 'S3', 'Answer bit worth 4.'),
    pin('14', 'A3', 'First number, bit worth 4.'), pin('15', 'B3', 'Second number, bit worth 4.'), pin('16', 'VCC', 'Power in, 5 V.'),
  ],
  l293d: [
    pin('1', '1,2EN', 'Turns outputs 1 and 2 on when HIGH. Use PWM here to set the speed of motor 1.'),
    pin('2', '1A', 'Input 1. Output 1 copies it.'), pin('3', '1Y', 'Output 1, to one lead of motor 1.'),
    pin('4', 'GND', 'Ground, 0 V. The four GND pins also carry heat away.'), pin('5', 'GND', 'Ground, 0 V. The four GND pins also carry heat away.'),
    pin('6', '2Y', 'Output 2, to the other lead of motor 1.'), pin('7', '2A', 'Input 2. Output 2 copies it.'),
    pin('8', 'VCC2', 'Power for the motors. It can be higher than 5 V.'),
    pin('9', '3,4EN', 'Turns outputs 3 and 4 on when HIGH. Use PWM here to set the speed of motor 2.'),
    pin('10', '3A', 'Input 3. Output 3 copies it.'), pin('11', '3Y', 'Output 3, to one lead of motor 2.'),
    pin('12', 'GND', 'Ground, 0 V. The four GND pins also carry heat away.'), pin('13', 'GND', 'Ground, 0 V. The four GND pins also carry heat away.'),
    pin('14', '4Y', 'Output 4, to the other lead of motor 2.'), pin('15', '4A', 'Input 4. Output 4 copies it.'),
    pin('16', 'VCC1', 'Power for the chip itself, 5 V.'),
  ],
  lm358: [
    pin('1', 'OUT1', 'Output of amplifier 1.'),
    pin('2', 'IN1−', 'Inverting input of amplifier 1. When it is the higher one, the output falls.'),
    pin('3', 'IN1+', 'Non-inverting input of amplifier 1. When it is the higher one, the output rises.'),
    pin('4', 'V−', 'Ground, 0 V.'),
    pin('5', 'IN2+', 'Non-inverting input of amplifier 2. When it is the higher one, the output rises.'),
    pin('6', 'IN2−', 'Inverting input of amplifier 2. When it is the higher one, the output falls.'),
    pin('7', 'OUT2', 'Output of amplifier 2.'),
    pin('8', 'V+', 'Power in, for both amplifiers.'),
  ],

  // displays
  sevenseg: [
    segment('e', SEG_AT.e), segment('d', SEG_AT.d), pin('com', 'COM', COM), segment('c', SEG_AT.c), pin('dp', 'DP', DOT),
    segment('b', SEG_AT.b), segment('a', SEG_AT.a), pin('com2', 'COM', COM2), segment('f', SEG_AT.f), segment('g', SEG_AT.g),
  ],
  seg4: [
    ...range(4, i => pin(`d${i}`, `D${i}`, `Turns on digit ${i}, counting from the left. Pull it LOW to light that digit.`)),
    ...Object.keys(SEG_AT).map(s => segment(s, SEG_AT[s])), pin('dp', 'DP', DOT),
  ],
  matrix8x8: [
    ...range(8, i => pin(`r${i}`, `R${i}`, `Row ${i}. Drive it HIGH, through a resistor, to choose this row.`)),
    ...range(8, i => pin(`c${i}`, `C${i}`, `Column ${i}. Pull it LOW to light the dot where it meets a HIGH row.`)),
  ],
  lcd1602: screen(V5, SDA, SCL), lcd2004: screen(V5, SDA, SCL), oled096: screen(V35, SDA, SCL), oled130: screen(V35, SDA, SCL),
  tft24: screen(V35, NODATA, NOCLOCK), tft35: screen(V35, NODATA, NOCLOCK), nokia5110: screen(V33, NODATA, NOCLOCK), epaper: screen(V33, NODATA, NOCLOCK),

  // switches and inputs
  switch: [
    pin('left', 'Left', 'Joined to the middle leg when the switch is slid to the left.'),
    pin('common', 'Common', 'The middle leg. It is always joined to one of the two outer legs.'),
    pin('right', 'Right', 'Joined to the middle leg when the switch is slid to the right.'),
  ],
  toggle: [
    pin('left', 'Left', 'Joined to the middle leg when the lever is on the left contact.'),
    pin('common', 'Common', 'The middle leg. It is always joined to one of the two outer legs.'),
    pin('right', 'Right', 'Joined to the middle leg when the lever is on the right contact.'),
  ],
  rotary: [
    pin('1', '1', 'Joined to COM in position 1.'), pin('2', '2', 'Joined to COM in position 2.'),
    pin('common', 'COM', 'The common pin. The knob joins it to one of the four others.'),
    pin('3', '3', 'Joined to COM in position 3.'), pin('4', '4', 'Joined to COM in position 4.'),
  ],
  dipswitch: dip(4), dipswitch8: dip(8),
  pushbutton: [
    pin('1a', '1A', 'Side 1. Always joined to 1B.'), pin('1b', '1B', 'Side 1 again. Always joined to 1A.'),
    pin('2a', '2A', 'Side 2. Joined to side 1 only while you press.'), pin('2b', '2B', 'Side 2 again. Always joined to 2A.'),
  ],
  captouch: sensor('Goes HIGH while a finger touches the pad.'),
  keypad44: [
    ...range(4, i => pin(`r${i}`, `R${i}`, `Row ${i} of the keys, counting from the top.`)),
    ...range(4, i => pin(`c${i}`, `C${i}`, `Column ${i} of the keys, counting from the left.`)),
  ],

  // motors and outputs
  motor: coil('Current in here makes it turn anticlockwise, seen from above.', 'Current in here makes it turn the other way.'),
  servo: [pin('gnd', 'GND', 'The brown lead. Ground, 0 V.'), pin('vcc', 'VCC', 'The red lead. Power in, 5 V.'), pin('sig', 'SIG', 'The orange lead. Pulses from a board pin tell it which angle to turn to.')],
  stepper: [
    pin('common', 'COM', 'The red lead, shared by the four coils. It goes to +.'),
    ...['A', 'B', 'C', 'D'].map(c => pin(c.toLowerCase(), c, `Coil ${c}. Pull it LOW through the driver to power this coil.`)),
  ],
  bldc: ['A', 'B', 'C'].map(c => pin(c.toLowerCase(), c, `Phase ${c}. A speed controller powers the three phases in turn. Swapping any two leads reverses the motor.`)),
  vibmotor: coil('Goes to +.', 'Goes to −, through a transistor if a board controls it.'),
  solenoid: coil('Goes to +. Put the banded end of a protection diode here too.', 'Goes to −, through a transistor if a board controls it.'),
  buzzer: [pin('neg', '−', 'The shorter leg. It goes to GND.'), pin('pos', '+', 'The longer leg. It goes to a board pin that plays notes with tone. Steady power makes no sound.')],
  abuzzer: [pin('neg', '−', 'The shorter leg. It goes to GND.'), pin('pos', '+', 'The longer leg. It beeps as soon as this leg gets power.')],
  relay: [
    pin('vcc', 'VCC', V5), pin('gnd', 'GND', GND),
    pin('in', 'IN', 'The control pin. HIGH switches the relay over.'),
    pin('com', 'COM', 'The moving contact of the switch.'),
    pin('no', 'NO', 'Normally open. Joined to COM only while IN is HIGH.'),
    pin('nc', 'NC', 'Normally closed. Joined to COM while the relay is at rest.'),
  ],
  neopixel: [pin('vcc', 'VCC', V5), pin('gnd', 'GND', GND), pin('din', 'DIN', 'Data in. The colours for all the lights come in on this one wire.')],
  l298n: [
    pin('vcc', 'VCC', 'Power for the motors, often 9 to 12 V.'), pin('gnd', 'GND', GND),
    pin('ena', 'ENA', 'Turns motor A on when HIGH. Use PWM here to set its speed.'),
    pin('in1', 'IN1', 'Sets the direction of motor A, together with IN2. OUT1 copies it.'),
    pin('in2', 'IN2', 'Sets the direction of motor A, together with IN1. OUT2 copies it.'),
    pin('enb', 'ENB', 'Turns motor B on when HIGH. Use PWM here to set its speed.'),
    pin('in3', 'IN3', 'Sets the direction of motor B, together with IN4. OUT3 copies it.'),
    pin('in4', 'IN4', 'Sets the direction of motor B, together with IN3. OUT4 copies it.'),
    pin('out1', 'OUT1', 'To one lead of motor A.'), pin('out2', 'OUT2', 'To the other lead of motor A.'),
    pin('out3', 'OUT3', 'To one lead of motor B.'), pin('out4', 'OUT4', 'To the other lead of motor B.'),
  ],

  // power
  battery: coil('The red lead, 9 V above the black one. Current comes out here.', 'The black lead, the 0 V of your circuit. Current comes back here.'),
  aabattery: [pin('neg', '−', 'The black lead, the 0 V of your circuit. Current comes back here.'), pin('pos', '+', 'The red lead, about 3 V above the black one. Current comes out here.')],
  usbpower: [pin('neg', '−', 'Ground, 0 V. Current comes back here.'), pin('pos', '+', 'Gives a steady 5 V. Current comes out here.')],
  supply: coil('The red post. Gives the voltage you set.', 'The black post, 0 V. Current comes back here.'),
  isource: coil('The current you set comes out here.', 'The current comes back here.'),
  barreljack: [pin('sleeve', 'Sleeve', 'The outer ring of the plug. It is −.'), pin('center', 'Centre', 'The pin in the middle of the plug. It is +.')],
  regulator: [
    pin('in', 'IN', 'The higher voltage goes in here: 7 V or more, for example a 9 V battery.'),
    pin('gnd', 'GND', 'Ground, shared by the input and the output.'),
    pin('out', 'OUT', 'Gives a steady 5 V.'),
  ],
  lm317: [
    pin('adj', 'ADJ', 'Adjust. In this editor, join it to − and pick the voltage. A real one needs two resistors: one from OUT to here, and one from here to −.'),
    pin('out', 'OUT', 'Gives the voltage you chose. The metal tab is joined to it.'),
    pin('in', 'IN', 'The higher voltage goes in here. It must be 2 to 3 V above the output.'),
  ],

  // communication and storage
  hc05: [
    pin('vcc', 'VCC', V5), pin('gnd', 'GND', GND),
    pin('txd', 'TXD', 'Data out. It goes to the RX pin of the board.'),
    pin('rxd', 'RXD', 'Data in. It comes from the TX pin of the board. A real one takes only 3.3 V here.'),
    pin('state', 'STATE', 'Goes HIGH while a phone is paired.'),
    pin('en', 'EN', 'Hold it HIGH while it gets power to change its settings. Otherwise leave it empty.'),
  ],
  nrf24: [
    pin('gnd', 'GND', GND), pin('vcc', 'VCC', V33),
    pin('ce', 'CE', 'HIGH makes the radio send or listen.'),
    pin('csn', 'CSN', 'Chip select. The board pulls it LOW to talk to this module.'),
    pin('sck', 'SCK', SCK), pin('mosi', 'MOSI', MOSI), pin('miso', 'MISO', MISO),
    pin('irq', 'IRQ', 'Interrupt. It rests HIGH and goes LOW for an event, such as a message that arrived. In this editor it is LOW while the radio is linked.'),
  ],
  ds3231: [
    pin('32k', '32K', 'A steady 32,768 pulses a second, for other chips. Usually left empty.'),
    pin('sqw', 'SQW', 'A pulse every second, or an alarm signal. Usually left empty.'),
    pin('scl', 'SCL', SCL), pin('sda', 'SDA', SDA), pin('vcc', 'VCC', V35), pin('gnd', 'GND', GND),
  ],
  microsd: [
    pin('vcc', 'VCC', V5), pin('gnd', 'GND', GND),
    pin('cs', 'CS', 'Chip select. The board pulls it LOW to talk to this module.'),
    pin('mosi', 'MOSI', MOSI), pin('clk', 'CLK', SCK), pin('miso', 'MISO', MISO),
  ],
  // ---- everyday parts (more-parts.js)
  coincell: [pin('neg', '−', 'The black lead, the 0 V of your circuit. Current comes back here.'), pin('pos', '+', 'The red lead, about 3 V above the black one. Current comes out here.')],
  lipo: [pin('neg', '−', 'The black lead, the 0 V of your circuit. Current comes back here.'), pin('pos', '+', 'The red lead, about 3.7 V above the black one. Current comes out here.')],
  aa4: [pin('neg', '−', 'The black lead, the 0 V of your circuit. Current comes back here.'), pin('pos', '+', 'The red lead, about 6 V above the black one. Current comes out here.')],
  buck: [pin('inp', 'IN+', 'The + of your battery or supply. It must be about 1.2 V higher than the output.'), pin('inn', 'IN−', 'The − of your battery or supply.'), pin('outn', 'OUT−', 'Ground, 0 V, for your circuit. It is joined to IN− inside.'), pin('outp', 'OUT+', 'The lower voltage that you set comes out here.')],
  trimpot: [pin('end1', '1', 'One end of the resistor inside. Wire it to +.'), pin('wiper', 'Wiper', 'The middle leg. Its voltage moves between those of the two ends as you turn the screw.'), pin('end2', '3', 'The other end of the resistor inside. Wire it to −.')],
  slidepot: [pin('end1', '1', 'One end of the resistor inside. Wire it to +.'), pin('wiper', 'Wiper', 'The middle leg. Its voltage moves between those of the two ends as you move the slider.'), pin('end2', '3', 'The other end of the resistor inside. Wire it to −.')],
  bulb: twoEnds(),
  tilt: twoEnds(),
  reed: twoEnds(),
  flex: twoEnds(),
  fsr: twoEnds(),
  bargraph: range(20, i => pin(String(i), i <= 10 ? `A${i}` : `K${21 - i}`, i <= 10 ? `The + side of bar ${i}. Current goes in here.` : `The − side of bar ${21 - i}. Current comes out here.`)),
  bridge: [pin('pos', '+', 'The + of the output, whichever way round the input is.'), pin('ac1', '~', 'One side of the input. The two ~ legs can be swapped.'), pin('ac2', '~', 'The other side of the input.'), pin('neg', '−', 'The − of the output.')],
  tmp36: [pin('vcc', '+V', V35), pin('out', 'OUT', 'Its voltage follows the temperature: 0.5 V at 0 °C, and 0.01 V more for each degree. Wire it to an analog pin.'), pin('gnd', 'GND', GND)],
  dht22: between(V35, 'DATA', 'Sends the temperature and the humidity to a board pin. Read it with the DHT library.'),
  flame: [pin('vcc', 'VCC', V5), pin('gnd', 'GND', GND), pin('do', 'DO', 'Goes LOW when a flame is found, and is HIGH the rest of the time.'), pin('ao', 'AO', 'Its voltage falls as the flame comes closer. Wire it to an analog pin.')],
  water: [pin('vcc', 'VCC', V5), pin('gnd', 'GND', GND), pin('out', 'SIG', 'Its voltage rises with the water. Wire it to an analog pin.')],
  limit: [pin('com', 'COM', 'The common leg. It is joined to NC at rest, and to NO while the lever is pressed.'), pin('no', 'NO', 'Normally open. Joined to COM only while the lever is pressed.'), pin('nc', 'NC', 'Normally closed. Joined to COM until the lever is pressed.')],
  tip120: [pin('b', 'Base', 'The control leg. A small current in here turns it on. Give it a 1 kΩ resistor.'), pin('c', 'Collector', 'The current you switch goes in here. Wire it to the − side of the load.'), pin('e', 'Emitter', 'The current comes out here. Wire it to −.')],
  optocoupler: [pin('1', 'Anode', 'The + side of the LED inside. Give it a 330 Ω resistor.'), pin('2', 'Cathode', 'The − side of the LED inside.'), pin('3', 'Emitter', 'The output switch: current comes out here.'), pin('4', 'Collector', 'The output switch: current goes in here while the LED inside is lit.')],
  uln2003: range(16, i => (i <= 7 ? pin(String(i), `IN${i}`, `Input ${i}. Make it HIGH to turn on output ${i}, across from it on pin ${17 - i}.`) : i === 8 ? pin('8', 'GND', GND) : i === 9 ? pin('9', 'COM', 'Wire it to the + of the motor or relay. It catches the voltage kick when a coil is switched off.') : pin(String(i), `OUT${17 - i}`, `Output ${17 - i}. Pulls to GND while input ${17 - i} is HIGH. Wire it to the − side of the load.`))),
  shift595: [
    ...[...'BCDEFGH'].map((c, i) => pin(String(i + 1), `Q${c}`, `Output ${i + 1}. It shows bit ${i + 1} of what you sent, once the latch goes HIGH.`)),
    pin('8', 'GND', GND), pin('9', 'QH′', 'Passes the bits on. Wire it to SER of the next 595 to chain them.'),
    pin('10', 'SRCLR', 'Clear. LOW forgets everything, so wire it to 5 V.'), pin('11', 'SRCLK', 'Shift clock. Each time it goes HIGH, one bit is taken in from SER.'),
    pin('12', 'RCLK', 'Latch. When it goes HIGH, the 8 bits you sent appear on the outputs.'), pin('13', 'OE', 'Output enable. LOW turns the outputs on, so wire it to GND.'),
    pin('14', 'SER', 'Data in. Put the next bit here before the clock goes HIGH.'), pin('15', 'QA', 'Output 0. It shows bit 0 of what you sent, once the latch goes HIGH.'), pin('16', 'VCC', V5),
  ],
  counter4017: [[1, 5], [2, 1], [3, 0], [4, 2], [5, 6], [6, 7], [7, 3], [8], [9, 8], [10, 4], [11, 9], [12], [13], [14], [15], [16]].map(([i, q]) => (q !== undefined ? pin(String(i), `Q${q}`, `Goes HIGH when the count is ${q}.`) : {
    8: pin('8', 'GND', GND), 12: pin('12', 'CO', 'Carry out. HIGH for counts 0 to 4. Wire it to CLK of the next 4017 to count tens.'), 13: pin('13', 'EN', 'Stops the counting while it is HIGH. Wire it to GND to count.'),
    14: pin('14', 'CLK', 'Clock. Each time it goes HIGH, the next output turns on.'), 15: pin('15', 'RESET', 'HIGH goes back to Q0. Wire it to GND, or to an output to count to a smaller number.'), 16: pin('16', 'VDD', 'Power in, 3 to 15 V.'),
  }[i])),
  speaker: coil('The + side. Wire it through a 100 Ω resistor to a board pin.', 'The − side. Wire it to GND.'),
  fan: coil('The red lead. Wire it to +.', 'The black lead. Wire it to −, or to the transistor that switches the fan.'),
  pump: coil('The red lead. Wire it to +.', 'The black lead. Wire it to −, or to the transistor that switches the pump.'),
  voltmeter: coil('The red lead. Put it on the + side of what you measure.', 'The black lead. Put it on the − side of what you measure.'),
  ammeter: coil('The red lead. The current goes in here.', 'The black lead. The current comes out here.'),
  solar: [pin('neg', '-', 'The black lead. It goes towards the - side of the circuit.'), pin('pos', '+', 'The red lead. It is the + output, making up to 5.5 V in bright light.')],
  boost: [
    pin('inp', 'IN+', 'Power in from the lower supply, 2 to 24 V.'),
    pin('inn', 'IN-', 'The - side of the input supply. Joined to OUT- on the module.'),
    pin('outn', 'OUT-', 'The - side of the higher output. Joined to IN- on the module.'),
    pin('outp', 'OUT+', 'The + output. Set it higher than the input with the small screw.'),
  ],
  rain: [
    pin('vcc', 'VCC', V5), pin('gnd', 'GND', GND),
    pin('do', 'DO', 'Digital output. HIGH when the plate is dry, and LOW when rain passes the level you set.'),
    pin('ao', 'AO', 'Analog output. About VCC when dry and lower as the plate gets wetter.'),
  ],
  irreceiver: [
    pin('out', 'OUT', 'Signal output. It rests HIGH and goes LOW while a 38 kHz infrared signal is received.'),
    pin('gnd', 'GND', GND),
    pin('vcc', 'VCC', 'Power in, 2.7 to 5.5 V. Connect it to 5 V.'),
  ],
  adxl335: [
    pin('vcc', 'VCC', V35),
    pin('x', 'X', 'Analog output for the X axis. About 1.65 V at 0 g, and about 0.33 V higher for each extra g.'),
    pin('y', 'Y', 'Analog output for the Y axis. About 1.65 V at 0 g, and about 0.33 V higher for each extra g.'),
    pin('z', 'Z', 'Analog output for the Z axis. About 1.65 V at 0 g and about 1.98 V when lying flat, facing up.'),
    pin('gnd', 'GND', GND),
    pin('st', 'ST', 'Self-test. Leave it empty for normal use.'),
  ],
  bme280: [pin('vcc', 'VCC', V35), pin('gnd', 'GND', GND), pin('sda', 'SDA', SDA), pin('scl', 'SCL', SCL)],
  mq135: [
    pin('vcc', 'VCC', 'Power in. It needs 5 V; the heater draws about 150 mA.'),
    pin('gnd', 'GND', GND),
    pin('do', 'DO', 'Digital output. HIGH when the air is clean and LOW past the level set by the small screw.'),
    pin('ao', 'AO', 'Analog output. Rises from about 0 V in clean air towards VCC as the air gets more polluted.'),
  ],
  turbidity: [
    pin('vcc', 'VCC', 'Power in. Connect it to 5 V.'),
    pin('gnd', 'GND', GND),
    pin('sig', 'SIG', 'Analog output. About 4.2 V in clear water, falling to about 2.5 V when the water is very cloudy.'),
  ],
  ph: [
    pin('to', 'TO', 'Temperature output from the board\'s thermistor, about half the supply voltage at room temperature.'),
    pin('do', 'DO', 'Digital limit output. It is about 3.3 V normally and goes LOW when the pH passes the alarm level.'),
    pin('po', 'PO', 'Analog pH output. About 2.5 V at pH 7, rising about 0.18 V for each step more acidic and falling for alkali.'),
    pin('gnd', 'GND', 'Ground. Join it to the - side of the supply.'),
    pin('gnd2', 'GND', 'Second ground pin, joined to the other GND on the board.'),
    pin('vcc', 'VCC', 'Power in. Connect it to 5 V.'),
  ],
  mpu6050: [
    pin('vcc', 'VCC', V35), pin('gnd', 'GND', GND), pin('scl', 'SCL', SCL), pin('sda', 'SDA', SDA),
    pin('xda', 'XDA', 'Auxiliary I2C data for a second sensor. Leave it empty in most projects.'),
    pin('xcl', 'XCL', 'Auxiliary I2C clock for a second sensor. Leave it empty in most projects.'),
    pin('ad0', 'AD0', 'I2C address select. LOW or empty gives address 0x68; HIGH gives 0x69.'),
    pin('int', 'INT', 'Interrupt output. It can go LOW when a new reading is ready; optional.'),
  ],
};
PINOUT.halfboard = PINOUT.breadboard;
PINOUT.miniboard = PINOUT.breadboard.slice(2);
PINOUT.cable = PINOUT.wire;

const NO_HOLES = 'It has no pins. The pads are not joined to each other, and nothing conducts here in this editor.';
const CHIP = 'The dot and the notch mark pin 1, on a real chip too.';
const VARIES = 'The order differs between modules, so follow the letters printed on yours.';
const SCREEN = 'These are the pins the editor gives this screen. A real one talks over SPI and has more pins, such as CS, DC, RST, DIN, CLK and LED. Look up the pinout of yours before you wire it.';
const SIMPLE = 'These are the pins the editor gives this board. A real one has other pin names, so look up its own pinout before you build it.';

/** a line above the drawing: what differs on a real part, or why it has no pins */
export const PIN_NOTE = {
  solderboard: 'It has no pins. On a real one the strips are joined as on a breadboard. In this editor nothing conducts here.',
  perfboard: NO_HOLES, protoboard: NO_HOLES,
  breadboard: 'It has holes instead of pins. These are the holes that are joined inside.',
  halfboard: 'It has holes instead of pins. These are the holes that are joined inside.',
  miniboard: 'It has holes instead of pins. These are the holes that are joined inside.',
  arduino: 'These are the pins the editor gives this board. A real Uno has the same names, but on four separate headers, with more GND pins and also RESET, IOREF and AREF. Follow the names printed on yours.',
  leonardo: 'These are the pins the editor gives this board. A real Leonardo has the same names, but on four separate headers, with more GND pins and separate SDA and SCL. Follow the names printed on yours.',
  nano: 'These are the pins the editor gives this board. A real Nano has 30 pins in another order, and also A6 and A7. Follow the names printed on yours.',
  m2560: 'These are the pins the editor gives this board. A real Mega has many more, and its I²C and SPI pins are among those.',
  esp32: SIMPLE, esp8266: SIMPLE, pico: SIMPLE,
  mosfet: 'This is the order of a 2N7000. Other MOSFETs differ, and most big ones have gate, drain, source.',
  ic14: 'The gates sit in a different order on some of these chips. The drawing shows the 7400. On the 7402 each output comes before its inputs: 1, 4, 10 and 13 are outputs.',
  dipswitch: 'Two pins for each lever, one on each side.', dipswitch8: 'Two pins for each lever, one on each side.',
  pushbutton: 'Four legs, but only two sides.', led: 'Look at the length of the legs, or feel for the flat side of the rim.',
};
for (const t of ['timer555', 'ic16', 'dff7474', 'adder7483', 'l293d', 'lm358', 'atmega328p', 'optocoupler', 'uln2003', 'shift595', 'counter4017']) PIN_NOTE[t] = CHIP;
for (const t of ['pir', 'hcsr501', 'ir', 'sound', 'soil', 'hall', 'dht11', 'dht22', 'mq2', 'mq135', 'rotaryencoder', 'joystick', 'rfid', 'oled096', 'oled130', 'captouch', 'relay', 'neopixel', 'hc05', 'ds3231', 'microsd', 'flame', 'water', 'turbidity', 'buck', 'rain']) PIN_NOTE[t] = VARIES;
for (const t of ['tft24', 'tft35', 'nokia5110', 'epaper']) PIN_NOTE[t] = SCREEN;
PIN_NOTE.bmp280 = 'The order differs between modules. Boards with six pins also have CSB and SDO, which choose between I²C and SPI and set the address.';
PIN_NOTE.nrf24 = 'These pins are in one row here. A real module has two rows of four, so follow the pinout of yours.';
PIN_NOTE.rgbled = 'The longest leg is always the common one. The order of the colours differs between makers, so test each leg with a resistor.';
PIN_NOTE.l298n = 'Real modules are laid out in another way and also have a +5 V terminal for the logic. A jumper on the board decides if it gives 5 V or needs it.';
PIN_NOTE.boost = 'IN+ and IN- are on the input side, and OUT- and OUT+ are on the output side. The two - pads are joined on the board.';
PIN_NOTE.irreceiver = 'Some other IR receivers use a different order, so check yours.';
PIN_NOTE.adxl335 = 'Other GY-61 boards order the pins differently, so follow the letters printed on yours.';
PIN_NOTE.bme280 = 'Left to right, seen from the front: VCC, GND, SDA, SCL. Some boards order the pins differently, so follow the letters printed on yours.';
PIN_NOTE.ph = 'Left to right on this board: TO, DO, PO, GND, GND, VCC. Check the letters printed beside the pins, because some boards order them differently.';
PIN_NOTE.mpu6050 = 'Left to right, seen from the front: VCC, GND, SCL, SDA, XDA, XCL, AD0, INT. Follow the letters printed on yours.';

/** parts whose pins have numbers; on the others the number is left out */
export const NUMBERED = new Set(['atmega328p', 'timer555', 'ic14', 'ic16', 'dff7474', 'adder7483', 'l293d', 'lm358', 'sevenseg', 'dipswitch', 'dipswitch8', 'optocoupler', 'uln2003', 'shift595', 'counter4017', 'bargraph']);
