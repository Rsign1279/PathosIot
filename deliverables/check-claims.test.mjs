// Tests for the B03 claims contract checker. Node built-ins only.
// Run: node --test deliverables/check-claims.test.mjs
//
// The "shipped site" test is the gate: the public copy must obey
// deliverables/claims-contract.json (see REWRITE.md). The other tests use
// throwaway fixtures.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { run, loadContract, checkText, extractUnits, DEFAULT_CONTRACT, DEFAULT_ROOT } from './check-claims.mjs';

const SCRIPT = fileURLToPath(new URL('./check-claims.mjs', import.meta.url));
const REAL = JSON.parse(fs.readFileSync(DEFAULT_CONTRACT, 'utf8'));
const contract = loadContract(DEFAULT_CONTRACT);

const page = ({ head = '', body = '' } = {}) => `<!doctype html><html><head>
<meta name="description" content="Pathos IoT is a stress-awareness research prototype. Body sensors are planned for MVP 2. Not a medical device.">
<title>Pathos IoT</title>${head}</head><body>
<section id="solution"><p>Version one streams ESP32 and BME280 room readings to a laptop app over USB.</p>${body}</section>
<section id="pathos-iot"><p>Caregivers get alerts; the model stays on the device.</p><p>Pulse, skin conductance and skin temperature on one custom board.</p></section>
<p>Pathos IoT is not a medical device.</p></body></html>`;

function fixture({ html = page(), metricsFiles = [], files = {}, contractPatch = c => c } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b03-claims-'));
  fs.writeFileSync(path.join(dir, 'index.html'), html);
  for (const [name, text] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true }); fs.writeFileSync(path.join(dir, name), text); }
  const c = structuredClone(REAL);
  c.scan = { htmlFiles: ['index.html'], svgFiles: [] };
  c.metrics.files = metricsFiles;
  const contractPath = path.join(dir, 'claims-contract.json');
  fs.writeFileSync(contractPath, JSON.stringify(contractPatch(c)));
  return { dir, contractPath };
}
const fails = res => res.findings.filter(f => f.severity === 'fail');
const rulesOf = res => [...new Set(fails(res).map(f => f.rule))].sort();
const cli = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });

