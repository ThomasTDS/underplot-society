#!/usr/bin/env bash
# Install the IndexNow timer. Production only: staging is never indexed. Idempotent;
# run as root from a copy of deploy/indexnow/:
#   sudo bash install-indexnow.sh
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"

install -d -m 0755 /opt/underplot/indexnow
install -m 0644 "$here/indexnow.py" /opt/underplot/indexnow/indexnow.py
install -m 0644 "$here/underplot-indexnow.service" "$here/underplot-indexnow.timer" /etc/systemd/system/

systemctl daemon-reload
systemctl enable --now underplot-indexnow.timer
systemctl list-timers underplot-indexnow.timer --no-pager | head -2
