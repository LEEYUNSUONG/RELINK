#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
echo 'Open http://localhost:8080'
exec java -jar release/relink.jar
