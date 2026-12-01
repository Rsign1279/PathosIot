// Backlog B01: external links in the 6cfb566 baseline (deliverables/original-page.html)
// that no longer resolve, with their verified replacements. build-integrated.cjs applies
// these when it regenerates index.html; verify-integrated.cjs applies them to both sides
// before comparing, so the baseline stays byte-for-byte untouched and auditable.
// Evidence (checked Mon Nov 30, 2026 CT): see the B01 commit message.
const LINK_FIXES = [
  // WESAD moved with the Siegen ubicomp group: the old page 301s to ubi29.informatik... and 404s.
  ['href="https://ubicomp.eti.uni-siegen.de/home/datasets/icmi18/"', 'href="https://ubi29.informatik.uni-siegen.de/usi/data_wesad.html"'],
  // autisminvolvesme.org now redirects to unrelated sites; Autism Involves Me (EIN 02-0721419) lives at aimnwa.org.
  ['href="https://autisminvolvesme.org"', 'href="https://www.aimnwa.org/"'],
];
function applyLinkFixes(html) {
  for (const [from, to] of LINK_FIXES) html = html.split(from).join(to);
  return html;
}
module.exports = { LINK_FIXES, applyLinkFixes };