describe('fixtures', () => {
  test('clean fixture passes (no false positives on allowed wording or future sections)', () => {
    const { dir, contractPath } = fixture();
    assert.deepEqual(fails(run({ root: dir, contract: contractPath })), []);
  });

  test('every allowed statement passes as body copy, attribute text and sr-only text', () => {
    for (const s of REAL.allowedStatements) {
      const body = `<p>${s}</p><img alt="${s.replace(/"/g, '&quot;')}" src="x.png"><span class="sr-only">${s}</span><button aria-label="${s.replace(/"/g, '&quot;')}">x</button>`;
      const { dir, contractPath } = fixture({ html: page({ body }) });
      assert.deepEqual(fails(run({ root: dir, contract: contractPath })), [], s);
    }
  });

  test('ordinary site wording is not flagged', () => {
    const ok = ['A small PyTorch network, run locally.', 'Inputs are normalised with a scikit-learn scaler.', 'scikit-learn StandardScaler', 'Heart rate goes up', 'Skin conductance up, heart rhythm shifting, skin cooling, all while sitting still.',
      'Every sensor, read and timestamped.', 'with under $25 of parts', 'Top 10 national finalist', '3 → 64 → 64 → 1', 'Frame exact at 60 of 60 positions', 'It doesn’t diagnose and isn’t a substitute for care.',
      'Room sensors can’t read stress.', 'Baseline, elevated or high, with confidence.', 'A 1.937 GHz clock', '24.937 frames', 'Caregivers get alerts over the network.'];
    for (const s of ok) assert.deepEqual(checkText(contract, s).filter(f => f.severity === 'fail'), [], s);
  });

  const cases = {
    'MODEL-ENSEMBLE': ['<p>A voting ensemble, run locally.</p>', '<p>A VOTING   ENSEMBLE</p>', '<p>a Voting\n\t ensemble</p>', '<p>voting&nbsp;ensemble</p>', '<p>A <strong>voting</strong> <em>ensemble</em></p>',
      '<p>vot<span>ing ens</span>emble</p>', '<img src="m.png" alt="Diagram of the voting ensemble">', '<div aria-label="Voting Ensemble model"></div>', '<span class="sr-only">voting ensemble</span>',
      '<p aria-hidden="true">voting&#x20;ensemble</p>', '<p>ｖｏｔｉｎｇ ｅｎｓｅｍｂｌｅ</p>', '<p>vot&shy;ing en&#8203;semble</p>', '<a title="A random forest">x</a>'],
    'MODEL-SKLEARN': ['<span class="spec-tag">scikit-learn</span>', '<span>Scikit Learn</span>', '<p>sklearn classifier</p>', '<p>scikit&#8209;learn</p>', '<p>SCIKIT-<b>LEARN</b> model</p>', '<img alt="scikit-learn" src="x">'],
    'LOCALITY-OFFLINE': ['<h3>Runs on the device</h3>', '<h3>RUNS ON THE DEVICE</h3>', '<p>runs on<br>the device</p>', '<p>The model needs&nbsp;no internet.</p>', '<p>The model <em>needs no</em> internet.</p>',
      '<p>It stays local.</p>', '<p>Works offline.</p>', '<p>100% offline</p>', '<p>No internet required.</p>', '<img alt="The model runs on the device" src="x">', '<div aria-description="needs no   Internet"></div>',
      '<span class="sr-only">It STAYS local</span>', '<p>Your data never leaves.</p>', '<p>on-device inference</p>'],
    'MVP2-SENSORS-AS-CURRENT': ['<p>Pathos reads skin conductance and pulse.</p>', '<p>Pathos <em>senses</em> skin&nbsp;conductance</p>', '<p class="sr-only">Pathos IoT senses skin conductance and temperature.</p>',
      '<p>It MEASURES Heart-Rate and EDA.</p>', '<p>Tracks GSR</p>', '<p>reads skin   temp</p>', '<p>Skin conductance is measured live.</p>', '<img alt="Pathos reads your pulse" src="x">', '<div aria-label="monitors heart rhythm"></div>',
      '<p>Pathos explores skin conductance, heart rhythm, skin temperature and motion, with under $25 of parts.</p>'],
    'ACCURACY-UNBACKED': ['<p>93.72% accuracy on WESAD</p>', '<p>93.7%</p>', '<p>93.72 %</p>', '<p>0.937</p>', '<p>0.9372 on WESAD</p>', '<p>.937 F-score</p>', '<p>93,72 % on WESAD</p>', '<p>93.7 percent</p>',
      '<p><span>93.</span>72% LOSO</p>', '<img alt="93.72% accuracy" src="x">', '<div aria-label="Accuracy: 0.937"></div>', '<span class="sr-only">It cites 93.7% accuracy</span>', '<p>accuracy of 91%</p>', '<p>88% accuracy</p>', '<p>F1 score of 0.91</p>']
  };
  for (const [rule, variants] of Object.entries(cases)) {
    for (const v of variants) test(`${rule} catches ${JSON.stringify(v)}`, () => {
      const { dir, contractPath } = fixture({ html: page({ body: v }) });
      assert.ok(rulesOf(run({ root: dir, contract: contractPath })).includes(rule), `expected ${rule} for ${v}`);
    });
  }

  const metaVariants = ['content="Pathos IoT reads skin conductance, pulse, skin temperature and motion. Not a medical device."', 'content="Reads   SKIN&nbsp;conductance."', 'content="EDA and GSR sensing prototype"', 'content="tracks heart rate"', 'content="Skin temp and pulse."'];
  for (const prop of ['name="description"', 'property="og:description"', 'name="twitter:description"']) for (const v of metaVariants) test(`meta ${prop} ${v} fails`, () => {
    const { dir, contractPath } = fixture({ html: page({ head: `<meta ${prop} ${v}>` }) });
    assert.ok(rulesOf(run({ root: dir, contract: contractPath })).includes('MVP2-SENSORS-AS-CURRENT'));
  });
  test('JSON-LD claims are checked', () => {
    const ld = '<script type="application/ld+json">{"mainEntity":[{"acceptedAnswer":{"text":"It stays local: the model runs on the device."}},{"text":"Reads pulse"}]}</script>';
    const { dir, contractPath } = fixture({ html: page({ head: ld }) });
    assert.deepEqual(rulesOf(run({ root: dir, contract: contractPath })), ['LOCALITY-OFFLINE', 'MVP2-SENSORS-AS-CURRENT']);
  });
  test('meta MVP 2 mention with a qualifier passes', () => {
    const { dir, contractPath } = fixture({ html: page({ head: '<meta property="og:description" content="Skin conductance and pulse sensors are planned for MVP 2.">' }) });
    assert.deepEqual(fails(run({ root: dir, contract: contractPath })), []);
  });
  test('locality and sensor wording inside a future-scoped section passes; model and accuracy claims there still fail', () => {
    const html = page().replace('</section>\n<p>Pathos', '</section><section id="roadmap"><p>Reads pulse. Runs on the device.</p><p>A voting ensemble</p><p>93.7%</p></section>\n<p>Pathos');
    const { dir, contractPath } = fixture({ html });
    assert.deepEqual(rulesOf(run({ root: dir, contract: contractPath })), ['ACCURACY-UNBACKED', 'MODEL-ENSEMBLE']);
  });
  test('comments are not public copy', () => {
    const { dir, contractPath } = fixture({ html: page({ body: '<!-- voting ensemble, 93.72% -->' }) });
    assert.deepEqual(fails(run({ root: dir, contract: contractPath })), []);
  });
  test('an accuracy figure backed by a listed metrics file passes; an unbacked one still fails', () => {
    const { dir, contractPath } = fixture({ html: page({ body: '<p>Held-out accuracy 0.81 on synthetic Stress-Lysis.</p>' }), metricsFiles: ['metrics/eval.json'], files: { 'metrics/eval.json': '{"accuracy": 0.81}' } });
    assert.deepEqual(fails(run({ root: dir, contract: contractPath })), []);
    const b = fixture({ html: page({ body: '<p>0.937</p>' }), metricsFiles: ['metrics/eval.json'], files: { 'metrics/eval.json': '{"accuracy": 0.81}' } });
    assert.deepEqual(rulesOf(run({ root: b.dir, contract: b.contractPath })), ['ACCURACY-UNBACKED']);
  });
  test('removing the medical-device disclaimer fails', () => {
    const { dir, contractPath } = fixture({ html: page().replace(/not a medical device/gi, 'a research prototype') });
    assert.deepEqual(rulesOf(run({ root: dir, contract: contractPath })), ['REQUIRED-PHRASE']);
  });
  test('line numbers point at the claim', () => {
    const units = extractUnits('<p>a</p>\n\n<p>\n  b voting ensemble</p>', 'x.html');
    assert.equal(units.find(u => /voting/.test(u.text)).line, 4);
  });
});

