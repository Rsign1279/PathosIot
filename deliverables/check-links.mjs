#!/usr/bin/env node
// External link checker for the Pathos IoT site (backlog item B01).
// Zero dependencies: Node 18+ built-ins only (global fetch, node:fs, node:path).
//
//   node deliverables/check-links.mjs            # check the repo this file lives in
//   node deliverables/check-links.mjs --json     # machine-readable report
//   node deliverables/check-links.mjs --list     # only list extracted links, no network
//
// Scans index.html, privacy.html, hardware.html and every README*.md, requests each
// unique external URL (HEAD first, GET fallback), follows redirects by hand and fails
// (exit 1) on 4xx/5xx, network errors after bounded retries, redirect loops, too many
// hops, or a final host that is not on the allow-list (deliverables/link-allowlist.json).
// mailto:, tel:, javascript:, data:, relative paths and loopback hosts are skipped;
// #fragments are checked against ids in the same file; //host URLs become https://host.
// Form endpoints (action=, data-ajax-action=) are listed but never requested, so the
// checker cannot submit anything.

import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const USER_AGENT =
  'PathosIot-link-check/1.0 (+https://github.com/Rsign1279/PathosIot; zero-dep link checker)';

export const DEFAULTS = Object.freeze({
  timeoutMs: 15000, // per request
  urlDeadlineMs: 60000, // whole redirect chain + retries for one URL
  retries: 2, // extra attempts per hop on network error / 429 / 5xx
  backoffMs: 750, // base for exponential backoff
  maxRetryAfterMs: 10000, // honour Retry-After up to this, otherwise give up (no flaky waits)
  maxRedirects: 10,
  concurrency: 4, // hosts checked in parallel; requests to one host are sequential
  jitter: true,
  allowLoopback: false,
});

const HTML_FILES = ['index.html', 'privacy.html', 'hardware.html'];
const SKIP_SCHEMES = new Set(['mailto:', 'tel:', 'javascript:', 'data:', 'blob:', 'sms:', 'about:']);
const RETRY_STATUS = new Set([429, 500, 502, 503, 504]);
const URL_ATTRS = new Set(['href', 'src', 'srcset', 'poster', 'content', 'action', 'data-ajax-action']);
const FORM_ATTRS = new Set(['action', 'data-ajax-action']);

// ---------------------------------------------------------------- extraction

function lineAt(text, index) {
  let line = 1;
  for (let i = 0; i < index && i < text.length; i++) if (text.charCodeAt(i) === 10) line++;
  return line;
}

function decodeEntities(s) {
  return s
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
}

// Blank out comments and <script>/<style> bodies, keeping offsets (and so line numbers) intact.
function maskNonMarkup(html) {
  const blank = (m) => m.replace(/[^\n]/g, ' ');
  return html
    .replace(/<!--[\s\S]*?-->/g, blank)
    .replace(/(<script\b[^>]*>)([\s\S]*?)(<\/script\s*>)/gi, (_, a, b, c) => a + blank(b) + c)
    .replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style\s*>)/gi, (_, a, b, c) => a + blank(b) + c);
}

