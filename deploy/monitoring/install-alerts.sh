#!/usr/bin/env bash
# Install the security alert check on this server. Idempotent; run as root from a
# copy of deploy/monitoring/:
#   sudo ALERT_URL=... ALERT_SECRET=... ENVIRONMENT=staging bash install-alerts.sh
# Without ALERT_URL and ALERT_SECRET, keeps the settings already installed.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
env_file=/etc/underplot/alerts.env

install -d -m 0755 /opt/underplot/monitoring
install -m 0644 "$here/security_alerts.py" /opt/underplot/monitoring/security_alerts.py
install -m 0644 "$here/underplot-security-alerts.service" "$here/underplot-security-alerts.timer" /etc/systemd/system/

if [ -n "${ALERT_URL:-}" ] && [ -n "${ALERT_SECRET:-}" ]; then
  install -d -m 0750 /etc/underplot
  umask 077
  printf 'ALERT_URL=%s\nALERT_SECRET=%s\nENVIRONMENT=%s\n' "$ALERT_URL" "$ALERT_SECRET" "${ENVIRONMENT:?Set ENVIRONMENT}" > "$env_file"
fi
[ -f "$env_file" ] || { echo "Missing $env_file: run again with ALERT_URL, ALERT_SECRET and ENVIRONMENT"; exit 1; }
chmod 600 "$env_file"

systemctl daemon-reload
systemctl enable --now underplot-security-alerts.timer
systemctl list-timers underplot-security-alerts.timer --no-pager | head -2
