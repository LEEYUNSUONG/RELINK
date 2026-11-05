#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../ai"
exec ../.venv/bin/uvicorn app:app --host 127.0.0.1 --port 8001
