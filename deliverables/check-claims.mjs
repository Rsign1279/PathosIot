#!/usr/bin/env node
// Backlog B03: public-copy claims contract for the Pathos IoT site. Node built-ins only.
//
// Reads deliverables/claims-contract.json, extracts every piece of public text from the
// listed HTML/SVG files (visible text, sr-only text, alt / title / aria-* / placeholder /
// data-*title|label|caption|rail attributes, meta descriptions, <title>, JSON-LD strings),
// and fails on forbidden claim patterns. Inline tags (<span>, <strong>, <a>, ...) are removed
// before matching, so a claim split across them is still one sentence; block tags separate
// units. Matching is case-insensitive and whitespace-tolerant (&nbsp;, zero-width chars,
// line breaks and full-width characters are normalised).
//
// Usage: node deliverables/check-claims.mjs [--root DIR] [--contract FILE] [--json]
// Exit:  0 = no failing claims, 1 = failing claims found, 2 = missing/invalid input or contract.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_ROOT = path.resolve(HERE, '..');
export const DEFAULT_CONTRACT = path.join(HERE, 'claims-contract.json');

export class InputError extends Error {}

const INLINE = new Set(['a', 'abbr', 'b', 'bdi', 'bdo', 'cite', 'code', 'data', 'dfn', 'em', 'font', 'i', 'kbd', 'mark', 'q', 's', 'samp', 'small', 'span', 'strong', 'sub', 'sup', 'time', 'u', 'var', 'wbr', 'br', 'tspan', 'nobr', 'label']);
const TEXT_ATTRS = /^(?:alt|title|placeholder|aria-label|aria-description|aria-roledescription|aria-valuetext|aria-placeholder|aria-braillelabel|data-[\w-]*(?:title|label|caption|rail|text|desc|description|tagline))$/i;
const SUMMARY_META = /(?:^|:)(?:description|title)$|^og:image:alt$|^twitter:image:alt$/i;
const NAMED = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", rsquo: "'", lsquo: "'", rdquo: '"', ldquo: '"', sbquo: "'", bdquo: '"', middot: '·', rarr: '→', larr: '←', darr: '↓', uarr: '↑', mdash: '—', ndash: '–', hellip: '…', bull: '•', times: '×', minus: '−', deg: '°', copy: '©', reg: '®', trade: '™', thinsp: ' ', ensp: ' ', emsp: ' ', zwj: '', zwnj: '', shy: '', le: '≤', ge: '≥', asymp: '≈', percnt: '%', period: '.', comma: ',', num: '#', sol: '/', colon: ':', excl: '!', quest: '?', lpar: '(', rpar: ')', plus: '+', equals: '=' };

export function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);?/gi, (m, e) => {
    if (e[0] === '#') {
      const cp = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      try { return String.fromCodePoint(cp); } catch { return ' '; }
    }
    const v = NAMED[e.toLowerCase()];
    return v === undefined ? m : v;
  });
}

export function normalize(s) {
  return decodeEntities(s)
    .normalize('NFKC')
    .replace(/[\u00ad\u200b-\u200d\u2060\ufeff]/g, '')
    .replace(/[\u2018\u2019\u201b\u2032]/g, "'")
    .replace(/[\u201c\u201d\u2033]/g, '"')
    .replace(/[\u2010-\u2015\u2212\ufe58\ufe63\uff0d]/g, '-')
    .replace(/[\s\u00a0\u2000-\u200a\u202f\u205f\u3000]+/g, ' ')
    .trim();
}

