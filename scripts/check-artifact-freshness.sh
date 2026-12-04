#!/usr/bin/env bash
# B08: fail when generated site artifacts are stale, missing, or untracked.
#
# Generated outputs checked (repo root):
#   integrated.css  from deliverables/build-integrated.cjs
#   index.html      also written by that same generator (see note below)
#   hardware.html   #prototype section synced by deliverables/sync-hardware-page.cjs
#
# The hardware poster (deliverables/build-hardware-poster.cjs) is intentionally
# not part of this check.
#
# index.html is included because build-integrated.cjs always writes it, and it
# is the auto-deployed landing page. Leaving it out would let a stale landing
# page ship, and would hide worktree changes the generator rewrites. This does
# not conflict with B04's deliverables/verify-integrated.cjs: that audit never
# reruns the generator; it checks content/policy of the committed pages.
# B08 only checks that committed bytes match a fresh regeneration.
#
# Used by .github/workflows/artifact-freshness.yml and the optional
# scripts/hooks/pre-commit hook.

set -euo pipefail

ROOT="$(git rev-parse --show-toplevel)"
cd "$ROOT"

GENERATED=(index.html integrated.css hardware.html)

fail() {
  echo "ERROR: $*" >&2
  echo "Regenerate with:" >&2
  echo "  node deliverables/build-integrated.cjs" >&2
  echo "  node deliverables/sync-hardware-page.cjs" >&2
  echo "then commit the generated files. Edit sources, not the generated outputs:" >&2
  echo "  index.html      <- deliverables/original-page.html" >&2
  echo "  integrated.css  <- the stylesheets listed in deliverables/build-integrated.cjs" >&2
  echo "  hardware.html   <- the #prototype section (built into index.html)" >&2
  echo "The hardware poster is not part of this check." >&2
  exit 1
}

missing=0
untracked=0
for f in "${GENERATED[@]}"; do
  if [[ ! -e "$f" ]]; then
    echo "ERROR: generated file '$f' is missing." >&2
    missing=1
    continue
  fi
  if [[ ! -f "$f" ]]; then
    echo "ERROR: generated file '$f' exists but is not a regular file." >&2
    missing=1
    continue
  fi
  if ! git ls-files --error-unmatch -- "$f" >/dev/null 2>&1; then
    echo "ERROR: generated file '$f' is untracked." >&2
    untracked=1
  fi
done
if (( missing || untracked )); then
  echo "All of index.html, integrated.css, and hardware.html must exist and be tracked before this check regenerates them." >&2
  echo "Regenerate with:" >&2
  echo "  node deliverables/build-integrated.cjs" >&2
  echo "  node deliverables/sync-hardware-page.cjs" >&2
  echo "then add and commit the generated files. The hardware poster is not part of this check." >&2
  exit 1
fi

echo "Regenerating index.html, integrated.css, and hardware.html..."
node deliverables/build-integrated.cjs
node deliverables/sync-hardware-page.cjs

for f in "${GENERATED[@]}"; do
  if [[ ! -f "$f" ]]; then
    fail "generated file '$f' is missing after regeneration."
  fi
  if ! git ls-files --error-unmatch -- "$f" >/dev/null 2>&1; then
    fail "generated file '$f' is untracked after regeneration."
  fi
done

if ! git diff --exit-code -- "${GENERATED[@]}"; then
  echo >&2
  fail "generated files are stale or were hand-edited. The diff above is the result of rerunning the generators. Commit the regenerated files, or revert hand-edits to generated outputs and change the sources instead."
fi

echo "Artifact freshness OK: index.html, integrated.css, and hardware.html match a fresh regeneration."
echo "Artifact hashes (sha256) after regeneration:"
sha256sum "${GENERATED[@]}"
