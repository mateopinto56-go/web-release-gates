#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
chmod +x bin/*.js
# rmdir only deletes an empty folder, so this fails if a test leaves something behind
TMPDIR=$(mktemp -d)
export TMPDIR
node --test tests/*.test.js tools/*/tests/*.test.js
rmdir "$TMPDIR" || { echo "the tests left $(ls "$TMPDIR" | wc -l) item(s) in $TMPDIR" >&2; exit 1; }
