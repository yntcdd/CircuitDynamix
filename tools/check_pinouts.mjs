// Compares the texts of web/js/pinouts.js with the pins of the 3D models. Run: node tools/check_pinouts.mjs
import { PINOUT, PIN_NOTE } from '../web/js/pinouts.js';
import { PINS } from '../web/js/schematic/geom-data.js';
import { PART_GROUPS } from '../web/js/parts-catalog.js';

const BOARDS = new Set(['arduino', 'm2560', 'nano', 'leonardo', 'esp32', 'esp8266', 'pico']);
let bad = 0, pins = 0;
const say = s => { bad++; console.log(s); };
for (const type of new Set(PART_GROUPS.flatMap(g => g[1]))) {
  const list = PINOUT[type], real = PINS[type];
  if (!list) { if (real || !PIN_NOTE[type]) say(`${type}: nothing written`); continue; }
  pins += list.length;
  if (list.some(p => p.length !== 3 || p.some(s => !s))) say(`${type}: an empty text`);
  if (!real) continue;
  const ids = list.map(p => p[0]);
  for (const id of Object.keys(real)) if (!ids.includes(id)) say(`${type}: pin ${id} is missing`);
  for (const id of ids) if (!real[id]) say(`${type}: there is no pin ${id}`);
  if (new Set(ids).size !== ids.length) say(`${type}: a pin is listed twice`);
  // parts with one row of legs are described from left to right
  const row = new Set(Object.values(real).map(p => p[1])).size === 1;
  if (row && !BOARDS.has(type) && ids.some((id, i) => i && real[id][0] < real[ids[i - 1]][0])) say(`${type}: not left to right`);
}
console.log(bad ? `${bad} problems` : `All good: ${pins} pins and holes described.`);
process.exitCode = bad ? 1 : 0;