export function extractFromHtml(html, file = 'inline.html') {
  const out = [];
  const masked = maskNonMarkup(html);
  const tagRe = /<([a-zA-Z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
  const attrRe = /([^\s"'=<>\/]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
  let t;
  while ((t = tagRe.exec(masked))) {
    const tag = t[1].toLowerCase();
    const attrs = t[2];
    let a;
    attrRe.lastIndex = 0;
    while ((a = attrRe.exec(attrs))) {
      const name = a[1].toLowerCase();
      if (!URL_ATTRS.has(name)) continue;
      let value = decodeEntities((a[2] ?? a[3] ?? a[4] ?? '').trim());
      if (!value) continue;
      if (name === 'content' && !/^(https?:)?\/\//i.test(value)) continue; // only URL-valued <meta content>
      const line = lineAt(html, t.index);
      const values = name === 'srcset' ? value.split(',').map((p) => p.trim().split(/\s+/)[0]).filter(Boolean) : [value];
      for (const v of values) out.push({ raw: v, file, line, tag, attr: name, form: FORM_ATTRS.has(name) });
    }
  }
  return out;
}

export function extractFromMarkdown(md, file = 'README.md') {
  const out = [];
  const seen = new Set();
  const push = (raw, index) => {
    raw = raw.replace(/[.,;:!?'"*_]+$/, '');
    const key = index + '|' + raw;
    if (!raw || seen.has(key)) return;
    seen.add(key);
    out.push({ raw, file, line: lineAt(md, index), tag: 'md', attr: 'link', form: false });
  };
  const taken = []; // [start, end) ranges already claimed by link syntax
  let m;
  const linkRe = /\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g; // [text](url "title")
  while ((m = linkRe.exec(md))) { push(m[1], m.index); taken.push([m.index, m.index + m[0].length]); }
  const refRe = /^\s*\[[^\]]+\]:\s*<?(\S+?)>?(?:\s|$)/gm; // [ref]: url
  while ((m = refRe.exec(md))) { push(m[1], m.index); taken.push([m.index, m.index + m[0].length]); }
  const autoRe = /<((?:https?:)?\/\/[^>\s]+)>/g; // <https://...>
  while ((m = autoRe.exec(md))) { push(m[1], m.index); taken.push([m.index, m.index + m[0].length]); }
  const bareRe = /https?:\/\/[^\s<>()"'`\[\]]+/g; // bare URLs, including inside code blocks
  while ((m = bareRe.exec(md))) {
    if (taken.some(([s, e]) => m.index >= s && m.index < e)) continue;
    push(m[0], m.index);
  }
  return out;
}

export function isLoopbackHost(host) {
  const h = host.toLowerCase().replace(/^\[|\]$/g, '');
  return (
    h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h === '::1' || h === '0.0.0.0' ||
    /^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h)
  );
}

// Decide what to do with one raw link. Returns { kind, url?, reason? }.
// kind: external | anchor | skip
export function classify(raw, { allowLoopback = false } = {}) {
  const value = raw.trim();
  if (!value) return { kind: 'skip', reason: 'empty' };
  if (value.startsWith('#')) return value === '#' ? { kind: 'skip', reason: 'bare #' } : { kind: 'anchor', id: decodeURIComponent(value.slice(1)) };
  const scheme = /^([a-zA-Z][a-zA-Z0-9+.-]*:)/.exec(value)?.[1]?.toLowerCase();
  if (scheme && SKIP_SCHEMES.has(scheme)) return { kind: 'skip', reason: scheme.slice(0, -1) };
  let candidate = value;
  if (value.startsWith('//')) candidate = 'https:' + value; // protocol-relative -> https
  else if (!scheme) return { kind: 'skip', reason: 'relative (local file; covered by verify-integrated.cjs)' };
  else if (scheme !== 'http:' && scheme !== 'https:') return { kind: 'skip', reason: `unsupported scheme ${scheme}` };
  let u;
  try { u = new URL(candidate); } catch { return { kind: 'invalid', reason: 'unparseable URL' }; }
  if (!u.hostname) return { kind: 'invalid', reason: 'no host' };
  if (!allowLoopback && isLoopbackHost(u.hostname)) return { kind: 'skip', reason: 'loopback / private host' };
  u.hash = '';
  return { kind: 'external', url: u.href };
}

export function collectIds(html) {
  const ids = new Set();
  const re = /\s(?:id|name)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi;
  let m;
  const masked = maskNonMarkup(html);
  while ((m = re.exec(masked))) ids.add(decodeEntities(m[1] ?? m[2] ?? m[3]));
  return ids;
}

export function listSourceFiles(root) {
  const files = HTML_FILES.filter((f) => existsSync(join(root, f))).map((f) => join(root, f));
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      // 'fixtures' holds test snapshots (e.g. B02's copy of the Stress-Lysis README), not site content.
      if (name === '.git' || name === 'node_modules' || name === '.vercel' || name === 'fixtures') continue;
      const p = join(dir, name);
      const st = statSync(p);
      if (st.isDirectory()) walk(p);
      else if (/^README.*\.md$/i.test(name)) files.push(p);
    }
  };
  walk(root);
  return files;
}

// Read every source file and group occurrences by normalized URL (dedupe).
export function gatherLinks(root, opts = {}) {
  const external = new Map(); // url -> [occurrence]
  const skipped = [];
  const forms = [];
  const anchorProblems = [];
  const invalid = [];
  let anchorsChecked = 0;
  for (const path of listSourceFiles(root)) {
    const text = readFileSync(path, 'utf8');
    const rel = relative(root, path) || path;
    const isHtml = /\.html?$/i.test(path);
    const links = isHtml ? extractFromHtml(text, rel) : extractFromMarkdown(text, rel);
    const ids = isHtml ? collectIds(text) : null;
    for (const link of links) {
      const c = classify(link.raw, opts);
      const where = `${link.file}:${link.line}`;
      if (link.form && c.kind === 'external') { forms.push({ ...link, url: c.url, where }); continue; }
      if (c.kind === 'external') {
        if (!external.has(c.url)) external.set(c.url, []);
        external.get(c.url).push({ where, raw: link.raw, attr: link.attr });
      } else if (c.kind === 'anchor') {
        if (ids) anchorsChecked++;
        if (ids && !ids.has(c.id)) anchorProblems.push({ where, raw: link.raw });
        else if (!ids) skipped.push({ where, raw: link.raw, reason: 'markdown anchor' });
      } else if (c.kind === 'invalid') invalid.push({ where, raw: link.raw, reason: c.reason });
      else skipped.push({ where, raw: link.raw, reason: c.reason });
    }
  }
  return { external, skipped, forms, anchorProblems, invalid, anchorsChecked };
}

// ---------------------------------------------------------------- allow-list

export function loadAllowlist(path) {
  const data = JSON.parse(readFileSync(path, 'utf8'));
  return { hosts: data.hosts ?? {}, urls: data.urls ?? {} };
}

function hostMatches(host, pattern) {
  host = host.toLowerCase().replace(/\.$/, '');
  pattern = pattern.toLowerCase();
  if (pattern.startsWith('*.')) return host === pattern.slice(2) || host.endsWith(pattern.slice(1));
  return host === pattern;
}

export function ruleFor(url, allowlist) {
  if (allowlist.urls[url]) return allowlist.urls[url];
  const host = new URL(url).hostname.toLowerCase();
  if (allowlist.hosts[host]) return allowlist.hosts[host];
  for (const [k, v] of Object.entries(allowlist.hosts)) if (k.startsWith('*.') && hostMatches(host, k)) return v;
  return null;
}

// ---------------------------------------------------------------- network

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function parseRetryAfter(value, now = Date.now()) {
  if (value == null || value === '') return null;
  if (/^\d+(\.\d+)?$/.test(value.trim())) return Math.round(Number(value) * 1000);
  const t = Date.parse(value);
  return Number.isNaN(t) ? null : Math.max(0, t - now);
}

async function drain(res) {
  try { await res.body?.cancel(); } catch { /* ignore */ }
}

// One request with bounded retries. Resolves { status, headers } or { error }.
async function requestWithRetry(url, method, o, deadline, log) {
  let last = null;
  for (let attempt = 0; attempt <= o.retries; attempt++) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) return { error: 'TIMEOUT', detail: `URL deadline ${o.urlDeadlineMs} ms exceeded`, attempts: attempt };
    let res;
    try {
      res = await o.fetch(url, {
        method,
        redirect: 'manual',
        signal: AbortSignal.timeout(Math.min(o.timeoutMs, remaining)),
        headers: { 'user-agent': USER_AGENT, accept: 'text/html,application/xhtml+xml,*/*;q=0.8' },
      });
    } catch (err) {
      const timedOut = err?.name === 'TimeoutError' || err?.name === 'AbortError';
      last = { error: timedOut ? 'TIMEOUT' : 'NETWORK', detail: timedOut ? `no response within ${Math.min(o.timeoutMs, remaining)} ms` : String(err?.cause?.code || err?.cause?.message || err?.message || err), attempts: attempt + 1 };
      log(`  ${method} ${url} -> ${last.error} (${last.detail}) attempt ${attempt + 1}/${o.retries + 1}`);
      if (attempt < o.retries) await sleep(backoff(attempt, o));
      continue;
    }
    const status = res.status;
    const headers = res.headers;
    await drain(res);
    if (!RETRY_STATUS.has(status) || attempt === o.retries) return { status, headers, attempts: attempt + 1 };
    let wait = backoff(attempt, o);
    if (status === 429 || status === 503) {
      const ra = parseRetryAfter(headers.get('retry-after'));
      if (ra != null) {
        if (ra > o.maxRetryAfterMs) {
          log(`  ${method} ${url} -> ${status}, Retry-After ${ra} ms exceeds cap ${o.maxRetryAfterMs} ms; not waiting`);
          return { status, headers, attempts: attempt + 1, retryAfterMs: ra };
        }
        wait = Math.max(wait, ra);
      }
    }
    if (Date.now() + wait >= deadline) return { status, headers, attempts: attempt + 1 };
    log(`  ${method} ${url} -> ${status}, retrying in ${wait} ms (attempt ${attempt + 1}/${o.retries + 1})`);
    await sleep(wait);
  }
  return last;
}

function backoff(attempt, o) {
  const base = o.backoffMs * 2 ** attempt;
  return Math.round(o.jitter ? base + Math.random() * o.backoffMs * 0.5 : base);
}

// Follow one URL to its final response. Never throws.
export async function checkUrl(url, options = {}) {
  const o = { ...DEFAULTS, fetch: globalThis.fetch, log: () => {}, ...options };
  const deadline = Date.now() + o.urlDeadlineMs;
  const chain = [];
  const seen = new Set([url]);
  let current = url;
  let method = 'HEAD';
  let usedGet = false;
  for (let hop = 0; ; hop++) {
    let r = await requestWithRetry(current, method, o, deadline, o.log);
    // Servers that reject or mishandle HEAD: confirm with GET before judging.
    if (method === 'HEAD' && (r.error === 'NETWORK' || (r.status >= 400 && r.status !== 429))) {
      o.log(`  HEAD ${current} -> ${r.error || r.status}; falling back to GET`);
      method = 'GET';
      usedGet = true;
      r = await requestWithRetry(current, method, o, deadline, o.log);
    }
    const base = { url, chain, method: usedGet ? 'GET' : 'HEAD' };
    if (r.error) return { ...base, finalUrl: current, verdict: 'FAIL', code: r.error, detail: `${r.detail} after ${r.attempts} attempt(s)` };
    chain.push({ url: current, status: r.status });
    if (r.status >= 300 && r.status < 400 && r.status !== 304) {
      const loc = r.headers.get('location');
      if (!loc) return { ...base, finalUrl: current, status: r.status, verdict: 'FAIL', code: 'BAD_REDIRECT', detail: `${r.status} without Location header` };
      let next;
      try { next = new URL(loc, current); } catch { return { ...base, finalUrl: current, status: r.status, verdict: 'FAIL', code: 'BAD_REDIRECT', detail: `unparseable Location ${loc}` }; }
      if (next.protocol !== 'http:' && next.protocol !== 'https:') return { ...base, finalUrl: next.href, status: r.status, verdict: 'FAIL', code: 'BAD_REDIRECT', detail: `redirect to ${next.protocol}` };
      next.hash = '';
      if (seen.has(next.href)) return { ...base, finalUrl: next.href, status: r.status, verdict: 'FAIL', code: 'REDIRECT_LOOP', detail: `loop back to ${next.href}` };
      if (hop + 1 > o.maxRedirects) return { ...base, finalUrl: next.href, status: r.status, verdict: 'FAIL', code: 'TOO_MANY_REDIRECTS', detail: `more than ${o.maxRedirects} redirects` };
      seen.add(next.href);
      current = next.href;
      continue;
    }
    const hops = chain.length - 1;
    if (r.status === 429) return { ...base, finalUrl: current, status: 429, hops, verdict: 'FAIL', code: 'RATE_LIMITED', detail: `429 after ${r.attempts} attempt(s)` + (r.retryAfterMs != null ? `, Retry-After ${Math.round(r.retryAfterMs / 1000)} s over cap` : '') };
    return { ...base, finalUrl: current, status: r.status, hops, verdict: 'PENDING' };
  }
}

// Apply HTTP status + allow-list rules to a raw checkUrl result.
export function judge(result, allowlist) {
  const rule = ruleFor(result.url, allowlist);
  const finalHost = new URL(result.finalUrl).hostname.toLowerCase();
  const offsite = rule && !(rule.final ?? []).some((p) => hostMatches(finalHost, p));
  if (result.verdict !== 'PENDING') {
    // A chain that already left the expected site and then broke is reported as OFFSITE.
    if (offsite && !['REDIRECT_LOOP', 'BAD_REDIRECT'].includes(result.code)) return { ...result, code: 'OFFSITE', detail: `ended on ${finalHost}, expected ${(rule.final ?? []).join(' | ')} (then ${result.code}: ${result.detail})` };
    return result;
  }
  const accepted = rule?.acceptStatus ?? [];
  if (result.status >= 400 && !accepted.includes(result.status)) {
    return { ...result, verdict: 'FAIL', code: `HTTP_${result.status}`, detail: `final status ${result.status}` };
  }
  if (!rule) return { ...result, verdict: 'FAIL', code: 'UNLISTED', detail: `host ${new URL(result.url).hostname} has no allow-list entry (add it to link-allowlist.json)` };
  const finals = rule.final ?? [];
  if (!finals.some((p) => hostMatches(finalHost, p))) {
    return { ...result, verdict: 'FAIL', code: 'OFFSITE', detail: `ended on ${finalHost}, expected ${finals.join(' | ') || '(none)'}` };
  }
  if (accepted.includes(result.status)) return { ...result, verdict: 'WARN', code: `ACCEPTED_${result.status}`, detail: rule.note || `status ${result.status} accepted by allow-list` };
  if (result.status >= 200 && result.status < 300) return { ...result, verdict: 'OK', code: `HTTP_${result.status}` };
  return { ...result, verdict: 'FAIL', code: `HTTP_${result.status}`, detail: `unexpected final status ${result.status}` };
}

// Group by host; hosts run `concurrency` at a time, URLs on one host run one after another.
export async function checkAll(urls, allowlist, options = {}) {
  const o = { ...DEFAULTS, ...options };
  const byHost = new Map();
  for (const u of urls) {
    const h = new URL(u).host;
    if (!byHost.has(h)) byHost.set(h, []);
    byHost.get(h).push(u);
  }
  const queues = [...byHost.values()];
  const results = new Map();
  let next = 0;
  const worker = async () => {
    while (next < queues.length) {
      const q = queues[next++];
      for (const u of q) results.set(u, judge(await checkUrl(u, o), allowlist));
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(o.concurrency, queues.length)) }, worker));
  return urls.map((u) => results.get(u));
}

