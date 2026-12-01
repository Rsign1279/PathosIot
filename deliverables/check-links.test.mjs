// Tests for deliverables/check-links.mjs. Zero dependencies: node --test deliverables/check-links.test.mjs
// Network cases run against local HTTP servers on 127.0.0.1, so they are deterministic and offline.
// Set LINK_CHECK_LIVE=1 to also run the real-network checks at the bottom.

import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  extractFromHtml, extractFromMarkdown, classify, gatherLinks, checkUrl, judge, checkAll, run,
  parseRetryAfter, loadAllowlist, USER_AGENT,
} from './check-links.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
const ALLOWLIST = join(HERE, 'link-allowlist.json');
const FAST = { retries: 2, backoffMs: 20, jitter: false, timeoutMs: 1000, urlDeadlineMs: 10000, allowLoopback: true, maxRetryAfterMs: 2000 };
const LOCAL_ALLOW = { hosts: { '127.0.0.1': { final: ['127.0.0.1'] } }, urls: {} };

// ---------------------------------------------------------------- local server helper

function startServer(handler) {
  return new Promise((res) => {
    const hits = [];
    const server = http.createServer((req, resp) => { hits.push({ method: req.method, url: req.url, ua: req.headers['user-agent'], t: Date.now() }); handler(req, resp, hits); });
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      res({ server, hits, base: `http://127.0.0.1:${port}`, port, close: () => new Promise((r) => { server.closeAllConnections?.(); server.close(() => r()); }) });
    });
  });
}
const send = (resp, status, headers = {}) => { resp.writeHead(status, headers); resp.end(status < 300 ? 'ok' : ''); };
const check = async (url, allow = LOCAL_ALLOW, opts = {}) => judge(await checkUrl(url, { ...FAST, ...opts }), allow);

// ---------------------------------------------------------------- extraction

describe('extraction', () => {
  test('HTML: href/src/srcset/meta content/form attrs, line numbers, several per line', () => {
    const html = [
      '<meta property="og:image" content="https://x.example/a.png"><meta name="viewport" content="width=device-width">',
      '<a href="https://a.example/p?x=1&amp;y=2">A</a><a href=\'//b.example/q\'>B</a><img src=img.png srcset="https://c.example/1x.png 1x, https://c.example/2x.png 2x">',
      '<form action="https://forms.example/me" data-ajax-action="https://forms.example/ajax/me"></form>',
    ].join('\n');
    const links = extractFromHtml(html, 'f.html');
    const raws = links.map((l) => l.raw);
    assert.deepEqual(raws, ['https://x.example/a.png', 'https://a.example/p?x=1&y=2', '//b.example/q', 'img.png', 'https://c.example/1x.png', 'https://c.example/2x.png', 'https://forms.example/me', 'https://forms.example/ajax/me']);
    assert.equal(links[0].line, 1);
    assert.equal(links[1].line, 2);
    assert.equal(links.filter((l) => l.form).length, 2);
  });

  test('HTML: comments, <script> and <style> bodies are ignored; line numbers survive masking', () => {
    const html = '<!-- <a href="https://dead.example/"> -->\n<script>const s = \'<a href="https://js.example/">\';</script>\n<style>a{background:url(https://css.example/x.png)}</style>\n<a href="https://live.example/">x</a>';
    const links = extractFromHtml(html);
    assert.deepEqual(links.map((l) => [l.raw, l.line]), [['https://live.example/', 4]]);
  });

  test('Markdown: inline, titled, reference, autolink, bare URL in code; trailing punctuation trimmed', () => {
    const md = 'See [repo](https://github.com/a/b "t") and <https://auto.example/>.\n\n[ref]: https://ref.example/x\n\n```\ngit clone https://github.com/a/b.git\nopen http://localhost:3000/.\n```\nVisit https://bare.example/page.';
    const raws = extractFromMarkdown(md).map((l) => l.raw).sort();
    assert.deepEqual(raws, ['http://localhost:3000/', 'https://auto.example/', 'https://bare.example/page', 'https://github.com/a/b', 'https://github.com/a/b.git', 'https://ref.example/x'].sort());
  });
});

