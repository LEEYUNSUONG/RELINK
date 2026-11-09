#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../ai"
# A virtualenv uses Scripts/ instead of bin/ on Windows.
VENV_BIN=../.venv/bin
[ -d "$VENV_BIN" ] || VENV_BIN=../.venv/Scripts
exec "$VENV_BIN/uvicorn" app:app --host 127.0.0.1 --port 8001
