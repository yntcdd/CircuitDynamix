# How to make each part

[Back to the README](../README.md)

A part in CircuitForge 3D is five things that must agree: a 3D model, a set of pins, a description, a behavior and a schematic symbol. They share one short id, such as `resistor` or `dht22`, which is used in every file below.

## What a part is made of

| Piece | File | What it holds |
| --- | --- | --- |
| Pin positions | `blender/part_pins.json` | The model name, its kind, and x, y, z for every pin |
| 3D model | `blender/remodel_parts.py` | One Python function that builds the shape |
| Circuit board, if it has one | `blender/part_boards.py` | Board size, color, pins, small components and printed text |
| Name and summary | `web/js/parts-catalog.js` | `INFO` (name, one-line spec) and `PART_GROUPS` (where it is listed) |
| Description | `web/js/parts-guide.js` | `PART_ABOUT` (what it does) and `PART_USE` (how to use it) |
| Pinout | `web/js/pinouts.js` | The id, printed name and purpose of every pin |
| Pinout drawing | `web/js/pinout-art.js` | A flat drawing of the part, with its pins where they really are. The shape must show how to hold it. `pinout-draw.js` adds the labels |
| Behavior | `web/js/more-parts.js` | How it acts in a circuit, its panel, its limits and its movement |
| Schematic symbol | `web/js/schematic/symbols.js` | The flat drawing |

The scripts write three more files: `web/assets/models/<id>.glb`, `web/assets/thumbs/<id>.png` and `web/js/schematic/geom-data.js`. Never edit those by hand.

## Steps to add a part

Work from the real part to the model, then to the code. Pins come first, because everything else is checked against them.

1. **Find the real part.** Get its datasheet, a clear photo from the front and from above, and its size in millimeters.
2. **Write the pins** in `blender/part_pins.json`, one unit per breadboard hole (2.54 mm).
3. **Describe the board** in `blender/part_boards.py`, if the part sits on one. Then draw its picture: `python blender/part_art.py dht22`.
4. **Build the shape** in `blender/remodel_parts.py`: a function marked `@builds("dht22")`.
5. **Export it.** This writes the model and its picture: `blender -b --factory-startup --python blender/remodel_parts.py -- dht22`
6. **Look at the picture** in `web/assets/thumbs/` beside your photo. Fix the shape before going on.
7. **Add the texts:** `parts-catalog.js`, `parts-guide.js` and `pinouts.js`. Then draw the part in `pinout-art.js`.
8. **Add the behavior** in `more-parts.js` and the symbol in `schematic/symbols.js`.
9. **Measure the pins.** With `python server.py` running, run `node tools/gallery/geom.mjs`.
10. **Check the pinout:** `node tools/check_pinouts.mjs`. It must end with “All good”.
11. **Try it in the editor,** using the checklist at the end of this document.
12. **Finish up.** Run `node tools/stamp.mjs` so browsers load the new scripts. Run `node tools/i18n_missing.mjs <code>` to see which texts still need translating.

A part listed in `more-parts.js` is loaded by the editor automatically. When you change a model that already exists, also raise the `?v=` number in `loadPart` in `web/js/main.js`, so browsers do not keep the old one.

## Part information and pinouts

Copy the pinout from the manufacturer’s datasheet, for the exact package you are modeling. A wrong pin order is the worst mistake a part can have, because someone may wire a real one from it.

### What to collect

| Fact | Where it goes | Example (TMP36) |
| --- | --- | --- |
| Name and one-line spec | `INFO` | TMP36 Temperature Sensor, “Analog · 0.01 V per °C” |
| What it does | `PART_ABOUT` | Two or three short sentences |
| How to use it | `PART_USE` | What to wire it to, and what to watch for |
| Every pin | `PINOUT` | `['out', 'OUT', 'what it does']` |
| Which way to hold it | `PIN_NOTE` | “Left to right, with the flat face towards you.” |
| Supply limits | `fed` or `burn` | Above 7 V it burns out |

### Pin order

- **One row of legs:** list them left to right, seen from the front. The checking script enforces this.
- **Chips:** number them seen from above with the notch at the top. Pin 1 is top left; count down the left side and back up the right.
- **TO-92 parts** (small transistors): left to right with the flat face towards you.
- **TO-220 parts** (regulators, TIP120): left to right with the writing towards you.
- **Modules:** makers use different orders. Pick a common one, print the names on the board, and say in `PIN_NOTE` to follow the real one’s letters.

### Rules for the texts

- Every pin needs an id, a printed name and a sentence saying what it does.
- Ids are short and lowercase, such as `vcc`, `gnd`, `out`. Chips use their pin numbers.
- Use the same ids in the pins file, the pinout, the behavior and the symbol.
- Where the editor differs from the real part, say so. The ESP32 here has Uno-style pin names, and its note tells people to look up the real pinout.

### Which documentation to trust

1. The manufacturer’s datasheet
2. The official page of the board or module maker
3. A guide from a well-known shop, such as Adafruit or SparkFun

Do not take a pinout from a picture search alone.

## Modeling style

The style is **clean realism**: a brand-new part, recognizable at a glance, with real proportions, soft edges and correct printing. No dirt, scratches, cartoon outlines or exaggerated shapes.

### What makes a part look right

1. **Outline first.** Someone should know the part from its silhouette alone: the TO-92’s flat face, the LED’s dome and rim, the electrolytic’s tall can.
2. **Then the detail people use to identify it.** This means the pin 1 notch, the diode band, the − stripe, the longer LED leg and the printed name.
3. **Then small touches** that catch light, such as a groove, a screw or a solder joint.
4. **Leave out what nobody can see,** such as the inside of a closed case.

### Scale and position

| Rule | Value |
| --- | --- |
| Unit | 1 = 2.54 mm, one breadboard hole. Divide millimeters by 2.54 |
| Directions | x to the right, y to the back, z up. The front faces −y |
| Pins | On whole-hole spacing, so legs line up with the breadboard |
| Leg tips on new parts | z = 0 |
| Top of a flat module’s board | z = 1.64 (`ZT`), above its pin strip |
| Large bodies | Set back in +y, with leads coming forward to the pins |