describe('classify', () => {
  for (const raw of ['mailto:me@example.com', 'MAILTO:me@example.com', 'tel:+15555550100', 'javascript:void(0)', 'data:image/png;base64,AAAA', 'sms:123']) {
    test(`skips ${raw}`, () => assert.equal(classify(raw).kind, 'skip'));
  }
  test('anchors become local anchor checks; bare # is skipped', () => {
    assert.deepEqual(classify('#roadmap'), { kind: 'anchor', id: 'roadmap' });
    assert.equal(classify('#').kind, 'skip');
  });
  test('relative paths are skipped (local files)', () => {
    for (const r of ['assets/x.png', './privacy.html', '/hardware.html', '../x', 'privacy.html#top']) assert.equal(classify(r).kind, 'skip', r);
  });
  test('protocol-relative //host is normalized to https', () => assert.equal(classify('//cdn.example/x.js').url, 'https://cdn.example/x.js'));
  test('fragment stripped, host lowercased', () => assert.equal(classify('HTTPS://Example.COM/a#b').url, 'https://example.com/a'));
  test('loopback and private hosts skipped unless allowed', () => {
    for (const r of ['http://localhost:3000/', 'http://127.0.0.1:8002/', 'http://192.168.1.4/', 'http://[::1]/']) assert.equal(classify(r).kind, 'skip', r);
    assert.equal(classify('http://127.0.0.1:8002/', { allowLoopback: true }).kind, 'external');
  });
  test('ftp: and other schemes are not requested', () => assert.equal(classify('ftp://x.example/').kind, 'skip'));
  test('garbage URL is invalid', () => assert.equal(classify('http://').kind, 'invalid'));
});

describe('gatherLinks', () => {
  let dir;
  before(() => {
    dir = mkdtempSync(join(tmpdir(), 'links-'));
    writeFileSync(join(dir, 'index.html'), '<a id="top"></a><a href="https://dup.example/x#one">1</a>\n<a href="https://DUP.example/x#two">2</a><a href="#top">t</a><a href="#nope">n</a><a href="mailto:a@b.c">m</a>');
    writeFileSync(join(dir, 'privacy.html'), '<a href="https://dup.example/x">3</a>');
    mkdirSync(join(dir, 'sub'));
    writeFileSync(join(dir, 'sub', 'README.md'), '[x](https://dup.example/x) http://localhost:1/');
    writeFileSync(join(dir, 'other.html'), '<a href="https://not-scanned.example/">');
    mkdirSync(join(dir, 'deliverables', 'fixtures', 'snap'), { recursive: true });
    writeFileSync(join(dir, 'deliverables', 'fixtures', 'snap', 'README.md'), '[fixture](https://fixture-not-scanned.example/)');
  });
  after(() => rmSync(dir, { recursive: true, force: true }));
  test('dedupes by normalized URL, keeps every occurrence, scans only the declared files (never fixtures/)', () => {
    const g = gatherLinks(dir);
    assert.deepEqual([...g.external.keys()], ['https://dup.example/x']);
    assert.deepEqual(g.external.get('https://dup.example/x').map((o) => o.where), ['index.html:1', 'index.html:2', 'privacy.html:1', 'sub/README.md:1']);
  });
  test('missing local anchors are reported, present ones are not', () => {
    const g = gatherLinks(dir);
    assert.deepEqual(g.anchorProblems.map((a) => a.raw), ['#nope']);
    assert.equal(g.anchorsChecked, 2);
  });
});

test('parseRetryAfter handles seconds, HTTP dates and junk', () => {
  assert.equal(parseRetryAfter('2'), 2000);
  assert.equal(parseRetryAfter(new Date(Date.now() + 5000).toUTCString(), Date.now()) > 3000, true);
  assert.equal(parseRetryAfter('soon'), null);
  assert.equal(parseRetryAfter(null), null);
});

// ---------------------------------------------------------------- network behaviour (local servers)

