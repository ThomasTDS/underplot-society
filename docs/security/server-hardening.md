# Server hardening

How the servers are hardened, what [Lynis](https://cisofy.com/lynis/) and a review of the Docker setup found, and why each remaining finding is accepted. The settings live in [`deploy/server/harden.sh`](../../deploy/server/harden.sh) and the compose files, so every server gets them by running the script.

- **Last reviewed:** December 2026, on staging and production (Ubuntu 24.04, Lynis 3.0.9 from Ubuntu's repository).
- **Threats:** see the [threat model](threat-model.md), in particular the server and container rows.

## Lynis hardening index

| Server | Before | After |
|---|---|---|
| Staging | 65 | 78 |
| Production | 65 | Applied after staging, with the same script |

Neither run had a warning, only suggestions. To measure again:

```sh
sudo apt-get install -y lynis
sudo lynis audit system --quick
sudo grep -E '^(hardening_index|warning|suggestion)' /var/log/lynis-report.dat
```

## What changed

| Area | Change | Lynis test |
|---|---|---|
| SSH | No TCP or agent forwarding; at most 2 sessions per connection; `LogLevel VERBOSE`, which logs the key behind each login; dead connections closed after 10 minutes; a banner | SSH-7408, BANN-7126, BANN-7130 |
| Kernel | `sysctl` values from Lynis's profile: no core dumps of setuid programs, kernel pointers hidden, no SysRq, JIT hardening, no ICMP redirects sent or accepted, odd packets logged, FIFO protection | KRNL-6000, KRNL-5820 |
| Kernel modules | DCCP, SCTP, RDS, TIPC and USB storage cannot be loaded | NETW-3200, USB-1000 |
| Core dumps | Off for every user | KRNL-5820 |
| Files | `/etc/crontab` and `sshd_config` readable by root only; cron folders likewise; default umask 027 | FILE-7524, AUTH-9328 |
| Packages | `libpam-tmpdir`, `debsums`, `apt-show-versions`, `apt-listchanges`; configuration of removed packages purged | DEB-0280, PKGS-7346, PKGS-7370, PKGS-7394, DEB-0811 |
| Accounting | `sysstat` keeps resource history | ACCT-9626 |
| Audit | `auditd` with rules on accounts, `sudo`, SSH, Docker, the stack's settings and secrets (`ausearch -k identity`, `privilege`, `ssh`, `docker`, `secrets`, `stack`) | ACCT-9628, ACCT-9630 |
| Services | `rpcbind`, which came with the cloud image and listened on every interface, is masked | |
| Containers | At most 128 processes per container (64 for the tunnel), against fork bombs | |

## Docker review

What was already in place, checked on the running containers:

- every container runs as its own non-root user (`www-data`, `node`, `postgres`, and 65532 for the tunnel), drops every capability and has `no-new-privileges`;
- memory limits on every container;
- ports published on `127.0.0.1` only; the internet reaches the site through the tunnel alone;
- the Docker socket is mounted in no container, and the `docker` group is empty;
- the daemon: AppArmor and seccomp default profiles, `no-new-privileges`, rotated logs, `live-restore`;
- images scanned by Trivy in CI (`SEC-8`).

## Accepted

| Finding | Why it stays |
|---|---|
| SSH on port 22 (SSH-7408) | A different port hides nothing from a scanner. SSH accepts keys only, for two users, at most three tries. |
| fail2ban (DEB-0880) | With keys only, guessing cannot succeed, and the server has 1 GB of memory. Failed logins go to the detection of 17.3 instead. |
| GRUB password (BOOT-5122) | The boot menu is reached only through Oracle's console, behind the cloud account and its two-factor sign-in. A password there would get in the way of a recovery. |
| Separate `/home`, `/tmp`, `/var` (FILE-6310) | The free tier gives one boot volume. Logs are rotated and Docker's are capped, so a full disk is watched instead (uptime monitor and backups). |
| Password rules: hashing rounds, strength module, age (AUTH-9230, AUTH-9262, AUTH-9286) | No account has a password: login is by key only, and `sudo` is for the admin user, who logs in with a key. |
| Locked accounts `deploy` and `opc` (AUTH-9284) | Locked on purpose: `deploy` logs in with a key restricted to one command, and `opc` comes with Oracle's image for its own agents. |
| `kernel.modules_disabled` (KRNL-6000) | Docker loads network modules when it starts. |
| `net.ipv4.conf.all.forwarding` (KRNL-6000) | Container networking needs it. |
| `rp_filter` 2 instead of 1 (KRNL-6000) | Ubuntu's default, safe with Docker's bridges. |
| `perf_event_paranoid` 4, `unprivileged_bpf_disabled` 2 (KRNL-6000) | Stricter than or equal to what Lynis asks for; Ubuntu's own values. |
| Read-only root filesystem for the app containers | The site writes its page cache, and the backend its compiled views and sessions, inside the container. Moving each to a volume or `tmpfs` is a separate change; the tunnel is read-only already. |
| User namespace remapping | Every container already runs as a non-root user without capabilities. Remapping would change the owner of the volumes' files. |
| Process accounting (ACCT-9622), file integrity (FINT-4350), malware scanner (HRDN-7230), remote logging (LOGG-2154) | Their value is in an alert or a central log, which is Phase 5. `auditd` already records changes to the files that matter. |
| `systemd` service hardening (BOOT-5264) | The services that matter run in containers, which are confined already. |
| `apt-listbugs` (DEB-0810) | Debian only. |
| Unused `iptables` rules (FIRE-4513), DNS domain (NAME-4028), deleted files in use (LOGG-2190), automation tools (TOOL-5002) | Oracle's image and Docker write the rules; no domain is needed; deleted files in use are logs being rotated; the setup is automated by these scripts. |
| Lynis release age (LYNIS) | Ubuntu's package, updated with the system. |