Legs must fit the holes even when the real part’s legs are closer together. Bend the legs outward, as on the TO-92, instead of stretching the body.

### Shapes

The basic shapes are in `blender/kit.py`. The last two rows, for boards and standard cases, are in `blender/remodel_parts.py`. Each part collects its shapes with `p.add(material, shape)`; `module` and `stand` start the part for you.

| Tool | Use it for |
| --- | --- |
| `box`, `slab` | Cases and blocks with rounded edges |
| `lathe`, `cyl` | Anything round: cans, knobs, domes, lenses |
| `prism` | A flat outline pushed up: tabs, TO-92 bodies, plates |
| `tube` | Wires and bent legs; `flat=` makes a metal strip |
| `helix` | Springs, coils and filaments |
| `holed` | A plate with a real hole through it |
| `text` | Printed letters, laid just above the surface |
| `module`, `stand` | A whole board on pins, lying flat or standing up |
| `dip_shapes`, `to92` | Standard chip and transistor cases |

- **Round every visible edge.** Use a radius of 0.02 to 0.1 on small pieces, and up to 0.5 on large cases. A perfectly sharp edge looks fake.
- **Use enough sides on round shapes:** about 10 for wires, 28 for small bodies and 44 to 60 for large ones.
- **Keep surfaces from touching exactly.** Lift printing by 0.002 to 0.004 units, or the two surfaces flicker.
- **Reuse a case.** The 7805, LM317 and TIP120 share one function and differ only in their printing.

### Colors and materials

Take materials from the shared list `M`, so all parts look like one set. Add a new one only when a part has a color of its own, like the blue of a DHT11.

| Surface | Material | Look |
| --- | --- | --- |
| Legs | `tin` | Bright metal, roughness 0.28 |
| Header pins and contacts | `gold` | Warm metal, roughness 0.26 |
| Metal cans and shields | `brushed`, `steel`, `nickel` | Roughness 0.42, 0.30 and 0.16 |
| Chip cases | `epoxy` | Very dark gray, matte, roughness 0.62 |
| Plastic cases and headers | `black`, `white`, `blue` and others | Roughness 0.36 to 0.5 |
| Shiny screens and lenses | `gloss` | Roughness 0.18 |
| Rubber | `rubber` | Roughness 0.85 |
| Glass and clear plastic | `glass`, `clear`, `smoke` | See-through, almost mirror smooth |
| Print on chips | `laser` | Dull gray |
| Print on cases | `ink`, `inkd`, `inkr` | White, dark, red |
| Openings | `slot` | Nearly black, to suggest depth |

- Never use pure black or pure white. The darkest plastics are about 0.02 and the whites about 0.84.
- A material is either metal (1) or not (0). Values between are only for coated or oxidized surfaces.
- Wires follow habit: red for +, black for −, and other colors for signals.

### Printing and boards

Print the real marking (`NE555P`, `L7805CV`, `103`) in Arial Bold, small enough to look printed. Circuit boards get a picture drawn by `part_art.py`, showing tracks, pads and pin names. The small components on top are real 3D shapes in the same spots. Both come from `part_boards.py`, so they always match.

### Moving pieces and special names

A piece that moves goes on its own node: `p.node("Trimmer_Screw", position, role="knob")`. Put the node on the axis it turns around. The editor finds pieces by these names, so spell them exactly.

| Kind | Names |
| --- | --- |
| Roles | `knob`, `slider`, `plunger`, `lever1`…, `rotor`, `horn`, `flap`, `can`, `magnet` |
| Lenses that light up | `LED_Epoxy`, `RGB_Epoxy`, `NeoPixel_LED` |
| Screens | `Display_Screen` |
| Display segments and bars | `Seg_a` to `Seg_g`, `Seg_dp`, `Bar_1` to `Bar_10` |
| Resistor | `Resistor_Body`, `Band1` to `Band4` |
| Bulb wire | `Bulb_Filament` |

Breadboards, LED lenses and thin wire legs are redrawn by the editor (`web/js/parts-look.js`). To change those, change that file too.

### Level of detail

The editor loads every model at the start, so each one has to stay small. Outside the breadboards and development boards, today’s typical part has about 1,800 triangles and a 70 KB file. Aim for under 5,000 triangles and 150 KB; the largest of these parts, the brushless motor, has about 8,100.

### The catalog picture

The export script makes it: 320 × 240 pixels, transparent background, no perspective, seen from the front right and above. Every part gets the same light and angle, so do not make one by hand.

### A complete small example

This is the whole trimmer potentiometer: a blue case, a dark recess, a white screw that turns, its printing and three legs.

```python
@builds("trimpot")
def trimpot(k):
    p = part(k)                                   # reads the pins
    p.add(M["blue"], box(2.8, 2.6, 1.55, 0, 0, 1.08, 0.08, 2),
          *[box(0.3, 2.3, 0.12, a, 0, 0.3, 0.02, 1) for a in (-0.5, 0.5)])
    p.add(M["slot"], lathe([(1.02, 1.862), (0, 1.862)], seg=36))
    kn = p.node("Trimmer_Screw", (0, 0, 1.9), role="knob")
    p.add(M["white"], cyl(0.92, 0.28, 0, 0, 1.74, seg=36, b=0.04), on=kn)
    p.add(M["slot"], box(1.3, 0.2, 0.01, 0, 0, 2.026),
          box(0.2, 0.62, 0.012, 0, 0.32, 2.026), on=kn)
    p.add(M["ink"], text("103", 0.5, 0, -1.305, 1.1, "front"))
    p.add(M["tin"], *[pin(x, 0, 0, 0.42, 0.2) for x in (-1, 0, 1)])
    return p
```

⚠️ Build models with `remodel_parts.py`, or with `build_models.bat`, which runs it. Do not run the older `build_parts.py`, `build_catalog_upgrade.py` or `build_more_parts*.py`: they write their old models over the current ones.

## Behavior in a circuit

