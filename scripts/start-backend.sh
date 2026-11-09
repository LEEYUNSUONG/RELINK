#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
set -a
source .env
set +a
export DB_URL="${DB_URL:-jdbc:mysql://127.0.0.1:${DB_PORT:-3306}/relink?connectionTimeZone=UTC}"
exec java -jar backend/target/relink-0.1.0.jar