describe('fails loudly on bad input (exit 2)', () => {
  test('missing contract file', () => {
    const { dir } = fixture();
    const r = cli('--root', dir, '--contract', path.join(dir, 'nope.json'));
    assert.equal(r.status, 2); assert.match(r.stderr, /CLAIMS CHECK ERROR: claims contract not found/);
  });
  test('missing public source file', () => {
    const { dir, contractPath } = fixture();
    fs.rmSync(path.join(dir, 'index.html'));
    const r = cli('--root', dir, '--contract', contractPath);
    assert.equal(r.status, 2); assert.match(r.stderr, /public source file listed in the claims contract is missing: index\.html/);
  });
  test('missing listed metrics file', () => {
    const { dir, contractPath } = fixture({ metricsFiles: ['metrics/gone.json'] });
    const r = cli('--root', dir, '--contract', contractPath);
    assert.equal(r.status, 2); assert.match(r.stderr, /metrics file listed in the claims contract is missing/);
  });
  test('missing site root', () => {
    const r = cli('--root', path.join(os.tmpdir(), 'b03-no-such-dir-' + process.pid));
    assert.equal(r.status, 2); assert.match(r.stderr, /site root not found/);
  });
  test('invalid JSON, missing keys, bad regex and self-contradicting contract', () => {
    for (const [body, msg] of [['{not json', /not valid JSON/], ['{}', /missing "scan"/],
      [JSON.stringify({ ...REAL, rules: [{ id: 'X', severity: 'fail', scope: 'all', patterns: ['(unclosed'] }] }), /invalid regular expression/],
      [JSON.stringify({ ...REAL, allowedStatements: ['A voting ensemble.'] }), /inconsistent/]]) {
      const { dir } = fixture();
      const p = path.join(dir, 'bad.json'); fs.writeFileSync(p, body);
      const r = cli('--root', dir, '--contract', p);
      assert.equal(r.status, 2, body.slice(0, 40)); assert.match(r.stderr, msg);
    }
  });
  test('failing claims exit 1 with a clear message; clean exits 0', () => {
    const bad = fixture({ html: page({ body: '<p>A voting ensemble</p>' }) });
    const r = cli('--root', bad.dir, '--contract', bad.contractPath);
    assert.equal(r.status, 1); assert.match(r.stderr, /FAIL: 1 public claim\(s\) break the claims contract/); assert.match(r.stderr, /index\.html:\d+ \[MODEL-ENSEMBLE\]/);
    const good = fixture();
    assert.equal(cli('--root', good.dir, '--contract', good.contractPath).status, 0);
  });
});

test('the contract scans the publicly served build baseline and the generated page', () => {
  for (const f of ['index.html', 'deliverables/original-page.html', 'hardware.html']) assert.ok(REAL.scan.htmlFiles.includes(f), f);
  const res = run({ root: DEFAULT_ROOT, contract: DEFAULT_CONTRACT });
  assert.ok(res.files.includes('deliverables/original-page.html'));
});

// Gate: the real public copy. Before B03 it reported 23 claims; REWRITE.md lists the fixes, applied with Rahul's approval.
test('shipped site obeys the claims contract', () => {
  const res = run({ root: DEFAULT_ROOT, contract: DEFAULT_CONTRACT });
  const f = fails(res);
  assert.equal(f.length, 0, `${f.length} failing public claim(s):\n` + f.map(x => `  ${x.file}:${x.line} [${x.rule}] ${JSON.stringify(x.hits)}`).join('\n'));
});
