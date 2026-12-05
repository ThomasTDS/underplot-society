#!/usr/bin/env bash
# Baseline hardening for an Ubuntu 24.04 server. Idempotent; run as root:
#   sudo bash harden.sh
# Inbound traffic is left to the provider's firewall (on Oracle Cloud, the image's
# iptables rules, which only accept SSH).
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive

echo "== packages"
apt-get update -q
apt-get -y -q -o Dpkg::Options::=--force-confdef -o Dpkg::Options::=--force-confold upgrade
# libpam-tmpdir: a private temporary directory per session. debsums and
# apt-show-versions: check installed files and pending updates. sysstat: resource
# history, to tell an attack from an ordinary load peak. apt-listchanges: what an
# upgrade changes. auditd: the kernel's audit log, for investigating an incident.
apt-get -y -q install unattended-upgrades libpam-tmpdir debsums apt-show-versions apt-listchanges sysstat auditd
# Configuration left behind by removed packages.
dpkg -l | awk '/^rc/ { print $2 }' | xargs -r dpkg --purge
sed -i 's/^ENABLED=.*/ENABLED="true"/' /etc/default/sysstat
systemctl enable --now sysstat >/dev/null

echo "== automatic security updates"
cat > /etc/apt/apt.conf.d/20auto-upgrades <<'EOF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
APT::Periodic::AutocleanInterval "7";
EOF
cat > /etc/apt/apt.conf.d/52underplot-unattended <<'EOF'
Unattended-Upgrade::Automatic-Reboot "true";
Unattended-Upgrade::Automatic-Reboot-Time "06:30";
Unattended-Upgrade::Remove-Unused-Dependencies "true";
EOF

echo "== swap (2 GB)"
if ! swapon --show | grep -q /swapfile; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi
echo 'vm.swappiness=10' > /etc/sysctl.d/90-underplot-swap.conf
sysctl -q --system

echo "== services"
# rpcbind (NFS) comes with the cloud image and listens on every interface; nothing
# here uses it. Masked, so socket activation cannot start it again.
systemctl disable --now rpcbind.service rpcbind.socket >/dev/null 2>&1 || true
systemctl mask rpcbind.service rpcbind.socket >/dev/null 2>&1

echo "== kernel"
# What Lynis's profile expects, except where Docker needs otherwise: forwarding stays
# on (container networking), rp_filter stays loose (2, Ubuntu's default) and modules
# stay loadable (Docker loads netfilter modules when it starts). The file name sorts
# after Ubuntu's 99-protect-links.conf, so these values win.
rm -f /etc/sysctl.d/90-underplot-hardening.conf
cat > /etc/sysctl.d/99-underplot-hardening.conf <<'EOF'
fs.protected_fifos = 2
fs.suid_dumpable = 0
kernel.core_uses_pid = 1
kernel.kptr_restrict = 2
kernel.sysrq = 0
net.core.bpf_jit_harden = 2
net.ipv4.conf.all.log_martians = 1
net.ipv4.conf.default.log_martians = 1
net.ipv4.conf.all.send_redirects = 0
net.ipv4.conf.default.send_redirects = 0
net.ipv4.conf.all.accept_redirects = 0
net.ipv4.conf.default.accept_redirects = 0
net.ipv4.conf.default.accept_source_route = 0
net.ipv6.conf.all.accept_redirects = 0
net.ipv6.conf.default.accept_redirects = 0
EOF
sysctl -q --system
# No core dumps: they can hold secrets from memory.
echo '* hard core 0' > /etc/security/limits.d/90-underplot-core.conf
# Protocols and USB storage that a cloud server never uses: not loadable.
cat > /etc/modprobe.d/90-underplot-disabled.conf <<'EOF'
install dccp /bin/true
install sctp /bin/true
install rds /bin/true
install tipc /bin/true
install usb-storage /bin/true
EOF

echo "== audit rules"
# Changes to who can log in or become root, to SSH, Docker and the stack's settings
# and secrets. Read them with: ausearch -k <key> (for example ausearch -k identity).
# Only paths that exist: a missing one would stop the rules from loading. Run this
# script again after creating the deploy user or the stack's folders.
while read -r path perms key; do
  if [ -e "$path" ]; then echo "-w $path -p $perms -k $key"; fi
done > /etc/audit/rules.d/90-underplot.rules <<'EOF'
/etc/passwd wa identity
/etc/shadow wa identity
/etc/group wa identity
/etc/sudoers wa privilege
/etc/sudoers.d wa privilege
/etc/ssh/sshd_config wa ssh
/etc/ssh/sshd_config.d wa ssh
/home/ubuntu/.ssh/authorized_keys wa ssh
/home/deploy/.ssh/authorized_keys wa ssh
/etc/docker wa docker
/etc/underplot rwa secrets
/opt/underplot wa stack
EOF
augenrules --load >/dev/null

echo "== files"
sed -i 's/^UMASK.*/UMASK\t\t027/' /etc/login.defs
chmod 600 /etc/crontab /etc/ssh/sshd_config
chmod 700 /etc/cron.d /etc/cron.daily /etc/cron.hourly /etc/cron.weekly /etc/cron.monthly
echo 'Authorized access only. This system is private and monitored: all activity is logged and recorded. Unauthorized access is prohibited.' | tee /etc/issue /etc/issue.net >/dev/null

echo "== ssh: key only, no root, no forwarding"
# VERBOSE logs the fingerprint of the key behind each login. A dead connection is
# closed after two unanswered checks, five minutes apart.
cat > /etc/ssh/sshd_config.d/10-underplot.conf <<'EOF'
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
AuthenticationMethods publickey
X11Forwarding no
AllowTcpForwarding no
AllowAgentForwarding no
MaxAuthTries 3
MaxSessions 2
LogLevel VERBOSE
TCPKeepAlive no
ClientAliveInterval 300
ClientAliveCountMax 2
Banner /etc/issue.net
AllowUsers ubuntu deploy
EOF
sshd -t
systemctl reload ssh

echo "== result"
sshd -T | grep -Ei '^(permitrootlogin|passwordauthentication|kbdinteractiveauthentication|allowusers|maxauthtries|allowtcpforwarding|loglevel) '
swapon --show
cat /etc/apt/apt.conf.d/20auto-upgrades
[ -f /var/run/reboot-required ] && echo "REBOOT REQUIRED" || echo "no reboot required"
