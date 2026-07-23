#!/usr/bin/env bash
# Serve project root so /js/loadsdk.js resolves at http://localhost:8080/js/loadsdk.js
set -euo pipefail

ROOT="/Users/thuynguyen/Downloads/geometry-rush-parent"
PORT="${PORT:-8080}"

if [[ ! -d "$ROOT" ]]; then
  echo "ERROR: project root not found: $ROOT" >&2
  exit 1
fi

if [[ ! -f "$ROOT/js/loadsdk.js" ]]; then
  echo "ERROR: missing $ROOT/js/loadsdk.js" >&2
  exit 1
fi

if lsof -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; then
  echo "Port $PORT already in use:"
  lsof -iTCP:"$PORT" -sTCP:LISTEN || true
  echo
  echo "Stop that process, or: PORT=8081 $0"
  exit 1
fi

echo "Serving: $ROOT"
echo "  http://localhost:$PORT/play-example.html"
echo "  http://localhost:$PORT/js/loadsdk.js"
echo "Ctrl+C to stop"
echo

exec python3 -m http.server "$PORT" --bind 127.0.0.1 --directory "$ROOT"