// ---------------------------------------------------------------- CLI

export async function run({ root, allowlistPath, options = {}, list = false }) {
  const allowlist = loadAllowlist(allowlistPath);
  const g = gatherLinks(root, options);
  const urls = [...g.external.keys()].sort();
  const results = list ? [] : await checkAll(urls, allowlist, options);
  for (const r of results) r.occurrences = g.external.get(r.url);
  const failures = results.filter((r) => r.verdict === 'FAIL');
  const ok = failures.length === 0 && g.anchorProblems.length === 0 && g.invalid.length === 0;
  return { root, urls, results, failures, ...g, ok };
}

function formatReport(rep) {
  const lines = [];
  lines.push(`Pathos IoT external link check — ${rep.urls.length} unique external URL(s)`);
  for (const r of rep.results) {
    const tail = r.finalUrl && r.finalUrl !== r.url ? ` -> ${r.finalUrl}` : '';
    lines.push(`${r.verdict.padEnd(4)} ${String(r.status ?? '---').padEnd(3)} ${r.url}${tail}  [${r.code}${r.detail ? ': ' + r.detail : ''}; ${r.method}${r.hops ? `, ${r.hops} redirect(s)` : ''}]`);
    lines.push(`          used at ${r.occurrences.map((x) => x.where).join(', ')}`);
  }
  if (rep.forms.length) lines.push(`Not requested (form endpoints): ${rep.forms.map((f) => `${f.url} @ ${f.where}`).join('; ')}`);
  const reasons = {};
  for (const s of rep.skipped) reasons[s.reason] = (reasons[s.reason] || 0) + 1;
  lines.push(`Skipped: ${Object.entries(reasons).map(([k, v]) => `${v} ${k}`).join(', ') || 'none'}`);
  lines.push(`Local #anchors checked: ${rep.anchorsChecked} (${rep.anchorProblems.length} missing)`);
  for (const a of rep.anchorProblems) lines.push(`FAIL missing anchor ${a.raw} at ${a.where}`);
  for (const i of rep.invalid) lines.push(`FAIL invalid link ${i.raw} at ${i.where} (${i.reason})`);
  const warn = rep.results.filter((r) => r.verdict === 'WARN').length;
  lines.push(rep.ok
    ? `PASS: ${rep.results.length - warn} OK, ${warn} warning(s), 0 failures.`
    : `FAIL: ${rep.failures.length} broken external link(s), ${rep.anchorProblems.length} missing anchor(s), ${rep.invalid.length} invalid link(s).`);
  return lines.join('\n');
}

