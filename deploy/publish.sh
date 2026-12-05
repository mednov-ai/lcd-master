#!/usr/bin/env bash
# Builds locally and publishes a release to the stand. Safe to run again: a release that is
# already on the server is reused, and a failed health check switches back to the previous one.
#   deploy/publish.sh            build, upload, switch, restart, check
#   deploy/publish.sh rollback   switch back to the previous release
set -euo pipefail

HOST="${LCD_DEPLOY_HOST:-repairdevice-selectel}"
SOCK="${LCD_DEPLOY_SOCKET:-${TMPDIR:-/tmp}/lcd-deploy.sock}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
HEALTH="http://127.0.0.1:8090/lcd/actuator/health"

# One persistent connection: SSH to the stand sometimes hangs on new connections.
if ! ssh -S "$SOCK" -O check "$HOST" 2>/dev/null; then
  ssh -o ConnectTimeout=20 -fN -M -S "$SOCK" "$HOST"
fi
remote() { ssh -S "$SOCK" "$HOST" "$@"; }

switch_back() {
  # shellcheck disable=SC2016  # expanded on the server, not here
  remote 'set -e
    prev=$(readlink /opt/lcd/previous)
    ln -sfn "$prev" /opt/lcd/current
    ln -sfn "/var/www/lcd-releases/$(basename "$prev")" /var/www/lcd-releases/current
    systemctl restart lcd
    echo "rolled back to $(basename "$prev")"'
}

if [[ "${1:-}" == "rollback" ]]; then
  switch_back
  exit 0
fi

if [[ -n "$(git -C "$ROOT" status --porcelain -- backend frontend)" ]]; then
  echo "Uncommitted changes in backend/ or frontend/: commit them first." >&2
  exit 1
fi
REV="$(git -C "$ROOT" rev-parse --short=12 HEAD)"

(cd "$ROOT/backend" && ./gradlew --quiet :app:bootJar)
(cd "$ROOT/frontend" && LCD_BASE_PATH=/lcd/ npm run --silent build)
JAR=""
for file in "$ROOT"/backend/app/build/libs/*.jar; do
  if [[ "$file" != *-plain.jar ]]; then JAR="$file"; fi
done

remote "mkdir -p /opt/lcd/releases/$REV /var/www/lcd-releases/$REV"
rsync -az -e "ssh -S $SOCK" "$JAR" "$HOST:/opt/lcd/releases/$REV/lcd.jar"
rsync -az --delete -e "ssh -S $SOCK" "$ROOT/frontend/dist/" "$HOST:/var/www/lcd-releases/$REV/"

remote "set -e
  chown -R lcd:lcd /opt/lcd/releases/$REV
  mkdir -p /var/backups/lcd
  sudo -u postgres pg_dump -Fc lcd > /var/backups/lcd/lcd-\$(date +%Y%m%d-%H%M%S)-before-$REV.dump
  cur=\$(readlink /opt/lcd/current || true)
  if [ -n \"\$cur\" ] && [ \"\$cur\" != /opt/lcd/releases/$REV ]; then ln -sfn \"\$cur\" /opt/lcd/previous; fi
  ln -sfn /opt/lcd/releases/$REV /opt/lcd/current
  ln -sfn /var/www/lcd-releases/$REV /var/www/lcd-releases/current
  systemctl restart lcd"

# Liquibase runs on start: give it time before the first health check.
for _ in $(seq 1 40); do
  if remote "curl -fsS $HEALTH" >/dev/null 2>&1; then
    echo "release $REV is up"
    remote "free -m; ps -o rss=,cmd= -C java | grep lcd.jar | awk '{print \"lcd RSS MB:\", int(\$1/1024)}'"
    exit 0
  fi
  sleep 3
done

echo "health check failed for $REV" >&2
remote "journalctl -u lcd -n 50 --no-pager" >&2 || true
remote "test -L /opt/lcd/previous" && switch_back
exit 1
