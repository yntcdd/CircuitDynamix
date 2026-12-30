// Where every pin and breadboard hole is, measured from the 3D models.
// The schematic needs this to know which legs are plugged into which strip.

import { PINS, HOLES } from './geom-data.js';

// the editor measures its own models; every other page uses the same numbers from geom-data.js
let GEOM = {
  pins: Object.fromEntries(Object.entries(PINS).map(([t, ps]) => [t, Object.fromEntries(Object.entries(ps).map(([n, [x, z]]) => [n, { x, z }]))])),
  boxes: {}, holes: new Map(HOLES.map(([key, x, z, group]) => [key, { x, z, group }])),
};

/** a half or a mini breadboard is the middle piece of the full one */
export const isBreadboard = type => type === 'breadboard' || type === 'halfboard' || type === 'miniboard';
const onBoard = (type, h) => (type === 'miniboard' ? Math.abs(h.x) <= 8.5 + 1e-6 && Math.abs(h.z) < 6 : type === 'halfboard' ? Math.abs(h.x) <= 14.5 + 1e-6 : true);

/** pins: { type: { pin: {x, z} } }, boxes: { type: {minX, maxX, minZ, maxZ} }, holes: Map(key -> {x, z, group}) */
export function initGeom(geom) { GEOM = { ...geom, measured: true }; }
export const geom = () => GEOM;

export const pinsOf = type => GEOM.pins[type] ?? {};
export const holesOf = () => GEOM.holes;
export const holeInfo = key => GEOM.holes.get(key);

/** the same turn the 3D scene applies: rot is in quarter turns about the up axis */
export function turn(p, r) {
  const a = r * Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
  return { x: p.x * c + p.z * s, y: -p.x * s + p.z * c };
}

/** These parts got the pin order of the real ones. A circuit saved before that was built around the old order, so
 *  there each pin stays where it was: on the spot that now belongs to the pin named here. New parts carry pinout: 2. */
const SWAPPED = { gnd: 'out', out: 'gnd' };
const OLD_SPOT = { lm317: { in: 'adj', adj: 'out', out: 'in' }, pir: SWAPPED, hcsr501: SWAPPED, dht11: SWAPPED, dht22: SWAPPED };
export const reordered = type => type in OLD_SPOT;
export const oldSpots = part => (reordered(part.type) && part.props && part.props.pinout !== 2 ? OLD_SPOT[part.type] : null);

export function pinPos(part, pin) {
  const o = GEOM.pins[part.type]?.[oldSpots(part)?.[pin] ?? pin];
  if (!o) return null;
  const moved = part.props?.legs?.[pin];               // the leg of an LED that was moved to another hole
  const t = turn({ x: o.x + (moved?.dx ?? 0), z: o.z + (moved?.dz ?? 0) }, part.rot ?? 0);
  return { x: part.x + t.x, y: part.z + t.y };
}

export function holePos(board, key) {
  const h = GEOM.holes.get(key);
  if (!h) return null;
  const t = turn({ x: h.x, z: h.z }, board.rot ?? 0);
  return { x: board.x + t.x, y: board.z + t.y };
}

/** the breadboard hole under a point, if there is one */
export function holeNear(board, p, tol = 0.3) {
  const local = turn({ x: p.x - board.x, z: p.y - board.z }, -(board.rot ?? 0));   // turn() answers in x/y
  let best = null, bestD = tol;
  for (const [key, h] of GEOM.holes) {
    if (!onBoard(board.type, h)) continue;
    const d = Math.hypot(local.x - h.x, local.y - h.z);
    if (d < bestD) { best = key; bestD = d; }
  }
  return best;
}