describe('network behaviour against local servers', () => {
  let s;
  const state = {};
  before(async () => {
    s = await startServer((req, resp) => {
      const u = new URL(req.url, 'http://x');
      const p = u.pathname;
      state[p] = (state[p] || 0) + 1;
      const n = state[p];
      if (p === '/ok') return send(resp, 200);
      if (p.startsWith('/chain/')) { const k = Number(p.split('/')[2]); return k > 0 ? send(resp, 302, { location: `/chain/${k - 1}` }) : send(resp, 200); }
      if (p === '/abs-redirect') return send(resp, 301, { location: `${s.base}/ok` });
      if (p === '/loop-a') return send(resp, 302, { location: '/loop-b' });
      if (p === '/loop-b') return send(resp, 302, { location: '/loop-a' });
      if (p === '/self') return send(resp, 307, { location: '/self' });
      if (p === '/no-location') return send(resp, 302);
      if (p === '/to-js') return send(resp, 302, { location: 'javascript:alert(1)' });
      if (p === '/hang') return; // never answers
      if (p === '/404') return send(resp, 404);
      if (p === '/500') return send(resp, 500);
      if (p === '/head-405') return req.method === 'HEAD' ? send(resp, 405) : send(resp, 200);
      if (p === '/head-403') return req.method === 'HEAD' ? send(resp, 403) : send(resp, 200);
      if (p === '/head-reset') { if (req.method === 'HEAD') return req.socket.destroy(); return send(resp, 200); }
      if (p === '/429-once') return n === 1 ? send(resp, 429, { 'retry-after': '1' }) : send(resp, 200);
      if (p === '/429-date') return n === 1 ? send(resp, 429, { 'retry-after': new Date(Date.now() + 1000).toUTCString() }) : send(resp, 200);
      if (p === '/429-always') return send(resp, 429, { 'retry-after': '0' });
      if (p === '/429-huge') return send(resp, 429, { 'retry-after': '3600' });
      if (p === '/503-twice') return n <= 2 ? send(resp, 503) : send(resp, 200);
      if (p === '/999') return send(resp, 999);
      if (p === '/offsite') return send(resp, 301, { location: `http://localhost:${s.port}/ok` });
      if (p === '/ua') return req.headers['user-agent'] === USER_AGENT ? send(resp, 200) : send(resp, 400);
      return send(resp, 404);
    });
  });
  after(() => s.close());
  const u = (p) => `${s.base}${p}`;

  test('plain 200 via HEAD', async () => {
    const r = await check(u('/ok'));
    assert.equal(r.verdict, 'OK'); assert.equal(r.method, 'HEAD'); assert.equal(r.hops, 0);
  });
  test('relative redirect chain is followed (3 hops)', async () => {
    const r = await check(u('/chain/3'));
    assert.equal(r.verdict, 'OK'); assert.equal(r.hops, 3); assert.equal(r.finalUrl, u('/chain/0'));
  });
  test('absolute redirect is followed', async () => assert.equal((await check(u('/abs-redirect'))).verdict, 'OK'));
  test('exactly maxRedirects hops passes, one more fails', async () => {
    assert.equal((await check(u('/chain/10'), LOCAL_ALLOW, { maxRedirects: 10 })).verdict, 'OK');
    const r = await check(u('/chain/11'), LOCAL_ALLOW, { maxRedirects: 10 });
    assert.equal(r.code, 'TOO_MANY_REDIRECTS');
  });
  test('redirect loop A->B->A is detected', async () => assert.equal((await check(u('/loop-a'))).code, 'REDIRECT_LOOP'));
  test('self-redirect is detected as a loop', async () => assert.equal((await check(u('/self'))).code, 'REDIRECT_LOOP'));
  test('3xx without Location fails clearly', async () => assert.equal((await check(u('/no-location'))).code, 'BAD_REDIRECT'));
  test('redirect to a javascript: URL fails', async () => assert.equal((await check(u('/to-js'))).code, 'BAD_REDIRECT'));
  test('hanging server times out within a bounded time', async () => {
    const t0 = Date.now();
    const r = await check(u('/hang'), LOCAL_ALLOW, { timeoutMs: 200, retries: 1, backoffMs: 10 });
    const took = Date.now() - t0;
    assert.equal(r.code, 'TIMEOUT');
    assert.ok(took < 2000, `took ${took} ms`);
  });
  test('URL deadline caps total time even with many retries', async () => {
    const t0 = Date.now();
    const r = await check(u('/hang'), LOCAL_ALLOW, { timeoutMs: 5000, retries: 10, urlDeadlineMs: 400 });
    assert.equal(r.code, 'TIMEOUT');
    assert.ok(Date.now() - t0 < 2000);
  });
  test('404 and 500 fail', async () => {
    assert.equal((await check(u('/404'))).code, 'HTTP_404');
    assert.equal((await check(u('/500'))).code, 'HTTP_500');
  });
  test('HEAD 405 falls back to GET', async () => {
    const r = await check(u('/head-405'));
    assert.equal(r.verdict, 'OK'); assert.equal(r.method, 'GET');
  });
  test('HEAD 403 falls back to GET', async () => assert.equal((await check(u('/head-403'))).verdict, 'OK'));
  test('HEAD connection reset falls back to GET', async () => assert.equal((await check(u('/head-reset'), LOCAL_ALLOW, { retries: 0 })).verdict, 'OK'));
  test('a real 404 is confirmed by GET, not trusted from HEAD alone', async () => {
    const before = s.hits.filter((h) => h.url === '/404').length;
    await check(u('/404'));
    const methods = s.hits.filter((h) => h.url === '/404').slice(before).map((h) => h.method);
    assert.deepEqual(methods, ['HEAD', 'GET']);
  });
  test('429 with Retry-After: 1 waits about a second, then succeeds', async () => {
    const t0 = Date.now();
    const r = await check(u('/429-once'));
    assert.equal(r.verdict, 'OK');
    assert.ok(Date.now() - t0 >= 900, 'honoured Retry-After');
    assert.equal(state['/429-once'], 2);
  });
  test('429 with an HTTP-date Retry-After is honoured', async () => assert.equal((await check(u('/429-date'))).verdict, 'OK'));
  test('persistent 429 gives a clear RATE_LIMITED after a bounded number of tries', async () => {
    const r = await check(u('/429-always'), LOCAL_ALLOW, { retries: 2 });
    assert.equal(r.code, 'RATE_LIMITED');
    assert.equal(state['/429-always'], 3); // 1 + 2 retries, no GET fallback for 429
  });
  test('Retry-After above the cap is not waited on (no hour-long CI hang)', async () => {
    const t0 = Date.now();
    const r = await check(u('/429-huge'));
    assert.equal(r.code, 'RATE_LIMITED');
    assert.equal(state['/429-huge'], 1);
    assert.ok(Date.now() - t0 < 1000);
  });
  test('503 is retried with backoff and then succeeds', async () => {
    const r = await check(u('/503-twice'));
    assert.equal(r.verdict, 'OK'); assert.equal(state['/503-twice'], 3);
  });
  test('redirect to a host outside the allow-list fails as OFFSITE', async () => {
    const r = await check(u('/offsite'));
    assert.equal(r.code, 'OFFSITE'); assert.match(r.detail, /localhost/);
  });
  test('host without an allow-list entry fails as UNLISTED', async () => {
    const r = await check(u('/ok'), { hosts: {}, urls: {} });
    assert.equal(r.code, 'UNLISTED');
  });
  test('acceptStatus turns a known bot-block status into a warning, only for that status', async () => {
    const allow = { hosts: { '127.0.0.1': { final: ['127.0.0.1'], acceptStatus: [999] } }, urls: {} };
    assert.equal((await check(u('/999'), allow)).verdict, 'WARN');
    assert.equal((await check(u('/404'), allow)).verdict, 'FAIL');
  });
  test('per-URL allow-list entry overrides the host entry', async () => {
    const allow = { hosts: { '127.0.0.1': { final: ['127.0.0.1'] } }, urls: { [u('/offsite')]: { final: ['localhost'] } } };
    assert.equal((await check(u('/offsite'), allow)).verdict, 'OK');
  });
  test('sends the PathosIot User-Agent', async () => {
    assert.equal((await check(u('/ua'))).verdict, 'OK');
    assert.ok(s.hits.some((h) => h.ua === USER_AGENT));
  });
  test('connection refused fails as NETWORK after retries', async () => {
    const dead = await startServer(() => {}); const url = `${dead.base}/x`; await dead.close();
    const r = await check(url, { hosts: { '127.0.0.1': { final: ['127.0.0.1'] } }, urls: {} }, { retries: 1 });
    assert.equal(r.code, 'NETWORK'); assert.match(r.detail, /ECONNREFUSED/);
  });
});

