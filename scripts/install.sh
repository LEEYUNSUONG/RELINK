#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
# Keep this checkout: every cloud task is already isolated; do not create worktrees.
export JAVA_HOME="${JAVA_HOME:-/workspace/tools/jdk21}"
if [ ! -x "$JAVA_HOME/bin/javac" ]; then
 echo 'A complete JDK 21+ is required (a JRE is insufficient). Set JAVA_HOME.' >&2
 exit 1
fi
MVN="${MVN:-/workspace/tools/apache-maven-3.9.9/bin/mvn}"
if [ -f /workspace/tools/settings.xml ]; then
 "$MVN" -Djavax.net.ssl.trustStore=/etc/ssl/certs/java/cacerts -s /workspace/tools/settings.xml -f backend/pom.xml package
else
 "$MVN" -f backend/pom.xml package
fi
[ -d .venv ] || python -m venv .venv
# CPU wheel avoids downloading unused CUDA dependencies; remove this index for GPU builds.
.venv/bin/pip install torch==2.7.0+cpu --index-url https://download.pytorch.org/whl/cpu
.venv/bin/pip install -r ai/requirements.txt
PYTHONPATH=ai .venv/bin/python -m unittest discover -s ai/tests -v
(cd frontend && npm ci && npm run build && npm test)
