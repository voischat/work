#!/usr/bin/env bash
# simcard-flow.sh — drive the 流量卡 renewal page in weila-work-web through
# ego-browser and assert what a user sees.
#
# Usage: simcard-flow.sh <mock|real> [base_url]
#   mock  a dev server started with WEILA_SIMCARD_MOCK=1 (default https://localhost:5194).
#         Populated lists and the whole renewal flow run against the mock.
#   real  a plain dev server (default https://localhost:5193). The zero-mock load:
#         real login, real empty lists, no write request.
#
# Preconditions: the dev server is running. WEILA_SIMCARD_ACCOUNT and
# WEILA_SIMCARD_PASSWORD hold an owner account on that backend.
# Evidence lands in $OUT (default /tmp/weila-simcard-verify/<mode>/): screenshots,
# assertions.log and requests.txt. Exit 0 only when every assertion passes.

set -euo pipefail

MODE="${1:?usage: simcard-flow.sh <mock|real> [base_url]}"
case "$MODE" in
  mock) DEFAULT_BASE="https://localhost:5194" ;;
  real) DEFAULT_BASE="https://localhost:5193" ;;
  *) echo "FAIL unknown mode $MODE (mock|real)" >&2; exit 2 ;;
esac
BASE="${2:-$DEFAULT_BASE}"
HERE="$(cd "$(dirname "$0")" && pwd)"
OUT="${OUT:-/tmp/weila-simcard-verify/$MODE}"
mkdir -p "$OUT"
OUT="$(cd "$OUT" && pwd)"

command -v ego-browser >/dev/null || { echo "FAIL ego-browser not found (see the ego-browser skill's install reference)" >&2; exit 2; }

# The embedded ego-browser Node runtime parses stdin as JavaScript and has no
# shell cwd or environment, so the prelude stays JS: it sets the CFG global and
# imports the typed entry. node -e escapes the strings instead of hand-rolling
# JSON quoting.
CFG=$(node -e '
const [mode, base, outDir, account, password, scriptPath] = process.argv.slice(1)
process.stdout.write(JSON.stringify({ mode, base, outDir, account, password, scriptPath }))
' "$MODE" "$BASE" "$OUT" "${WEILA_SIMCARD_ACCOUNT:?}" "${WEILA_SIMCARD_PASSWORD:?}" "$HERE/simcard-flow.ts")

# The ego runtime prints script output on stderr, so merge streams before tee.
{ printf 'globalThis.CFG = %s;\nawait import(globalThis.CFG.scriptPath);\n' "$CFG"; } | ego-browser nodejs 2>&1 | tee "$OUT/run.log"

if grep -q '^FAIL' "$OUT/assertions.log" || ! grep -q 'RESULT .* failures=0' "$OUT/assertions.log"; then
  exit 1
fi
