#!/usr/bin/env bash
# verify-dark-mode.sh — prove dark-mode coverage in weila-work-web: drive the
# real console through ego-browser at 390x844, visiting every route in light
# and dark (localStorage.theme + reload), asserting the html class, a real
# --ui-color-bg-1 flip and no horizontal overflow, and screenshotting both
# themes plus the member edit modal in dark.
#
# Usage: verify-dark-mode.sh [base_url]
#   base_url defaults to https://localhost:5199 (pnpm dev:prod --port 5199).
#   Pass another port when 5199 is busy, e.g. verify-dark-mode.sh https://localhost:5201.
#
# Preconditions: dev server running; source ~/.voischat/env.sh so
# WEILA_QA_ACCOUNT / WEILA_QA_PASSWORD are set.
# Evidence lands in $OUT (default /tmp/weila-dark-verify): .e2e-shots/ per
# route/theme screenshots + assertions.log + run.log. Exit 0 only when every
# assertion passes.

set -euo pipefail

BASE="${1:-https://localhost:5199}"
HERE="$(cd "$(dirname "$0")" && pwd)"
OUT="${OUT:-/tmp/weila-dark-verify}"
mkdir -p "$OUT/.e2e-shots"
OUT="$(cd "$OUT" && pwd)"

command -v ego-browser >/dev/null || { echo "FAIL ego-browser not found (see the ego-browser skill's install reference)" >&2; exit 2; }

# The embedded ego-browser Node runtime parses stdin as JavaScript and has no
# shell cwd or environment, so the prelude stays JS: it sets the CFG global and
# imports the typed entry. node -e escapes the strings instead of hand-rolling
# JSON quoting.
CFG=$(node -e '
const [base, outDir, account, password, scriptPath] = process.argv.slice(1)
process.stdout.write(JSON.stringify({ base, outDir, account, password, scriptPath }))
' "$BASE" "$OUT" "${WEILA_QA_ACCOUNT:?}" "${WEILA_QA_PASSWORD:?}" "$HERE/scripts/verify.ts")

# The ego runtime prints script output on stderr, so merge streams before tee.
{ printf 'globalThis.CFG = %s;\nawait import(globalThis.CFG.scriptPath);\n' "$CFG"; } | ego-browser nodejs 2>&1 | tee "$OUT/run.log"

if grep -q '^FAIL' "$OUT/assertions.log" || ! grep -q 'RESULT .* failures=0' "$OUT/assertions.log"; then
  exit 1
fi