The simulator sees a part as resistors, voltages and diodes between its pins. Each one is a line: `[name, from pin, to pin, ohms, volts, diode]`. The line with an empty name is the main one, whose current the panel shows.

Add the part to `MORE` in `web/js/more-parts.js`. Use only the fields it needs.

| Field | What it does |
| --- | --- |
| `props` | Starting settings, such as `{ temp: 22 }` |
| `needs` | Pins that must be wired. **Debug** warns if they are not |
| `base` | The lines that are always there |
| `state0`, `next`, `live` | A state, how it changes, and the lines it adds. For chips and sensors that need power |
| `clock` | Reacts to pulses, for counters and shift registers |
| `read` | Works out the values to show |
| `panel`, `meter` | The side panel and the floating label |
| `burn`, `fed` | The most it can take before it burns out |
| `flip`, `press` | The setting a click changes, or that holding it down changes |
| `init`, `pose` | Finds the moving or glowing pieces, and moves them |

The simplest useful part is a light bulb: `base: () => [['', 'p1', 'p2', 60, 0]]`, which is a 60 Ω resistor. The TMP36 adds a voltage on its output, `0.5 + 0.01 × temperature`, but only while its supply is above 2.6 V.

Take limits from the datasheet and leave a little room, so a sensible circuit never burns out.

## Every part

