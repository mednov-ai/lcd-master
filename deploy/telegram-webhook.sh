#!/usr/bin/env bash
# Registers the bot webhook (messages and button presses) and resets the menu button, or deletes the webhook.
# Runs on the stand as root; the token and the secret are read from /etc/lcd/lcd.env by the app.
#   telegram-webhook.sh register | delete
set -euo pipefail

ACTION="${1:-}"
if [[ "$ACTION" != "register" && "$ACTION" != "delete" ]]; then
  echo "usage: $0 register|delete" >&2
  exit 2
fi

set -a
# shellcheck disable=SC1091
. /etc/lcd/lcd.env
set +a

sudo -u lcd --preserve-env /opt/lcd/jre/bin/java -Xmx128m -XX:+UseSerialGC -jar /opt/lcd/current/lcd.jar \
  --spring.main.web-application-type=none \
  --spring.liquibase.enabled=false \
  --lcd.reviews.enabled=false \
  --lcd.telegram.webhook="$ACTION"