function parseArgs(argv) {
  const here = dirname(fileURLToPath(import.meta.url));
  const a = { root: resolve(here, '..'), allowlistPath: join(here, 'link-allowlist.json'), json: false, list: false, verbose: false, options: {} };
  const num = (i) => { const v = Number(argv[i]); if (!Number.isFinite(v) || v < 0) throw new Error(`bad number for ${argv[i - 1]}`); return v; };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (k === '--root') a.root = resolve(argv[++i]);
    else if (k === '--allowlist') a.allowlistPath = resolve(argv[++i]);
    else if (k === '--json') a.json = true;
    else if (k === '--list') a.list = true;
    else if (k === '--verbose') a.verbose = true;
    else if (k === '--timeout') a.options.timeoutMs = num(++i);
    else if (k === '--retries') a.options.retries = num(++i);
    else if (k === '--concurrency') a.options.concurrency = Math.max(1, num(++i));
    else if (k === '--max-redirects') a.options.maxRedirects = num(++i);
    else if (k === '--help' || k === '-h') { a.help = true; }
    else throw new Error(`unknown argument ${k}`);
  }
  return a;
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  let args;
  try { args = parseArgs(process.argv.slice(2)); } catch (e) { console.error(String(e.message)); process.exit(2); }
  if (args.help) { console.log('usage: node deliverables/check-links.mjs [--root DIR] [--allowlist FILE] [--json] [--list] [--verbose] [--timeout MS] [--retries N] [--concurrency N] [--max-redirects N]'); process.exit(0); }
  if (typeof fetch !== 'function') { console.error('Node 18+ (global fetch) is required.'); process.exit(2); }
  try {
    if (args.verbose) args.options.log = (m) => console.error(m);
    const rep = await run(args);
    if (args.list) {
      for (const u of rep.urls) console.log(`${u}  <- ${rep.external.get(u).map((x) => x.where).join(', ')}`);
      for (const f of rep.forms) console.log(`(form, not requested) ${f.url}  <- ${f.where}`);
      process.exit(0);
    }
    if (args.json) console.log(JSON.stringify({ ok: rep.ok, results: rep.results, forms: rep.forms, skipped: rep.skipped, anchorProblems: rep.anchorProblems, invalid: rep.invalid }, null, 2));
    else console.log(formatReport(rep));
    process.exit(rep.ok ? 0 : 1);
  } catch (e) {
    console.error(`link check could not run: ${e.message}`);
    process.exit(2);
  }
}
