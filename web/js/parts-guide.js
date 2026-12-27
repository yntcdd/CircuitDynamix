// The Parts tab at the bottom of the editor: a picture and a plain description of every part.

/** what each part is for, and how to connect it. Keep the pins in step with what the simulator does */
export const PART_ABOUT = {
  // development boards
  arduino: 'A small computer you program to read sensors and switch things on and off. Pins 0 to 13 and A0 to A5 work at 5 V, and it gives your circuit 5 V, 3.3 V and GND. Click it to write its code.',
  m2560: 'A larger Arduino, for projects that run out of pins on the Uno. In this editor it has the same pins as the Uno and runs the same code.',
  nano: 'An Arduino small enough to push straight into a breadboard. It works like the Uno, with 5 V pins.',
  leonardo: 'An Arduino whose real chip can also act as a USB keyboard or mouse. Here it works like the Uno.',
  esp32: 'A fast board with Wi-Fi and Bluetooth, used for connected projects. A real one works at 3.3 V, so do not put 5 V into its pins.',
  esp8266: 'A low-cost board with Wi-Fi, often used for smart home projects. A real one works at 3.3 V.',
  pico: 'A small board from Raspberry Pi built around the RP2040 chip. A real one works at 3.3 V.',
  atmega328p: 'The chip that runs an Arduino Uno, on its own. Give it 5 V on pin 7 and GND on pin 8. Use it when you want a project without the whole board.',
  // breadboards
  breadboard: 'The base for building without solder. Each short row of five holes is joined inside, and the long + and − rails carry power along the edges. The gap down the middle keeps the two sides of a chip apart.',
  halfboard: 'A breadboard half as long, with 30 columns and power rails. Good for small circuits.',
  miniboard: 'A very small breadboard with 17 columns and no power rails. Good for one chip or a few parts.',
  solderboard: 'Laid out like a breadboard, but parts are soldered on so they stay for good. In this editor it is a blank board with no connections.',
  perfboard: 'A board of separate copper pads. On a real one you solder parts in and join the pads yourself. In this editor it is a blank board.',
  protoboard: 'A board of drilled pads for soldering a permanent version of a circuit you have tested. In this editor it is a blank board.',
  bbps: 'Puts power on a breadboard’s rails. It gives 5 V on one pin and 3.3 V on another, with a shared GND.',
  wire: 'Joins two points so current can pass between them. Click one hole or pin, then another. Click empty space on the way to bend it.',
  // passives
  resistor: 'Limits how much current flows. Put one in series with an LED so it does not burn out. A higher value in ohms (Ω) lets less current through.',
  pot: 'A resistor you adjust with a knob. Connect the two ends to + and −, and the middle leg gives a voltage in between. Used for dimmers and volume controls.',
  capacitor: 'Stores charge and lets it out again. Used to smooth power and to set timing. This kind has a direction: the stripe marks the − leg.',
  ceramic: 'A small capacitor with no + or − side, so it goes in either way round. Often placed beside a chip to keep its power steady.',
  inductor: 'A coil of wire that resists sudden changes in current. With steady current it acts almost like plain wire. Used in filters and power supplies.',
  transformer: 'Two coils on one iron core that pass power from one to the other with no wire between them. It only works with alternating current, so a battery gives nothing on the other side.',
  crystal: 'A piece of quartz that vibrates at an exact speed. Chips use it as a clock. It blocks steady current.',
  // diodes, LEDs and fuses
  led: 'Lights up when current flows from its longer + leg (anode) to its − leg (cathode). It does nothing the other way round. Always add a resistor, about 330 Ω with 9 V.',
  rgbled: 'Red, green and blue LEDs in one case. The k leg goes to −, and each colour needs its own resistor. Mix the three to make other colours.',
  irled: 'Makes infrared light, which your eyes cannot see. TV remotes use one. It needs a resistor, like any LED.',
  photodiode: 'Lets a little current through when light falls on it. Connect it backwards, with the cathode towards +, and add a resistor to turn the light level into a voltage.',
  diode: 'Lets current flow one way only, from the anode to the cathode. The silver band marks the cathode. It protects a circuit if power is connected backwards.',
  zener: 'Connected backwards, it blocks current until the voltage reaches a set level, then holds the voltage there. Used to limit a voltage. It needs a resistor in series.',
  schottky: 'A diode that wastes less voltage: about 0.3 V instead of 0.7 V. Used where power matters, such as in chargers.',
  fuse: 'Melts and cuts the circuit when too much current flows. Put it in series, right after the + of the supply.',
  // sensors
  ldr: 'Its resistance falls as light gets brighter. Pair it with a normal resistor to get a voltage that follows the light. Used in lights that come on in the dark.',
  thermistor: 'Its resistance falls as it warms up: 10 kΩ at 25 °C. Pair it with a normal resistor to measure temperature.',
  pir: 'Notices a warm body moving in front of it. Its output goes HIGH while it sees motion. Used in alarms and automatic lights.',
  hcsr501: 'A motion sensor with a white dome and two adjusting knobs. Its output goes HIGH, to 3.3 V, while it sees someone move.',
  ir: 'Shines infrared light and looks for the reflection. Its output goes LOW when something is close. Used on robots to avoid walls.',
  sound: 'A small microphone on a board. Its output voltage rises as the sound gets louder.',
  soil: 'Two prongs that go into soil. The output voltage rises when the soil is wet, so a circuit can tell when a plant needs water.',
  hall: 'Notices a magnet. Its output is LOW when one is near and HIGH when not. Used to count wheel turns and to sense closed doors.',
  mq2: 'Senses smoke and gases that can burn. One output rises with the amount of gas, and the other goes LOW when there is too much.',
  hcsr04: 'Measures distance with sound too high to hear. Send a signal to TRIG, and ECHO answers. On a real sensor, how long ECHO stays HIGH tells you the distance.',
  dht11: 'Measures temperature and humidity. A real one sends numbers on its data pin. Here the pin gives a voltage that rises with temperature.',
  ds18b20: 'A digital thermometer with three legs. A real one sends numbers on one wire. Here its output is a voltage that rises with temperature.',
  bmp280: 'Measures air pressure, which can be used to work out height or follow the weather. A real one talks to a board through SDA and SCL.',
  rotaryencoder: 'A knob that turns without stopping and sends pulses as it moves. The order of the pulses on CLK and DT tells you which way it turned. It also works as a push button.',
  joystick: 'A thumb stick like the one on a game controller. Two outputs give its left-right and up-down position as voltages, and pressing it closes a switch.',
  rfid: 'Reads the number inside a contactless card or key tag held close to it. Used for door locks. It needs 3.3 V.',
  // transistors
  npn: 'An electronic switch. A small current into the base lets a much bigger one flow from the collector to the emitter. Put a resistor on the base. The load goes on the + side.',
  pnp: 'Like the NPN, but it switches the + side. It turns on when its base is pulled lower than its emitter, through a resistor.',
  mosfet: 'A switch controlled by voltage. When the gate is more than about 2 V above the source, current can flow from drain to source. Good for motors and bright lights.',
  // chips
  timer555: 'A timer chip with 8 pins. With two resistors and a capacitor it can flash an LED or make a tone. Pin 8 goes to +, pin 1 to −.',
  ic14: 'A chip with logic gates such as AND, OR and NOT. Each output is HIGH or LOW depending on its inputs. Choose which chip it is after placing it. It needs 5 V.',
  ic16: 'Turns a 4-bit binary number into the right segments on a 7-segment display. Use it with a common anode display, and a resistor for each segment.',
  dff7474: 'Remembers two bits, each HIGH or LOW. It stores what is on D when told to by the clock pin. Used in counters and memory.',
  adder7483: 'Adds two 4-bit binary numbers and gives the sum, with a carry when the answer is too big. This is how computers do sums.',
  l293d: 'Lets a board run two motors in either direction. The input pins set the direction and the enable pins turn each motor on. Motor power goes to pin 8.',
  lm358: 'Two amplifiers in one chip. Each one compares its two inputs and moves its output to match. Used to boost small sensor signals. Pin 8 goes to +, pin 4 to −.',
  // displays
  sevenseg: 'Seven bar-shaped LEDs that show a digit from 0 to 9, plus a dot. Each segment needs its own resistor. The common pin goes to + or −, depending on the type.',
  seg4: 'Four digits in one part. The segment pins are shared, and pins D1 to D4 choose which digit is lit. Real clocks switch between digits too fast to see.',
  matrix8x8: '64 LEDs in a square. Make a row HIGH and a column LOW to light the dot where they cross. Used for icons and scrolling text.',
  lcd1602: 'A screen with two lines of 16 characters. Type the text it shows after placing it. It lights up when VCC and GND have power.',
  lcd2004: 'A bigger text screen, with four lines of 20 characters. Type the text it shows after placing it.',
  oled096: 'A small, sharp screen where each dot makes its own light. Good for text and simple pictures. Type the text it shows after placing it.',
  oled130: 'The same kind of screen as the 0.96-inch one, slightly larger and easier to read.',
  tft24: 'A colour screen for pictures and menus. Type the text it shows after placing it.',
  tft35: 'A large colour screen. On a real one you can also touch it to press buttons.',
  nokia5110: 'The screen from old Nokia phones. It uses very little power and shows simple black shapes and text.',
  epaper: 'A screen that looks like printed paper, as in an e-reader. A real one keeps its picture with the power off.',
  // switches and inputs
  switch: 'Slides left or right. The middle leg joins the leg on the side you slide it to. Use it to turn a circuit on and off.',
  toggle: 'A switch with a lever. The middle leg joins one side or the other, just like the slide switch.',
  rotary: 'A knob with four positions. It joins the common pin to one of four others, so you can choose between settings.',
  dipswitch: 'Four tiny switches in one case. Each lever joins the pin in front of it to the pin straight behind it. Good for setting a binary number.',
  dipswitch8: 'Eight tiny switches in one case. Each lever joins the pin in front of it to the pin straight behind it.',
  pushbutton: 'Connects only while you hold it down. The legs on the same side are always joined, and pressing it joins the two sides.',
  captouch: 'A button with no moving parts. Its output goes HIGH while a finger touches the pad.',
  keypad44: '16 keys that use only 8 pins. Pressing a key joins its row pin to its column pin. Used for door codes and calculators.',
  // motors and outputs
  motor: 'Spins when current flows through it. More current makes it faster, and swapping its two wires makes it turn the other way.',
  servo: 'Turns its arm to an angle and holds it there. It has three wires: power, GND and a signal that sets the angle. Used in robot arms.',
  stepper: 'Turns in small, exact steps by powering its four coils in order. Used in 3D printers. It needs a driver chip.',
  bldc: 'A strong, efficient motor with no brushes, as used in drones. A real one needs a speed controller to power its three wires in turn.',
  vibmotor: 'A tiny motor with an off-centre weight, so it shakes when it spins. This is what makes a phone buzz. Switch it with a transistor.',
  solenoid: 'A coil that pulls in a metal rod when current flows. Used in door locks and valves. Switch it with a transistor.',
  buzzer: 'Beeps when current flows from its + leg to its − leg. Used for alarms and doorbells.',
  abuzzer: 'Makes a steady tone as soon as it gets power, because the sound circuit is built in. The longer leg is +.',
  relay: 'Lets a small signal switch a separate circuit. When IN goes HIGH, COM moves from NC to NO. The two circuits never touch. It needs 5 V.',
  neopixel: 'A strip of colour LEDs controlled by one data wire. On a real strip, each light can have its own colour. It needs 5 V and GND.',
  l298n: 'A bigger motor driver on its own board, for two motors that need more current. IN1 and IN2 set the direction of the first motor, IN3 and IN4 the second.',
  // power
  battery: 'Gives 9 volts. The red lead is + and the black lead is −. Never join them directly: that is a short circuit.',
  aabattery: 'Two AA batteries in a holder, giving about 3 volts. The red wire is + and the black wire is −.',
  usbpower: 'A wall adapter that gives a steady 5 volts, like a phone charger. A good match for logic chips.',
  supply: 'Power for a workbench, set to the voltage you want. The red post is + and the black post is −. Set it to 5 V for logic chips.',
  isource: 'Pushes out the same current whatever is connected, by changing its own voltage. Mostly used in lessons and circuit problems.',
  barreljack: 'The round socket a wall adapter plugs into. The centre is + and the sleeve is −. It makes no power itself.',
  regulator: 'Turns a higher voltage into a steady 5 V. With the writing facing you, the legs are IN, GND and OUT. The spare voltage becomes heat.',
  lm317: 'Holds its output at a voltage you choose. On a real one, two resistors set it. The input must be higher than the output.',
  // communication and storage
  hc05: 'Adds Bluetooth to a board, so a phone can send it commands. It uses two data wires, TXD and RXD.',
  nrf24: 'A small radio for sending messages between two boards. You need one on each. It works at 3.3 V.',
  ds3231: 'An accurate clock with its own battery, so it keeps time when the power is off. A real one talks to a board through SDA and SCL.',
  microsd: 'Lets a board save files on a memory card and read them back. Used to record sensor readings.',
};