test('polite concurrency: one request at a time per host, at most N hosts at once', async () => {
  let inflight = 0, maxInflight = 0;
  const perHost = new Map(); let maxPerHost = 0;
  const servers = [];
  for (let i = 0; i < 4; i++) {
    servers.push(await startServer((req, resp) => {
      const h = req.headers.host;
      inflight++; perHost.set(h, (perHost.get(h) || 0) + 1);
      maxInflight = Math.max(maxInflight, inflight); maxPerHost = Math.max(maxPerHost, perHost.get(h));
      setTimeout(() => { inflight--; perHost.set(h, perHost.get(h) - 1); send(resp, 200); }, 40);
    }));
  }
  const urls = servers.flatMap((s) => [1, 2, 3].map((k) => `${s.base}/p${k}`));
  const results = await checkAll(urls, LOCAL_ALLOW, { ...FAST, concurrency: 2 });
  await Promise.all(servers.map((s) => s.close()));
  assert.equal(results.length, 12);
  assert.ok(results.every((r) => r.verdict === 'OK'));
  assert.equal(maxPerHost, 1);
  assert.ok(maxInflight <= 2, `max in flight ${maxInflight}`);
});

// ---------------------------------------------------------------- the two real bad links (replayed)

// Responses recorded from the live web on Mon Nov 30, 2026 (CT). Unknown URLs answer 200.
const RECORDED = {
  'https://ubicomp.eti.uni-siegen.de/home/datasets/icmi18/': { status: 301, location: 'https://ubi29.informatik.uni-siegen.de/home/datasets/icmi18/' },
  'https://ubi29.informatik.uni-siegen.de/home/datasets/icmi18/': { status: 404 },
  'https://autisminvolvesme.org/': { status: 301, location: 'https://jonaskaufmannpuccinifilm.com/' },
  'https://jonaskaufmannpuccinifilm.com/': { status: 301, location: 'https://ijecscse.org/' },
  'https://ijecscse.org/': { error: 'ECONNRESET' },
  'https://www.linkedin.com/in/rahulnviswanath/': { status: 301, location: 'https://www.linkedin.com/in/rahulnviswanath' },
  'https://www.linkedin.com/in/rahulnviswanath': { status: 999 },
  'https://github.com/Rsign1279/PathosIot.git': { status: 301, location: 'https://github.com/Rsign1279/PathosIot' },
  'https://ubi29.informatik.uni-siegen.de/usi/data_wesad.html': { status: 200 },
  'https://www.aimnwa.org/': { status: 200 },
};
export async function replayFetch(url) {
  const rec = RECORDED[url] ?? { status: 200 };
  if (rec.error) throw Object.assign(new TypeError('fetch failed'), { cause: { code: rec.error } });
  // Plain object, not new Response(): the WHATWG Response constructor rejects LinkedIn's 999 status,
  // which real fetch() passes through from the network.
  const headers = new Headers(rec.location ? { location: rec.location } : {});
  return { status: rec.status, headers, body: null };
}

