// Backlog B02: board/pin copy in the 6cfb566 baseline (deliverables/original-page.html)
// that disagrees with the firmware sketch (XIAO ESP32-C3, Wire.begin SDA GPIO 9 / SCL GPIO 8).
// The replacements live in hardware-copy-fixes.json so deliverables/hardware_contract.py
// can read the same map. build-integrated.cjs applies them when it regenerates index.html
// (sync-hardware-page.cjs then carries the HUD captions to hardware.html);
// verify-integrated.cjs applies them to the baseline only, so a regenerated or hand-edited
// index.html that loses the fix fails the audit. The baseline file stays byte-for-byte untouched.
const fs = require('node:fs');
const path = require('node:path');
const FIXES_PATH = path.join(__dirname, 'hardware-copy-fixes.json');
function loadHardwareCopyFixes() {
  const data = JSON.parse(fs.readFileSync(FIXES_PATH, 'utf8'));
  if (!Array.isArray(data.fixes) || !data.fixes.length) throw new Error('hardware-copy-fixes.json: expected a non-empty "fixes" list');
  for (const f of data.fixes) if (typeof f.from !== 'string' || !f.from || typeof f.to !== 'string') throw new Error(`hardware-copy-fixes.json: bad entry ${JSON.stringify(f)}`);
  return data.fixes;
}
// Every "from" must match the whole baseline page exactly once; a stale or ambiguous
// entry throws instead of silently doing nothing.
function applyHardwareCopyFixes(html) {
  for (const { from, to } of loadHardwareCopyFixes()) {
    const n = html.split(from).length - 1;
    if (n !== 1) throw new Error(`hardware-copy-fixes.json: ${JSON.stringify(from.slice(0, 60))} matched ${n} time(s), expected 1`);
    html = html.split(from).join(to);
  }
  return html;
}
module.exports = { applyHardwareCopyFixes, loadHardwareCopyFixes, FIXES_PATH };