The tables list all 138 parts in the order of the Components panel. **Pins** are the ones the editor uses, in the order explained under “Pin order”. **Size** is the finished model in millimeters, legs included: width × depth × height. What each pin does is in `web/js/pinouts.js` and on the [Parts page](https://circuitforge-3d.web.app/parts.html).

Datasheet links are for the part or the main chip on the module. No link means none was checked; look one up for your exact version.

### Development boards

The seven boards from the Uno to the Pico share the same 24 pins here: 3V3, 5V, GND, VIN, A0–A5, D0–D13. Real boards have more pins, in another order. All are built as a printed board with real components on top.

| Part | Know this | Size | How to model it | Docs |
| --- | --- | --- | --- | --- |
| Arduino Uno `arduino` | 5 V logic | 74.1 × 53.1 × 9.1 | Teal board, black socket strips with open holes, big DIP chip, USB-B and power jack | [Arduino](https://docs.arduino.cc/hardware/uno-rev3/) |
| Arduino Mega 2560 `m2560` | 5 V logic, runs the same code | 78.1 × 26.9 × 7.5 | Longer board on four feet, square chip in the middle | [Arduino](https://docs.arduino.cc/hardware/mega-2560/) |
| Arduino Nano `nano` | 5 V logic, fits a breadboard | 33.2 × 12.2 × 5.6 | Slim blue board, chip turned 45°, mini USB, pin strips above and below | [Arduino](https://docs.arduino.cc/hardware/nano/) |
| Arduino Leonardo `leonardo` | 5 V logic, ATmega32U4 | 54.3 × 21.8 × 6.6 | Socket strips and one square chip | [Arduino](https://docs.arduino.cc/hardware/leonardo/) |
| ESP32 DevKit `esp32` | 3.3 V logic, Wi-Fi and Bluetooth | 55.2 × 24.4 × 5.6 | Black board, silver radio module, two buttons | [Espressif](https://documentation.espressif.com/esp32_datasheet_en.pdf) |
| ESP8266 NodeMCU `esp8266` | 3.3 V logic, Wi-Fi | 53.3 × 21.8 × 5.6 | Navy board, silver radio module, two buttons | [Espressif](https://www.espressif.com/sites/default/files/documentation/0a-esp8266ex_datasheet_en.pdf) |
| Raspberry Pi Pico `pico` | 3.3 V logic, RP2040 | 48.3 × 17.8 × 5.6 | Green board, half-round edge pads, white button | [Raspberry Pi](https://datasheets.raspberrypi.com/pico/pico-datasheet.pdf) |
| ATmega328P `atmega328p` | The Uno’s chip. Burns above 6 V | 34.8 × 8.6 × 4.9 | 28-leg DIP case with notch and pin 1 dot | [Microchip](https://ww1.microchip.com/downloads/en/DeviceDoc/Atmel-7810-Automotive-Microcontrollers-ATmega328P_Datasheet.pdf) |

ATmega328P pins 1–28: RESET, PD0, PD1, PD2, PD3, PD4, VCC, GND, XTAL1, XTAL2, PD5, PD6, PD7, PB0, PB1, PB2, PB3, PB4, PB5, AVCC, AREF, GND, PC0, PC1, PC2, PC3, PC4, PC5.

### Breadboards and wires

| Part | Holes or pins | Size | How to model it |
| --- | --- | --- | --- |
| Breadboard `breadboard` | 60 columns; a–e and f–j joined; + and − rails | 157.5 × 53.3 × 8.4 | Off-white block, square holes with sloped rims, center channel, red and blue rail lines. The rail holes sit half a step beside the columns. Dovetail tabs in front (3) and on the right (2), matching slots behind and on the left, as separate `Body_Edges` and `Body_Slots` meshes |
| Half-Size Breadboard `halfboard` | 30 columns, with rails | 81.3 × 53.8 × 8.4 | Same function, shorter, with the same tabs and slots |
| Mini Breadboard `miniboard` | 17 columns, no rails | 50.8 × 33 × 8.4 | Same function, no rails; tabs in front (2) and on the right (1) |
| Solderable Breadboard `solderboard` | None; nothing conducts | 50.8 × 27.9 × 0.6 | Tan board, copper strips, tinned pads |
| Perfboard `perfboard` | None; nothing conducts | 38.1 × 24.1 × 0.6 | Brown board, separate copper pads |
| PCB Prototype Board `protoboard` | None; nothing conducts | 40.6 × 25.4 × 0.6 | Blue board, gold pads, printed row letters |
| Breadboard Power Supply `bbps` | GND, 3V3, 5V | 17.6 × 9.3 × 8.5 | Black module, power jack, USB socket, two regulators |
| Jumper Wire `wire` | 1, 2 | Any length | Drawn by the editor, not in Blender |
| Jumper Cable `cable` | 1, 2 | Any length | Drawn by the editor: soft wire with a plug on each end |

### Passives

| Part | Know this | Pins | Size | How to model it |
| --- | --- | --- | --- | --- |
| Resistor `resistor` | 330 Ω to start. Burns above 1 W | 1, 2 | 10.5 × 2.7 × 6.8 | Turned “dog bone” body, four color bands, axial wires |
| Potentiometer `pot` | 10 kΩ | End 1, Wiper, End 2 | 9.4 × 8.9 × 9.7 | Blue base, fluted black knob with a white mark; the knob turns |
| Trimmer `trimpot` | 10 kΩ, burns above 0.5 W | 1, Wiper, 3 | 7.1 × 6.6 × 5.2 | Small blue block, white slotted screw that turns |
| Slide Potentiometer `slidepot` | 10 kΩ | 1, Wiper, 3 | 35.1 × 6.6 × 9.6 | Long metal case, dark slot, scale, black cap that slides |
| Capacitor `capacitor` | 100 µF, burns above 25 V or backwards | −, + | 5.1 × 5.1 × 13.7 | Tall can, printed sleeve with − stripe, vent lines on top |
| Ceramic Capacitor `ceramic` | 100 nF, no direction | 1, 2 | 5.7 × 1.5 × 8.6 | Orange dipped disc printed 104, resin running down the legs |
| Inductor `inductor` | 10 mH, burns above 3 A | 1, 2 | 6.7 × 6.5 × 8.5 | Dark ferrite drum with visible copper turns, printed 103 |
| Transformer `transformer` | Works on AC only | PRI 1, PRI 2, SEC 1, SEC 2 | 12.2 × 9.4 × 13.2 | Stack of steel sheets, yellow tape, copper windings |
| Crystal `crystal` | 16 MHz, open to steady current | 1, 2 | 7.9 × 3.4 × 7.4 | Low oval metal can with a base rim, printed 16.000 |

### Diodes, LEDs and fuses

| Part | Know this | Pins | Size | How to model it | Docs |
| --- | --- | --- | --- | --- | --- |
| LED `led` | 5 mm, burns above 50 mA | Cathode −, Anode + | 5.2 × 5.4 × 17.5 | Clear dome, rim with a flat side at the cathode, cup and post inside, longer + leg |  |
| RGB LED `rgbled` | Common cathode, a resistor per color | G, K, R, B | 8.1 × 5.4 × 17.5 | LED shape with a milky lens and four legs, K the longest |  |
| LED Bar Graph `bargraph` | 10 separate LEDs | 1–10: A1 to A10. 11–20: K10 to K1 | 26.2 × 9.9 × 6.1 | White block, dark face, ten named bars |  |
| Light Bulb `bulb` | 3 to 9 V, burns above 13 V | 1, 2 | 9.1 × 9.1 × 16.5 | Black socket, screw thread, thin glass, coiled filament |  |
| Infrared LED `irled` | About 1.2 V, light is invisible | Cathode −, Anode + | 5.2 × 5.4 × 17.5 | LED shape, violet-tinted lens |  |
| Photodiode `photodiode` | Current follows light | Cathode −, Anode + | 5.2 × 5.4 × 17.5 | LED shape, nearly black lens |  |
| Diode `diode` | 1N4001, 1 A, 0.7 V drop | Anode +, Cathode − | 10.6 × 2.6 × 6.4 | Black cylinder, light band at the cathode | [Vishay](https://www.vishay.com/docs/88503/1n4001.pdf) |
| Zener Diode `zener` | Holds 5.1 V in reverse | Anode +, Cathode − | 10.6 × 2 × 6.1 | Small orange glass body, black band, metal inside |  |
| Schottky Diode `schottky` | 1N5819, 0.3 V drop | Anode +, Cathode − | 10.6 × 2.6 × 6.4 | Same as the diode, with a white band | [Vishay](https://www.vishay.com/docs/88525/1n5817.pdf) |
| Bridge Rectifier `bridge` | KBP206, 2 A | +, \~, \~, − | 14 × 3.2 × 11.9 | Flat black block with one cut corner, marks above the legs |  |
| Fuse `fuse` | Melts above 0.5 A | 1, 2 | 11.8 × 3.5 × 5.6 | Glass tube, metal end caps, thin wire inside |  |

### Sensors

Most are modules: a small printed board on a pin strip, with one recognizable sensor on top. Start with `module(key)` and add that sensor.

| Part | Know this | Pins | Size | How to model it | Docs |
| --- | --- | --- | --- | --- | --- |
| Photoresistor `ldr` | Resistance falls in light | 1, 2 | 6.6 × 7.2 × 4.7 | Pale disc with two flat sides and a red zigzag track under a clear coat |  |
| Thermistor `thermistor` | NTC, 10 kΩ at 25 °C | 1, 2 | 5.5 × 1.9 × 8.5 | Dark dipped disc printed 103 |  |
| TMP36 `tmp36` | 0.5 V at 0 °C, plus 0.01 V per °C | +V, OUT, GND | 5.9 × 4.6 × 7.5 | TO-92 case | [Adafruit](https://learn.adafruit.com/tmp36-temperature-sensor) |
| PIR Motion Sensor `pir` | HIGH on motion | VCC, OUT, GND | 12.4 × 13.2 × 8.4 | Green board, white dome of small flat panes | [Adafruit](https://learn.adafruit.com/pir-passive-infrared-proximity-motion-sensor) |
| HC-SR501 `hcsr501` | HIGH on motion | VCC, OUT, GND | 12.4 × 13.2 × 9 | Same, larger dome and two orange trimmers | [Adafruit](https://learn.adafruit.com/pir-passive-infrared-proximity-motion-sensor) |
| IR Obstacle Sensor `ir` | LOW when something is close | VCC, GND, OUT | 11.7 × 9.6 × 6.7 | One clear and one dark LED facing forward, black wall between |  |
| IR Receiver `irreceiver` | 38 kHz remote receiver, output LOW while receiving | OUT, GND, VCC | 6.3 × 5.6 × 10.4 | Black three-leg receiver with a dark round lens, printed 1838 | [VS1838B](https://radiolux.com.ua/files/pdf/VS1838B.pdf) |
| Sound Sensor `sound` | Analog, follows loudness | VCC, GND, OUT | 12.4 × 9.9 × 6.6 | Red board, round metal microphone with a felt face |  |
| Soil Moisture `soil` | Analog, follows moisture | VCC, GND, OUT | 12.4 × 14.8 × 4.8 | Two pointed gold prongs at the front |  |
| Water Level `water` | Analog, 0 to 4 cm | VCC, GND, SIG | 13.7 × 25.8 × 4.8 | Long red board with ten gold stripes |  |
| Rain Sensor `rain` | Analog falls as it gets wetter, DO LOW in rain | VCC, GND, DO, AO | 12.7 × 21.1 × 5.8 | Blue LM393 board and a separate comb plate on two wires | [FC-37](https://mantech.co.za/datasheets/products/170689_BG.pdf) |
| Turbidity Sensor `turbidity` | Analog water clarity, falls in cloudy water | VCC, GND, SIG | 12.7 x 20.6 x 6.2 | Blue board, optical probe on a short cable with two clear prongs | [DFRobot](https://media.digikey.com/pdf/data%20sheets/dfrobot%20pdfs/sen0189_web.pdf) |
| pH Sensor Module `ph` | PH-4502C analog pH, 0 to 14 | TO, DO, PO, GND, GND, VCC | 20.3 x 22.6 x 7.1 | Blue board, two trimmers, BNC socket and black probe with glass bulb | [PH-4502C](https://uelectronics.com/wp-content/uploads/2019/10/ph-sensor-ph-4502c.pdf) |
| Hall Effect `hall` | LOW near a magnet | VCC, GND, OUT | 11.2 × 9.1 × 7.7 | Small three-leg sensor standing up, printed 44E |  |
| MQ-2 Gas `mq2` | Digital and analog outputs | VCC, GND, DO, AO | 14.2 × 12.4 × 8.9 | Black base and a round can of steel mesh |  |
| MQ-135 Air Quality `mq135` | Analog rises with pollution, DO alarm | VCC, GND, DO, AO | 14.2 x 12.4 x 8.9 | Blue board and round steel-mesh gas can, printed MQ-135 | [Joy-IT](https://www.joy-it.net/files/files/Produkte/SEN-MQ135-V2/SEN-MQ135-V2_Datasheet-EN_2026-01-15.pdf) |
| Flame `flame` | DO goes LOW and AO falls near fire | VCC, GND, DO, AO | 12.7 × 13.8 × 7 | Red board, dark LED lying over the front edge |  |
| HC-SR04 `hcsr04` | Distance by sound | VCC, TRIG, ECHO, GND | 23.9 × 6.4 × 11.3 | Standing blue board, two mesh-topped cans marked T and R | [SparkFun](https://cdn.sparkfun.com/datasheets/Sensors/Proximity/HCSR04.pdf) |
| DHT11 `dht11` | Temperature and humidity | VCC, DATA, GND | 13.7 × 9.1 × 6.6 | Blue case with a real slotted grille | [Adafruit](https://learn.adafruit.com/dht) |
| DHT22 `dht22` | −40 to 80 °C, 0.1° steps | VCC, DATA, GND | 13.7 × 9.1 × 7.3 | Larger white case, finer grille | [Adafruit](https://learn.adafruit.com/dht) |
| DS18B20 `ds18b20` | Digital thermometer | GND, DQ, VDD | 5.9 × 4.6 × 7.5 | TO-92 case | [Datasheet](https://cdn-shop.adafruit.com/datasheets/DS18B20.pdf) |
| Flex Sensor `flex` | 25 kΩ flat, 100 kΩ bent | 1, 2 | 4.8 × 35.8 × 2.8 | Long thin brown film with dark pads | [Datasheet](https://cdn.sparkfun.com/datasheets/Sensors/ForceFlex/FLEX%20SENSOR%20DATA%20SHEET%202014.pdf) |
| Force Sensor `fsr` | FSR402, resistance falls when pressed | 1, 2 | 14 × 26 × 2.6 | Thin film: round pad on a narrow tail | [Interlink](https://www.interlinkelectronics.com/fsr-402) |
| BMP280 `bmp280` | Air pressure, I²C | VCC, GND, SDA, SCL | 10.2 × 8.1 × 5.1 | Purple board, tiny metal can with a pinhole | [Adafruit](https://learn.adafruit.com/adafruit-bmp280-barometric-pressure-plus-temperature-sensor-breakout) |
| BME280 Environment `bme280` | Temperature, humidity and pressure, I?C | VCC, GND, SDA, SCL | 10.2 x 8.1 x 5.1 | Blue board, tiny metal can with a pinhole | [Adafruit](https://learn.adafruit.com/adafruit-bme280-humidity-barometric-pressure-sensor-breakout) |
| ADXL335 `adxl335` | 3-axis accelerometer, ±3 g, analog outputs | VCC, X, Y, Z, GND, ST | 15.2 × 10.8 × 5.0 | Blue board, square chip, two capacitors and printed pin names | [Analog Devices](https://www.analog.com/media/en/technical-documentation/data-sheets/adxl335.pdf) |
| MPU6050 Gyro `mpu6050` | GY-521 6-axis accelerometer + gyroscope, I?C | VCC, GND, SCL, SDA, XDA, XCL, AD0, INT | 20.3 x 14.2 x 5.0 | Blue board, square chip, small regulator and eight printed pins | [TDK](https://invensense.tdk.com/wp-content/uploads/2015/02/MPU-6000-Datasheet1.pdf) |
| Rotary Encoder `rotaryencoder` | Turns without end, has a push switch | VCC, GND, CLK, DT, SW | 12.7 × 10.2 × 10.1 | Steel body, fluted black knob |  |
| Joystick `joystick` | Two analog axes and a switch | VCC, GND, VRX, VRY, SW | 14.2 × 12.4 × 10.2 | Steel box, black boot and thumb cap |  |
| RFID RC522 `rfid` | 13.56 MHz, SPI, 3.3 V | 3.3V, GND, SDA, SCK, MOSI, MISO, IRQ, RST | 21.3 × 14.5 × 5.2 | Blue board with a printed square antenna coil |  |

### Transistors

| Part | Know this | Pins | Size | How to model it | Docs |
| --- | --- | --- | --- | --- | --- |
| NPN `npn` | 2N2222, burns above 0.6 A | Emitter, Base, Collector | 5.9 × 4.6 × 10 | TO-92: round back, flat printed face, legs bent outward |  |
| PNP `pnp` | 2N3906, switches the + side | Emitter, Base, Collector | 5.9 × 4.6 × 10 | Same case, other print | [onsemi](https://www.onsemi.com/pdf/datasheet/2n3906-d.pdf) |
| TIP120 `tip120` | Darlington, up to 5 A | Base, Collector, Emitter | 7.1 × 2.3 × 13.3 | TO-220: black block, metal tab with a hole | [onsemi](https://www.onsemi.com/pdf/datasheet/tip120-d.pdf) |
| MOSFET `mosfet` | 2N7000, on above 2 V at the gate | Source, Gate, Drain | 5.9 × 4.6 × 10 | TO-92 | [onsemi](https://www.onsemi.com/pdf/datasheet/nds7002a-d.pdf) |
| Optocoupler `optocoupler` | PC817, signal by light | 1 Anode, 2 Cathode, 3 Emitter, 4 Collector | 4.6 × 7.8 × 4.9 | Four-leg DIP case |  |

### Logic and analog chips

All use `dip_shapes`: a matte black case with slightly sloped sides, a notch, a pin 1 dot, stamped legs and the real part number. Only the number of legs and the print change. Pins are listed from 1 up.

| Part | Know this | Pins, from 1 | Size | Docs |
| --- | --- | --- | --- | --- |
| 555 Timer `timer555` | Burns above 18 V | GND, TRIG, OUT, RESET, CTRL, THRES, DISCH, VCC | 9.2 × 7.1 × 4.9 | [TI](https://www.ti.com/lit/ds/symlink/ne555.pdf) |
| Logic Chip `ic14` | 7400 family. The 7402 has its outputs first | Gates on 1–6 and 8–13, 7 GND, 14 VCC | 16.8 × 7.8 × 6.8 | [TI, 74LS00](https://www.ti.com/lit/ds/symlink/sn74ls00.pdf) |
| 74LS47 Decoder `ic16` | Drives a 7-segment display | B, C, LT, BI/RBO, RBI, D, A, GND, e, d, c, b, a, g, f, VCC | 19.4 × 7.8 × 6.8 | [TI](https://www.ti.com/lit/ds/symlink/sn74ls47.pdf) |
| 7474 Flip-Flop `dff7474` | Remembers two bits | 1CLR, 1D, 1CLK, 1PRE, 1Q, 1Q̄, GND, 2Q̄, 2Q, 2PRE, 2CLK, 2D, 2CLR, VCC | 16.8 × 7.8 × 4.9 | [TI](https://www.ti.com/lit/ds/symlink/sn74ls74a.pdf) |
| 74LS283 Adder `adder7483` | Adds two 4-bit numbers | S2, B2, A2, S1, A1, B1, C0, GND, C4, S4, B4, A4, S3, A3, B3, VCC | 19.4 × 7.8 × 4.9 | [TI](https://www.ti.com/lit/ds/symlink/sn74ls283.pdf) |
| 74HC595 Shift Register `shift595` | 8 outputs from 3 pins | QB, QC, QD, QE, QF, QG, QH, GND, QH′, SRCLR, SRCLK, RCLK, OE, SER, QA, VCC | 19.4 × 7.8 × 4.9 | [TI](https://www.ti.com/lit/ds/symlink/sn74hc595.pdf) |
| CD4017 Counter `counter4017` | One of 10 outputs at a time | Q5, Q1, Q0, Q2, Q6, Q7, Q3, GND, Q8, Q4, Q9, CO, EN, CLK, RESET, VDD | 19.4 × 7.8 × 4.9 | [TI](https://www.ti.com/lit/ds/symlink/cd4017b.pdf) |
| L293D Motor Driver `l293d` | Two H-bridges | 1,2EN, 1A, 1Y, GND, GND, 2Y, 2A, VCC2, 3,4EN, 3A, 3Y, GND, GND, 4Y, 4A, VCC1 | 19.4 × 7.8 × 4.9 | [TI](https://www.ti.com/lit/ds/symlink/l293d.pdf) |
| ULN2003 Driver `uln2003` | 7 strong switches | IN1–IN7, GND, COM, OUT7–OUT1 | 19.4 × 7.8 × 4.9 | [TI](https://www.ti.com/lit/ds/symlink/uln2003a.pdf) |
| LM358 Op-Amp `lm358` | Two amplifiers. Burns above 32 V | OUT1, IN1−, IN1+, V−, IN2+, IN2−, OUT2, V+ | 12.7 × 9.4 × 4.9 | [TI](https://www.ti.com/lit/ds/symlink/lm358.pdf) |

### Displays

Except for the 7-segment digit and the two panel meters, displays stand upright on a bent pin row: start with `stand(key)`, add a frame and call `screen()`. The editor paints the picture on the `Display_Screen` material.

| Part | Know this | Pins | Size | How to model it | Docs |
| --- | --- | --- | --- | --- | --- |
| 7-Segment `sevenseg` | One digit, a resistor per segment | 1–10: E, D, COM, C, DP, B, A, COM, F, G | 12.6 × 19.2 × 10.8 | White block, black face, slanted segments, each its own material |  |
| 4-Digit 7-Segment `seg4` | Four digits | D1–D4, A–G, DP | 33.5 × 2.3 × 13.6 | Wide white frame, one painted screen |  |
| 8×8 LED Matrix `matrix8x8` | 64 LEDs | R1–R8, C1–C8 | 42.2 × 2.8 × 19.3 | Square block with a chip on each side |  |
| 16×2 LCD `lcd1602` | 2 lines of 16, I²C | VCC, GND, SDA, SCL | 23.4 × 2.3 × 12.2 | Green board, thick black bezel with metal tabs | [HD44780](https://cdn.sparkfun.com/assets/9/5/f/7/b/HD44780.pdf) |
| 20×4 LCD `lcd2004` | 4 lines of 20, I²C | VCC, GND, SDA, SCL | 27.4 × 2.3 × 15 | Same, larger | [HD44780](https://cdn.sparkfun.com/assets/9/5/f/7/b/HD44780.pdf) |
| 0.96" OLED `oled096` | 128×64, one color | VCC, GND, SDA, SCL | 11.7 × 2.3 × 9.9 | Navy board, glossy black glass, brown ribbon | [SSD1306](https://cdn-shop.adafruit.com/datasheets/SSD1306.pdf) |
| 1.3" OLED `oled130` | 128×64, larger | VCC, GND, SDA, SCL | 11.7 × 2.3 × 10.8 | Same, taller |  |
| 2.4" TFT `tft24` | Color. A real one uses SPI and more pins | VCC, GND, SDA, SCL | 17.3 × 2.3 × 15.9 | Red board, glossy panel |  |
| 3.5" TFT Touch `tft35` | Color. A real one uses SPI and more pins | VCC, GND, SDA, SCL | 24.4 × 2.3 × 19.4 | Same, largest |  |
| Nokia 5110 `nokia5110` | 84×48. A real one uses SPI and more pins | VCC, GND, SDA, SCL | 12.4 × 2.3 × 11.3 | Red board, steel frame around the screen |  |
| E-Paper `epaper` | Keeps its picture. A real one uses SPI | VCC, GND, SDA, SCL | 12.4 × 2.3 × 11.7 | White matte panel, orange ribbon |  |
| Digital Voltmeter `voltmeter` | Wire it across a part | +, − | 20.3 × 17.1 × 5.6 | Black panel case, red frame, two leads |  |
| Digital Ammeter `ammeter` | Wire it in series | +, − | 20.3 × 17.1 × 5.6 | Same, blue frame |  |

### Switches and inputs

| Part | Know this | Pins | Size | How to model it |
| --- | --- | --- | --- | --- |
| Slide Switch `switch` | Click to slide | Left, Common, Right | 8.9 × 3.9 × 8.9 | Metal frame, black knob on the `slider` role |
| Toggle Switch `toggle` | One of two sides | Left, Common, Right | 6.2 × 3 × 8.2 | Blue base, threaded collar, hex nut, tilted lever |
| Rotary Switch `rotary` | 4 positions | 1, 2, COM, 3, 4 | 12.7 × 11 × 9.6 | Round body, fluted knob, numbers printed around it |
| Switch Box `dipswitch` | 4 switches | S1–S4 in front, S4–S1 behind | 9.1 × 7.8 × 6.4 | Blue box, white levers, each on its own `lever` role |
| Long Switch Box `dipswitch8` | 8 switches | S1–S8 in front, S8–S1 behind | 19.3 × 7.8 × 6.4 | Same function, red |
| Pushbutton `pushbutton` | Hold to connect. Four legs, two sides | 1A, 1B, 2A, 2B | 7.5 × 8.4 × 9.2 | Black square, metal plate, red cap on the `plunger` role |
| Limit Switch `limit` | COM joins NC, or NO when pressed | COM, NO, NC | 19.6 × 6.1 × 15.3 | Black case, long metal lever with a white roller |
| Tilt Switch `tilt` | SW-520D, closed while upright | 1, 2 | 5 × 5 × 10.2 | Small metal can that leans over |
| Reed Switch `reed` | Closes near a magnet | 1, 2 | 10.6 × 5.9 × 3.6 | Greenish glass tube, two metal strips, red and blue magnet beside it |
| Capacitive Touch `captouch` | HIGH when touched | VCC, GND, OUT | 12.2 × 10.2 × 4.9 | Red board with a printed touch pad |
| 4×4 Keypad `keypad44` | 4 rows and 4 columns | R1–R4, C1–C4 | 20.3 × 16.8 × 3 | Flat printed sheet with 16 slightly raised keys |

### Motors and outputs

| Part | Know this | Pins | Size | How to model it | Docs |
| --- | --- | --- | --- | --- | --- |
| DC Motor `motor` | 3 to 9 V, burns above 13 V | +, − | 20.2 × 15.2 × 38 | Round can with two flat sides, orange propeller on the `rotor` role |  |
| Micro Servo `servo` | 4.8 to 6 V, burns above 7.5 V | GND, VCC, SIG | 29.2 × 32.8 × 31.6 | Blue case with ears, white arm on the `horn` role |  |
| Stepper Motor `stepper` | 28BYJ-48, 4 coils | COM, A, B, C, D | 14.1 × 11.7 × 13 | Silver can, blue cap, shaft off center, five colored wires |  |
| Brushless Motor `bldc` | 3 phases, needs an ESC | A, B, C | 11.7 × 11.9 × 14.9 | Red metal bell, copper teeth showing below |  |
| Vibration Motor `vibmotor` | 3 V, burns above 6 V | +, − | 6.4 × 7.6 × 3.5 | Flat steel coin, thin wires |  |
| Solenoid `solenoid` | 5 V, pulls its plunger in | +, − | 9.1 × 12.5 × 9.3 | Open metal frame, wrapped coil, plunger with a spring |  |
| Cooling Fan `fan` | 5 V, 0.12 A, one direction | +, − | 24.9 × 27 × 6.9 | Square frame, seven tilted blades on the `rotor` role |  |
| Water Pump `pump` | 3 to 6 V, one direction | +, − | 13.4 × 12.6 × 13.7 | White cylinder with a blue band and an outlet tube |  |
| Piezo Buzzer `buzzer` | Needs a changing signal | −, + | 11.8 × 11.8 × 10.4 | Black round case with a sound hole and a + mark |  |
| Active Buzzer `abuzzer` | Beeps on steady DC | −, + | 9.8 × 9.8 × 7 | Same, smaller, with a white “remove seal” sticker |  |
| Speaker `speaker` | 8 Ω, 0.5 W | +, − | 21.1 × 23.4 × 6.9 | Metal basket, dark paper cone, shiny dome |  |
| Relay Module `relay` | Switches a separate circuit | VCC, GND, IN, COM, NO, NC | 21.8 × 15 × 10.4 | Blue relay block and screw terminals on a blue board |  |
| NeoPixel Strip `neopixel` | 8 RGB LEDs from one data pin | VCC, GND, DIN | 26.9 × 1.6 × 9.7 | Thin black strip, white square LEDs with round lenses | [Adafruit](https://learn.adafruit.com/adafruit-neopixel-uberguide) |
| L298N Motor Driver `l298n` | Two H-bridges | VCC, GND, ENA, IN1, IN2, ENB, IN3, IN4, OUT1–OUT4 | 30.7 × 16.8 × 10.8 | Red board, large finned black heatsink, screw terminals | [ST](https://www.st.com/resource/en/datasheet/l298.pdf) |

### Power

The Breadboard Power Supply is listed here too; it is described under Breadboards and wires.

| Part | Know this | Pins | Size | How to model it | Docs |
| --- | --- | --- | --- | --- | --- |
| 9V Battery `battery` | 9 V | +, − | 56.6 × 40.6 × 21.2 | Black and copper block on its side, snap cap with a visible gap, two curved wires |  |
| AA Battery Holder `aabattery` | 2 cells, 3 V | −, + | 31.8 × 12.7 × 7.8 | Open black tray, two printed cells, springs |  |
| 4×AA Battery Pack `aa4` | 4 cells, 6 V | −, + | 31.8 × 25.5 × 6.3 | Same, four cells in alternating directions |  |
| Coin Cell `coincell` | CR2032, 3 V, little current | −, + | 23 × 23 × 5.4 | Round black holder, shiny cell, metal clip |  |
| 18650 Cell `lipo` | 3.7 V, never short a real one | −, + | 41.7 × 11.8 × 8.1 | Blue-wrapped cell in a black tray |  |
| Solar Panel `solar` | 5.5 V mini panel, light slider | −, + | 26.0 × 13.2 × 26.1 | Blue-black cells on a black frame, tilted up, two leads |  |
| USB Power Supply `usbpower` | 5 V | −, + | 10.9 × 9.5 × 11.9 | White rounded wall plug with a USB socket |  |
| Power Supply `supply` | Adjustable | +, − | 38.1 × 28.1 × 20.9 | Gray bench box, screen, round knob, red and black posts |  |
| Current Source `isource` | Pushes a set current | +, − | 38.1 × 28.1 × 20.9 | Same function, tan case, printed AMPS |  |
| DC Barrel Jack `barreljack` | 5.5 × 2.1 mm, center + | Sleeve, Centre | 9.1 × 9.1 × 8.3 | Black block, round opening, metal pin inside |  |
| 7805 Regulator `regulator` | Holds 5 V, needs 2 V more at the input | IN, GND, OUT | 7.1 × 2.3 × 13.3 | TO-220, printed L7805CV | [ST](https://www.st.com/resource/en/datasheet/l78.pdf) |
| LM317 Regulator `lm317` | Adjustable voltage | ADJ, OUT, IN | 7.1 × 2.3 × 13.3 | TO-220, printed LM317T | [TI](https://www.ti.com/lit/ds/symlink/lm317.pdf) |
| Buck Converter `buck` | LM2596, steps a voltage down | IN+, IN−, OUT−, OUT+ | 25.4 × 13.7 × 8.5 | Blue board, copper ring coil, two capacitors, brass screw that turns | [TI](https://www.ti.com/lit/ds/symlink/lm2596.pdf) |
| Boost Converter `boost` | MT3608, steps 2–24 V up to 28 V | IN+, IN−, OUT−, OUT+ | 25.9 × 13.2 × 7.6 | Blue board, 4R7 inductor, SS34 diode, chip and brass screw that turns | [MT3608](https://components101.com/modules/mt3608-2a-dc-dc-step-up-power-module) |

### Communication and storage

All four are modules: start with `module(key)`.

| Part | Know this | Pins | Size | How to model it | Docs |
| --- | --- | --- | --- | --- | --- |
| HC-05 Bluetooth `hc05` | Serial | VCC, GND, TXD, RXD, STATE, EN | 16 × 9.7 × 5.1 | Blue board carrying a smaller board with half-round edge pads |  |
| NRF24L01 Radio `nrf24` | 2.4 GHz, SPI, 3.3 V. A real one has two rows of four pins | GND, VCC, CE, CSN, SCK, MOSI, MISO, IRQ | 20.3 × 10.2 × 5.2 | Black board, square chip, zigzag antenna print | [Datasheet](https://cdn.sparkfun.com/assets/3/d/8/5/1/nRF24L01P_Product_Specification_1_0.pdf) |
| DS3231 Clock `ds3231` | Keeps time, I²C | 32K, SQW, SCL, SDA, VCC, GND | 15.2 × 11.4 × 5.5 | Navy board, coin cell in a holder | [Adafruit](https://learn.adafruit.com/adafruit-ds3231-precision-rtc-breakout) |
| MicroSD Card `microsd` | SPI | VCC, GND, CS, MOSI, CLK, MISO | 15.2 × 10.6 × 5.2 | Blue board, steel card slot, card sticking out |  |

## Checklist before a part is done

Copy this list for each new part.

- [ ] The pin order matches the datasheet for this exact package
- [ ] `check_pinouts.mjs` ends with “All good”
- [ ] The catalog picture looks like the photo of the real part
- [ ] Every leg goes into a hole, with no gap and no overlap
- [ ] Text reads the right way round and does not flicker when you zoom out
- [ ] Moving pieces turn or slide around the right point
- [ ] It works in a simple circuit, with the voltage and current you expect
- [ ] It behaves sensibly unpowered, backwards and overloaded
- [ ] The 2D board and the schematic both show it correctly
- [ ] It is in the right group in the parts list, and its Parts page entry is complete
- [ ] An older saved circuit still opens