// Verbatim pre-fix lines from index.html at b4abc02 (312, 689, 728, 741), used when git history is unavailable.
const PRE_FIX_SNIPPET = `
<p class="body-6">Aligned to <a href="https://ubicomp.eti.uni-siegen.de/home/datasets/icmi18/" target="_blank" rel="noopener noreferrer">WESAD</a>, a public lab stress dataset.</p>
<li><a href="https://ubicomp.eti.uni-siegen.de/home/datasets/icmi18/" target="_blank" rel="noopener noreferrer" class="text-link">About the WESAD dataset <span aria-hidden="true">&rarr;</span></a></li>
<li><a href="https://autisminvolvesme.org" target="_blank" rel="noopener noreferrer" aria-label="Autism Involves Me"></a></li>
<a href="https://ubicomp.eti.uni-siegen.de/home/datasets/icmi18/" target="_blank" rel="noopener noreferrer">WESAD dataset</a><a href="https://autisminvolvesme.org" target="_blank" rel="noopener noreferrer">Autism Involves Me</a>
`;
const PRE_FIX_COMMIT = 'b4abc02';

function preFixTree({ forceSnippet = false } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'prefix-'));
  let source = 'snippet';
  if (!forceSnippet) for (const f of ['index.html', 'privacy.html', 'hardware.html', 'README.md']) {
    try {
      writeFileSync(join(dir, f), execFileSync('git', ['-C', ROOT, 'show', `${PRE_FIX_COMMIT}:${f}`], { stdio: ['ignore', 'pipe', 'ignore'] }));
      source = `git ${PRE_FIX_COMMIT}`;
    } catch { /* shallow clone: fall back */ }
  }
  if (source === 'snippet') writeFileSync(join(dir, 'index.html'), PRE_FIX_SNIPPET);
  return { dir, source };
}

