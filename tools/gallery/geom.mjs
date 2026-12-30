// Writes web/js/schematic/geom-data.js: where the pins of every part and the holes of the breadboard are, so pages
// without the 3D editor (the gallery) draw the same circuit diagrams as the editor. Run it again after a model changes.
//   node tools/gallery/geom.mjs        (the app must be running on http://localhost:8000)
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const BASE = process.env.APP ?? 'http://localhost:8000', PORT = 9364;
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const wait = ms => new Promise(r => setTimeout(r, ms));
const dir = mkdtempSync(join(tmpdir(), 'cf-geom-'));
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
let ok = false;
try {
  let t;
  for (let i = 0; i < 50 && !t; i++) { await wait(250); try { t = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json(); } catch { /* not up yet */ } }
  const ws = new WebSocket(t.webSocketDebuggerUrl), waiting = new Map(); let n = 0;
  await new Promise(r => { ws.onopen = r; });
  ws.onmessage = e => { const m = JSON.parse(e.data); waiting.get(m.id)?.(m.result); };
  const send = (method, params) => new Promise(r => { waiting.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
  await send('Page.navigate', { url: `${BASE}/app.html?new=1` });
  let geom;
  for (let i = 0; i < 160 && !geom; i++) {
    await wait(250);
    const r = await send('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: `import('/js/schematic/geom.js').then(m => {
      const g = m.geom(); if (!g.measured) return null;
      const r = v => +v.toFixed(2);
      return { pins: Object.fromEntries(Object.entries(g.pins).map(([t, ps]) => [t, Object.fromEntries(Object.entries(ps).map(([n, p]) => [n, [r(p.x), r(p.z)]]))])), holes: [...g.holes].map(([k, h]) => [k, h.x, h.z, h.group]) };
    })` });
    geom = r?.result?.value;
  }
  if (!geom) throw new Error('the editor did not load');
  const pins = Object.entries(geom.pins).filter(([, p]) => Object.keys(p).length).map(([t, p]) => `  ${t}: ${JSON.stringify(p)},`).join('\n');
  writeFileSync(join(ROOT, 'web/js/schematic/geom-data.js'), `// Written by tools/gallery/geom.mjs. Do not edit.\n/** part type -> pin -> [x, z] */\nexport const PINS = {\n${pins}\n};\n/** [key, x, z, strip] */\nexport const HOLES = ${JSON.stringify(geom.holes)};\n`);
  console.log(Object.keys(geom.pins).length, 'parts,', geom.holes.length, 'holes');
  ws.close(); ok = true;
} catch (e) { console.error(e); }
chrome.kill();
setTimeout(() => { try { rmSync(dir, { recursive: true, force: true }); } catch { /* Chrome is still letting go of it */ } process.exit(ok ? 0 : 1); }, 700);
