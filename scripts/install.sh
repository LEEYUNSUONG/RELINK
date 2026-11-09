#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
# Keep this checkout: every cloud task is already isolated; do not create worktrees.
export JAVA_HOME="${JAVA_HOME:-/workspace/tools/jdk21}"
if [ ! -x "$JAVA_HOME/bin/javac" ]; then
 echo 'A complete JDK 21+ is required (a JRE is insufficient). Set JAVA_HOME.' >&2
 exit 1
fi
if [ -z "${MVN:-}" ]; then
 MVN=/workspace/tools/apache-maven-3.9.9/bin/mvn
 [ -x "$MVN" ] || MVN=mvn
fi
if [ -f /workspace/tools/settings.xml ]; then
 "$MVN" -Djavax.net.ssl.trustStore=/etc/ssl/certs/java/cacerts -s /workspace/tools/settings.xml -f backend/pom.xml package
else
 "$MVN" -f backend/pom.xml package
fi
[ -d .venv ] || python -m venv .venv
# A virtualenv uses Scripts/ instead of bin/ on Windows.
VENV_BIN=.venv/bin
[ -d "$VENV_BIN" ] || VENV_BIN=.venv/Scripts
# CPU wheel avoids downloading unused CUDA dependencies; remove this index for GPU builds.
"$VENV_BIN/python" -m pip install torch==2.7.0+cpu --index-url https://download.pytorch.org/whl/cpu
"$VENV_BIN/python" -m pip install -r ai/requirements.txt
PYTHONPATH=ai "$VENV_BIN/python" -m unittest discover -s ai/tests -v
(cd frontend && npm ci && npm run build && npm test)