test('the pre-fix tree FAILS on exactly the WESAD 404 and the off-site AIM redirect', async (t) => {
  const { dir, source } = preFixTree();
  t.diagnostic(`pre-fix source: ${source}`);
  try {
    const rep = await run({ root: dir, allowlistPath: ALLOWLIST, options: { ...FAST, allowLoopback: false, fetch: replayFetch } });
    assert.equal(rep.ok, false);
    const failed = Object.fromEntries(rep.failures.map((r) => [r.url, r.code]));
    assert.deepEqual(failed, {
      'https://autisminvolvesme.org/': 'OFFSITE',
      'https://ubicomp.eti.uni-siegen.de/home/datasets/icmi18/': 'HTTP_404',
    });
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('the current tree passes with the corrected WESAD and AIM links', async () => {
  const rep = await run({ root: ROOT, allowlistPath: ALLOWLIST, options: { ...FAST, allowLoopback: false, fetch: replayFetch } });
  assert.deepEqual(rep.failures.map((r) => r.url), []);
  assert.equal(rep.ok, true);
  assert.ok(rep.urls.includes('https://ubi29.informatik.uni-siegen.de/usi/data_wesad.html'));
  assert.ok(rep.urls.includes('https://www.aimnwa.org/'));
  assert.ok(!rep.urls.some((u) => u.includes('ubicomp.eti.uni-siegen.de') || u.includes('autisminvolvesme.org')));
});

test('the verbatim pre-fix snippet (used on shallow CI clones) fails the same way', async () => {
  const { dir, source } = preFixTree({ forceSnippet: true });
  assert.equal(source, 'snippet');
  try {
    const rep = await run({ root: dir, allowlistPath: ALLOWLIST, options: { ...FAST, allowLoopback: false, fetch: replayFetch } });
    assert.deepEqual(rep.failures.map((r) => [r.url, r.code]).sort(), [
      ['https://autisminvolvesme.org/', 'OFFSITE'],
      ['https://ubicomp.eti.uni-siegen.de/home/datasets/icmi18/', 'HTTP_404'],
    ]);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('CLI exits 1 on a broken link and 2 on bad arguments (no network)', () => {
  const cli = join(HERE, 'check-links.mjs');
  const bad = spawnSync(process.execPath, [cli, '--nope'], { encoding: 'utf8' });
  assert.equal(bad.status, 2);
  const list = spawnSync(process.execPath, [cli, '--list', '--root', ROOT], { encoding: 'utf8' });
  assert.equal(list.status, 0);
  assert.match(list.stdout, /form, not requested/);
});

test('every external host in the repo has an allow-list entry', () => {
  const allow = loadAllowlist(ALLOWLIST);
  const g = gatherLinks(ROOT);
  const missing = [...g.external.keys()].filter((u) => !allow.urls[u] && !allow.hosts[new URL(u).hostname]);
  assert.deepEqual(missing, []);
});

// ---------------------------------------------------------------- optional live checks

const LIVE = process.env.LINK_CHECK_LIVE === '1';
test('LIVE: current tree passes against the real web', { skip: !LIVE && 'set LINK_CHECK_LIVE=1' }, async () => {
  const rep = await run({ root: ROOT, allowlistPath: ALLOWLIST, options: {} });
  assert.deepEqual(rep.failures.map((r) => `${r.url} ${r.code}`), []);
});
test('LIVE: pre-fix tree fails against the real web', { skip: !LIVE && 'set LINK_CHECK_LIVE=1' }, async () => {
  const { dir } = preFixTree();
  try {
    const rep = await run({ root: dir, allowlistPath: ALLOWLIST, options: {} });
    assert.deepEqual(rep.failures.map((r) => r.url).sort(), ['https://autisminvolvesme.org/', 'https://ubicomp.eti.uni-siegen.de/home/datasets/icmi18/']);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
