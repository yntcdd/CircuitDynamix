// Lists the English texts that a language pack does not translate yet.
// Run: node tools/i18n_missing.mjs fr        (add --all to see doubtful strings from the code as well)
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const web = join(dirname(fileURLToPath(import.meta.url)), '..', 'web');
const code = process.argv[2] ?? 'fr', all = process.argv.includes('--all');
const dict = (await import(pathToFileURL(join(web, 'js/i18n', `${code}.js`)))).default;
const load = f => import(pathToFileURL(join(web, 'js', f)));
const tidy = s => s.replace(/\s+/g, ' ').trim();
const res = Object.keys(dict).filter(k => /\{\d+\}/.test(k)).map(k => ({ re: new RegExp('^' + k.split(/\{\d+\}/).map(p => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.*?)') + '$'), weight: k.replace(/\{\d+\}/g, '').length, colon: k.includes(': ') }));
// the same limit as in i18n.js: "{0} of {1}" is for a label, not for a word inside a sentence
// a loose pattern that leaves English words behind ("{0} parts" on "Placing and changing parts") does not count
const known = v => !/[a-z]{3}/.test(v) || /^(https?:|[\w.-]+$)/.test(v) && !/^[a-z]+$/.test(v) || /\{\d+\}/.test(v) || Object.hasOwn(dict, v) || Object.hasOwn(dict, v[0].toLowerCase() + v.slice(1)) || Object.hasOwn(dict, v[0].toUpperCase() + v.slice(1));
const has = s => Object.hasOwn(dict, s) || res.some(r => (r.weight >= 12 || s.length <= 60 || r.colon) && r.re.test(s) && r.re.exec(s).slice(1).every(v => !v || known(v.trim() || ' ')));
const out = new Map();
const add = (where, s) => { s = tidy(s); if (/[a-z]{2}/i.test(s) && !has(s)) { if (!out.has(s)) out.set(s, where); } };

// ---- texts that are data
const { PINOUT, PIN_NOTE } = await load('pinouts.js');
for (const list of Object.values(PINOUT)) for (const [, name, text] of list) { if (/^[A-Z][a-z]{2}/.test(name)) add('pinouts', name); add('pinouts', text); }
for (const s of Object.values(PIN_NOTE)) add('pinouts', s);
const { INFO, PART_GROUPS } = await load('parts-catalog.js'); for (const i of Object.values(INFO)) { add('catalog', i.name); add('catalog', i.spec); } for (const [g] of PART_GROUPS) add('catalog', g);
const G = await load('parts-guide.js'); for (const o of [G.PART_ABOUT, G.PART_USE]) for (const s of Object.values(o)) add('parts-guide', s);

// ---- the pages
const decode = s => s.replace(/&(amp|lt|gt|quot|nbsp|middot|times|minus|rarr|larr|hellip|rsquo|ldquo|rdquo|mdash|ndash|#39);/g, (_, n) => ({ amp: '&', lt: '<', gt: '>', quot: '"', nbsp: '\u00a0', middot: '·', times: '×', minus: '−', rarr: '→', larr: '←', hellip: '…', rsquo: '’', ldquo: '“', rdquo: '”', mdash: '—', ndash: '–', '#39': "'" }[n]));
const INLINE = '(?:b|i|em|strong|span|small|kbd|code|a|br|sub|sup|u|mark|s)';
for (const f of readdirSync(web).filter(f => f.endsWith('.html'))) {
  let h = readFileSync(join(web, f), 'utf8').replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|svg|textarea|pre)\b[\s\S]*?<\/\1>/g, '').replace(/<(\w+)[^>]*class="[^"]*notranslate[^"]*"[^>]*>[^<]*<\/\1>/g, '');
  for (const m of h.matchAll(/\s(?:title|aria-label|placeholder|alt)="([^"]+)"/g)) add(f, decode(m[1]));
  h = h.replace(/<head[\s\S]*?<\/head>/, '');
  // a sentence with inline marks counts when the whole of it, or each piece, is translated
  for (const block of h.split(new RegExp(`<(?!/?${INLINE}\\b)[^>]*>`, 'i'))) {
    if (!/[a-z]{2}/i.test(block.replace(/<[^>]*>/g, ''))) continue;
    const key = tidy(decode(block.trim().replace(new RegExp(`^<(${INLINE})\\b[^>]*>([^<]*)</\\1>$`, 'i'), '$2').replace(new RegExp(`<(${INLINE})\\b[^>]*>[^<]*</\\1>|<[^>]*>`, 'gi'), '[#]')));
    if (has(key)) { for (const m of block.matchAll(/<(?!code|kbd)(\w+)[^>]*>([^<]+)</g)) add(f, decode(m[2])); continue; }
    for (const piece of block.replace(/<(code|kbd)\b[^>]*>[^<]*<\/\1>/g, '<>').split(/<[^>]*>/)) add(`${f} (${key.length > 70 ? key.slice(0, 70) + '…' : key})`, decode(piece));
  }
}

// ---- words in the code: every quoted text that reads like a sentence or a label
const files = [];
(function walk(d) { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) { if (!/i18n|vendor|lib|three/.test(n)) walk(p); } else if (/\.js$/.test(n) && !/min\.js|^(i18n|pinouts|pinout-draw|parts-guide|parts-catalog|sketch|firebase|config|names|pictures|geom-data|symbols|diagram|landing-demo|saved_circuits|walker|loose-wires)\.js/.test(n)) files.push(p); } })(join(web, 'js'));
(function walk(d) { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) { if (!/vendor|lib/.test(n)) walk(p); } else if (/\.js$/.test(n) && !/min\.js/.test(n)) files.push(p); } })(join(web, 'landing'));
for (const f of files) {
  const src = readFileSync(f, 'utf8').replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  const name = f.slice(web.length + 1).replace(/\\/g, '/');
  for (const m of src.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g)) {
    let s = (m[1] ?? m[2] ?? m[3]).replace(/\\n/g, '\n').replace(/\\(['"`])/g, '$1').replace(/\\u([0-9a-f]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
    if (/void setup|void loop|#include/.test(s)) continue;
    let i = 0; if (m[3] !== undefined) s = s.replace(/\$\{(?:[^{}]|\{[^{}]*\})*\}/g, () => `{${i++}}`);
    // a sentence with bold words is one key, with [#] where each of them sits
    if (/<(b|i|kbd|em|strong)\b/.test(s)) s = s.split(new RegExp(`(<(?!/?${INLINE}\\b)[^>]*>)`, 'i')).filter(part => { const k = tidy(decode(part.replace(new RegExp(`<(${INLINE})\\b[^>]*>[^<]*</\\1>`, 'gi'), '[#]'))); return !has(k) && !has(k.replace(/\{\d+\}/g, 'x')); }).join('<p>');
    for (const t of s.split(/<(?:[^<>]*)>/)) {
      const u = tidy(decode(t));
      if (!/[A-Za-z]{2}/.test(u.replace(/\{\d+\}/g, '')) || /[;=]|^\W*[a-z-]+:|^[.#\[/]|^[a-z0-9_./:%-]+$|^M[\d. -]|^[a-z]+[A-Z]\w*$|https?:|^[A-Z][a-z]{0,2}\d+$|sans-serif|monospace|^(Key|Arrow)[A-Z]/.test(u)) continue;
      if (!all && !/^[A-Z“"{+−(]/.test(u) && !/ .* /.test(u)) continue;
      add(name, u);
    }
  }
}
const by = {}; for (const [s, w] of out) (by[w.split(' (')[0]] ??= []).push(s);
for (const w in by) { console.log(`\n== ${w} (${by[w].length})`); for (const s of by[w]) console.log(JSON.stringify(s)); }
console.log(`\n${out.size} texts missing in ${code}`);