function parseAttrs(src) {
  const out = [];
  const re = /([^\s"'=<>\/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
  let m;
  while ((m = re.exec(src))) out.push([m[1].toLowerCase(), m[2] ?? m[3] ?? m[4] ?? '']);
  return out;
}

function lineAt(starts, offset) {
  let lo = 0, hi = starts.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (starts[mid] <= offset) lo = mid; else hi = mid - 1; }
  return lo + 1;
}

function jsonStrings(value, out) {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach(v => jsonStrings(v, out));
  else if (value && typeof value === 'object') Object.values(value).forEach(v => jsonStrings(v, out));
  return out;
}

// Split markup into text units: {text, line, kind: 'text'|'attr'|'summary', where, sections[]}.
export function extractUnits(html, file = '<input>') {
  const starts = [0];
  for (let i = 0; i < html.length; i++) if (html[i] === '\n') starts.push(i + 1);
  const units = [];
  const sections = [];
  let buf = '', bufStart = -1, inTitle = false;
  const push = (raw, offset, kind, where) => {
    const text = normalize(raw);
    if (text) units.push({ file, text, line: lineAt(starts, offset), kind, where, sections: [...sections] });
  };
  const flush = () => {
    if (buf.trim()) push(buf, bufStart, inTitle ? 'summary' : 'text', inTitle ? '<title>' : 'text');
    buf = ''; bufStart = -1;
  };
  const addText = (t, offset) => {
    if (bufStart < 0) { const lead = t.search(/\S/); if (lead < 0) { buf += t; return; } bufStart = offset + lead; }
    buf += t;
  };
  const re = /<!--[\s\S]*?(?:-->|$)|<!\[CDATA\[[\s\S]*?\]\]>|<!(?:doctype)?[^>]*>|<(script|style)\b((?:[^>"']|"[^"]*"|'[^']*')*)>([\s\S]*?)<\/\1\s*>|<(\/?)([a-zA-Z][\w:.-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/gi;
  let last = 0, m;
  while ((m = re.exec(html))) {
    if (m.index > last) addText(html.slice(last, m.index), last);
    last = re.lastIndex;
    const tok = m[0];
    if (tok.startsWith('<!--') || tok.startsWith('<!')) continue;
    if (m[1]) { // script / style
      flush();
      const attrs = Object.fromEntries(parseAttrs(m[2] || ''));
      if (m[1].toLowerCase() === 'script' && /ld\+json/i.test(attrs.type || '')) {
        let strings;
        try { strings = jsonStrings(JSON.parse(m[3]), []); }
        catch { strings = [m[3]]; }
        for (const s of strings) push(s, m.index, 'summary', 'JSON-LD');
      }
      continue;
    }
    const closing = m[4] === '/';
    const tag = m[5].toLowerCase();
    if (!closing) {
      const attrs = parseAttrs(m[6] || '');
      const amap = Object.fromEntries(attrs);
      if (tag === 'meta' && amap.content !== undefined) {
        const key = amap.name || amap.property || amap.itemprop || '';
        if (SUMMARY_META.test(key)) push(amap.content, m.index, 'summary', `meta ${key}`);
      }
      for (const [name, value] of attrs) {
        if (TEXT_ATTRS.test(name)) push(value, m.index, 'attr', `${tag}[${name}]`);
        else if (name === 'value' && tag === 'input' && /^(?:submit|button|reset)$/i.test(amap.type || '')) push(value, m.index, 'attr', 'input[value]');
      }
    }
    if (tag === 'br') { addText(' ', m.index); continue; }
    if (INLINE.has(tag)) continue;
    flush();
    if (tag === 'title') inTitle = !closing;
    if (tag === 'section') {
      if (closing) sections.pop();
      else if (!/\/\s*$/.test(m[6] || '')) sections.push(Object.fromEntries(parseAttrs(m[6] || '')).id || '');
    }
  }
  if (last < html.length) addText(html.slice(last), last);
  flush();
  return units;
}

function compile(src, where) {
  try { return new RegExp(src, 'gi'); }
  catch (e) { throw new InputError(`claims contract: invalid regular expression in ${where}: ${e.message}`); }
}

export function loadContract(contractPath) {
  if (!fs.existsSync(contractPath)) throw new InputError(`claims contract not found: ${contractPath}`);
  let c;
  try { c = JSON.parse(fs.readFileSync(contractPath, 'utf8')); }
  catch (e) { throw new InputError(`claims contract is not valid JSON (${contractPath}): ${e.message}`); }
  const need = ['scan', 'rules', 'allowedStatements', 'futureQualifiers', 'mvp2Sensors', 'sensingVerbs', 'metrics'];
  for (const k of need) if (c[k] === undefined) throw new InputError(`claims contract is missing "${k}" (${contractPath})`);
  if (!Array.isArray(c.scan.htmlFiles) || !c.scan.htmlFiles.length) throw new InputError('claims contract: scan.htmlFiles must be a non-empty list');
  if (!Array.isArray(c.rules) || !c.rules.length) throw new InputError('claims contract: rules must be a non-empty list');
  if (!Array.isArray(c.metrics.files)) throw new InputError('claims contract: metrics.files must be a list');
  c._future = compile(c.futureQualifiers, 'futureQualifiers');
  c._sensors = compile(c.mvp2Sensors, 'mvp2Sensors');
  c._verbs = compile(c.sensingVerbs, 'sensingVerbs');
  c._futureSections = new Set(c.futureScopedSections || []);
  for (const r of c.rules) {
    if (!r.id || !['fail', 'warn'].includes(r.severity) || !['all', 'current'].includes(r.scope)) throw new InputError(`claims contract: bad rule ${JSON.stringify(r.id ?? r)}`);
    if (!r.builtin && !(Array.isArray(r.patterns) && r.patterns.length)) throw new InputError(`claims contract: rule ${r.id} has no patterns`);
    r._patterns = (r.patterns || []).map((p, i) => compile(p, `${r.id}.patterns[${i}]`));
  }
  return c;
}

const has = (re, s) => { re.lastIndex = 0; return re.test(s); };
const allMatches = (re, s) => { re.lastIndex = 0; return [...s.matchAll(re)].map(x => x[0]); };

function mvp2Hits(c, unit) {
  const t = unit.text;
  if (has(c._future, t)) return [];
  if (unit.kind === 'summary') return allMatches(c._sensors, t);
  const hits = [];
  c._verbs.lastIndex = 0;
  for (const v of t.matchAll(c._verbs)) {
    const after = t.slice(v.index + v[0].length).split(/[.!?;](?:\s|$)/)[0].slice(0, 140);
    const s = allMatches(c._sensors, after);
    if (s.length) hits.push(`${v[0]} … ${s.join(', ')}`);
  }
  const passive = new RegExp(`(?:${c.mvp2Sensors})[^.!?;]{0,60}?\\b(?:is|are|gets?|being)\\s*(?:read|measured|sensed|tracked|monitored|recorded|captured|logged|streamed|detected)\\b`, 'gi');
  hits.push(...allMatches(passive, t));
  return hits;
}

function accuracyBacked(c, match, metricsText) {
  const nums = match.match(/\d+(?:\s*[.,]\s*\d+)?/g) || [];
  if (!metricsText.length || !nums.length) return false;
  return nums.every(n => { const k = n.replace(/\s+/g, ''); return metricsText.some(t => t.includes(k) || t.includes(k.replace(',', '.'))); });
}

// Check units against the contract. Returns findings [{rule, severity, file, line, where, text, hits}].
export function checkUnits(c, units, metricsText = []) {
  const findings = [];
  for (const unit of units) {
    const future = unit.sections.some(id => c._futureSections.has(id));
    for (const r of c.rules) {
      if (r.scope === 'current' && future) continue;
      let hits;
      if (r.builtin === 'mvp2') hits = mvp2Hits(c, unit);
      else {
        hits = r._patterns.flatMap(re => allMatches(re, unit.text));
        if (r.builtin === 'accuracy') hits = hits.filter(h => !accuracyBacked(c, h, metricsText));
      }
      if (hits.length) findings.push({ rule: r.id, severity: r.severity, file: unit.file, line: unit.line, where: unit.where, text: unit.text, hits: [...new Set(hits)] });
    }
  }
  return findings;
}

export function checkText(c, text, opts = {}) {
  return checkUnits(c, [{ file: opts.file || '<text>', text: normalize(text), line: 1, kind: opts.kind || 'text', where: opts.kind || 'text', sections: opts.sections || [] }], opts.metricsText || []);
}

function readInput(root, rel, what) {
  const p = path.resolve(root, rel);
  if (!fs.existsSync(p)) throw new InputError(`${what} listed in the claims contract is missing: ${rel} (looked in ${p})`);
  return fs.readFileSync(p, 'utf8');
}

export function run({ root = DEFAULT_ROOT, contract = DEFAULT_CONTRACT } = {}) {
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) throw new InputError(`site root not found: ${root}`);
  const c = loadContract(contract);
  // The contract must not forbid its own allowed wording.
  for (const s of c.allowedStatements) {
    const bad = checkText(c, s).filter(f => f.severity === 'fail');
    if (bad.length) throw new InputError(`claims contract is inconsistent: allowed statement trips ${bad.map(b => b.rule).join(', ')}: ${JSON.stringify(s)}`);
  }
  const metricsText = c.metrics.files.map(f => readInput(root, f, 'metrics file'));
  const files = [...c.scan.htmlFiles, ...(c.scan.svgFiles || [])];
  const units = files.flatMap(f => extractUnits(readInput(root, f, 'public source file'), f));
  const findings = checkUnits(c, units, metricsText);
  for (const req of c.requiredPhrases || []) {
    const text = extractUnits(readInput(root, req.file, 'required-phrase file'), req.file).map(u => u.text).join(' \n ');
    if (!has(compile(req.pattern, `requiredPhrases ${req.file}`), text)) findings.push({ rule: 'REQUIRED-PHRASE', severity: 'fail', file: req.file, line: 0, where: 'file', text: `missing required phrase /${req.pattern}/ (${req.why || ''})`, hits: [] });
  }
  return { files, units: units.length, findings };
}

function main(argv) {
  const args = { json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--json') args.json = true;
    else if (a === '--root' || a === '--contract') { if (!argv[i + 1]) { console.error(`check-claims: ${a} needs a value`); return 2; } args[a.slice(2)] = path.resolve(argv[++i]); }
    else if (a === '-h' || a === '--help') { console.log('Usage: node deliverables/check-claims.mjs [--root DIR] [--contract FILE] [--json]'); return 0; }
    else { console.error(`check-claims: unknown argument ${a}`); return 2; }
  }
  let result;
  try { result = run({ root: args.root, contract: args.contract }); }
  catch (e) {
    if (e instanceof InputError) { console.error(`CLAIMS CHECK ERROR: ${e.message}`); return 2; }
    throw e;
  }
  const fails = result.findings.filter(f => f.severity === 'fail');
  const warns = result.findings.filter(f => f.severity === 'warn');
  if (args.json) console.log(JSON.stringify({ ...result, failing: fails.length, warnings: warns.length }, null, 2));
  else {
    const show = f => `  ${f.file}:${f.line} [${f.rule}] (${f.where}) ${JSON.stringify(f.hits)}\n      "${f.text.length > 220 ? f.text.slice(0, 217) + '...' : f.text}"`;
    if (warns.length) console.log(`Advisories (${warns.length}, do not fail):\n${warns.map(show).join('\n')}`);
    if (fails.length) console.error(`FAIL: ${fails.length} public claim(s) break the claims contract (deliverables/claims-contract.json):\n${fails.map(show).join('\n')}\nSee deliverables/REWRITE.md for corrected wording.`);
    else console.log(`PASS: ${result.units} text units in ${result.files.length} public files obey the claims contract.`);
  }
  return fails.length ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));
