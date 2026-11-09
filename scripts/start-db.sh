#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
# Generate local credentials once, never commit or print them.
python - <<'PY'
import pathlib,secrets
p=pathlib.Path('.env')
if not p.exists():
 # newline='\n': on Windows a CRLF file would put a trailing \r into the sourced passwords.
 p.write_text('DB_PASSWORD='+secrets.token_urlsafe(24)+'\nMYSQL_ROOT_PASSWORD='+secrets.token_urlsafe(24)+'\n',newline='\n')
 p.chmod(0o600)
PY
set -a
source .env
set +a
if docker container inspect relink-mysql >/dev/null 2>&1; then
 docker start relink-mysql >/dev/null
else
 export MYSQL_PASSWORD="$DB_PASSWORD"
 # Set DB_PORT in .env when a local MySQL already uses 3306. start-backend.sh reads the same value.
 docker run -d --name relink-mysql --env-file .env -e MYSQL_PASSWORD -e MYSQL_DATABASE=relink -e MYSQL_USER=relink -p "127.0.0.1:${DB_PORT:-3306}:3306" -v relink-mysql:/var/lib/mysql mysql:8.4 >/dev/null
fi
# Check over TCP: the image's temporary init server answers on the socket only, then restarts.
for i in {1..60}; do
 if docker exec relink-mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -h127.0.0.1 -uroot -Nse "SELECT 1"' >/dev/null 2>&1; then exit 0; fi
 sleep 1
done
echo 'MySQL not ready; inspect docker logs relink-mysql' >&2
exit 1