/**
 * @param groups  [[name, [type]]] the catalogue, in order
 * @param o       { info: {type: {name, spec}}, image(type) → url, words(type) → text to search, add(type) }
 */
export function createPartsGuide(groups, { info, image, words, add }) {
  const tab = document.getElementById('parts-tab'), panel = document.getElementById('parts-guide');
  const list = panel.querySelector('.pg-list'), search = panel.querySelector('input'), kind = panel.querySelector('select'), none = panel.querySelector('.pg-none');
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  let sections = null;

  function build() {
    const done = new Set();
    sections = groups.map(([name, types]) => {
      const box = el('section'), grid = el('ul', 'pg-grid'), cards = [];
      box.append(el('h3', '', name), grid);
      kind.append(new Option(name, name));
      for (const type of types) {
        if (done.has(type)) continue;                   // the breadboard supply is listed under two headings
        done.add(type);
        const card = el('li', 'pg-card'), text = el('div'), pic = el('img'), btn = el('button', '', 'Add to table');
        card.dataset.type = type;
        pic.src = image(type); pic.alt = ''; pic.loading = 'lazy'; pic.width = 104; pic.height = 78;
        btn.type = 'button';
        btn.setAttribute('aria-label', `Add to table: ${info[type].name}`);
        btn.onclick = () => { close(); add(type); };
        text.append(el('h4', '', info[type].name), el('p', 'pg-spec', info[type].spec), el('p', '', PART_ABOUT[type] ?? ''), btn);
        card.append(pic, text);
        grid.append(card);
        cards.push({ el: card, hay: `${name} ${words(type)} ${PART_ABOUT[type] ?? ''}`.toLowerCase() });
      }
      list.append(box);
      return { name, box, cards };
    });
  }
  function filter() {
    const want = search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    let any = false;
    for (const s of sections) {
      let shown = false;
      for (const c of s.cards) {
        const ok = (!kind.value || kind.value === s.name) && want.every(w => c.hay.includes(w));
        c.el.hidden = !ok;
        shown ||= ok;
      }
      s.box.hidden = !shown;
      any ||= shown;
    }
    none.hidden = any;
    list.scrollTop = 0;
  }
  function open() {
    if (!sections) build();
    panel.hidden = false;
    document.body.classList.add('parts-open');
    tab.setAttribute('aria-expanded', 'true');
    if (matchMedia('(hover: hover)').matches) search.focus({ preventScroll: true }); else panel.focus({ preventScroll: true });
  }
  function close() {
    if (panel.hidden) return;
    const inside = panel.contains(document.activeElement);
    panel.hidden = true;
    document.body.classList.remove('parts-open');
    tab.setAttribute('aria-expanded', 'false');
    if (inside) tab.focus({ preventScroll: true });
  }
  tab.onclick = () => (panel.hidden ? open() : close());
  panel.querySelector('.pg-close').onclick = close;
  search.oninput = kind.onchange = filter;
  for (const type of ['keydown', 'keyup']) panel.addEventListener(type, e => { if (type === 'keydown' && e.key === 'Escape') close(); e.stopPropagation(); });      // letters typed here are not shortcuts
  return { open, close };
}
