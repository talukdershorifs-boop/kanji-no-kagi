#!/bin/bash
# ManabiFly — VPS security hardening (Ubuntu). Run as root, safe to run again.
# Firewall, brute-force bans, nginx limits, auto security updates, kernel network hardening.
set -u
ok(){ echo "✅ $*"; }; warn(){ echo "⚠️  $*"; }
export DEBIAN_FRONTEND=noninteractive
apt-get update -y >/dev/null
apt-get install -y ufw fail2ban unattended-upgrades >/dev/null && ok "packages installed"

# 1) Firewall: only SSH, HTTP, HTTPS (+ LiveKit video ports if LiveKit runs here)
ufw default deny incoming >/dev/null; ufw default allow outgoing >/dev/null
ufw allow OpenSSH >/dev/null; ufw allow 80/tcp >/dev/null; ufw allow 443/tcp >/dev/null
if ss -lntup 2>/dev/null | grep -qE 'livekit|:7880 |:7881 '; then
  ufw allow 7881/tcp >/dev/null; ufw allow 3478/udp >/dev/null; ufw allow 50000:60000/udp >/dev/null; ok "LiveKit ports kept open"
fi
ufw --force enable >/dev/null && ok "firewall on (22, 80, 443 only)"

# 2) Ban brute force: SSH + nginx scanners
cat > /etc/fail2ban/jail.d/manabi.local <<'J'
[DEFAULT]
bantime = 1h
bantime.increment = true
findtime = 10m
maxretry = 5
[sshd]
enabled = true
[nginx-botsearch]
enabled = true
logpath = /var/log/nginx/access.log
[nginx-limit-req]
enabled = true
logpath = /var/log/nginx/error.log
maxretry = 10
J
systemctl enable --now fail2ban >/dev/null 2>&1; systemctl restart fail2ban && ok "fail2ban on (SSH + nginx)"

# 3) SSH: fewer tries per connection, no empty passwords (password login kept so Web console still works)
cat > /etc/ssh/sshd_config.d/90-manabi.conf <<'S'
MaxAuthTries 3
LoginGraceTime 30
PermitEmptyPasswords no
X11Forwarding no
ClientAliveInterval 300
ClientAliveCountMax 2
S
(sshd -t && systemctl reload ssh 2>/dev/null || systemctl reload sshd 2>/dev/null) && ok "SSH hardened" || { rm -f /etc/ssh/sshd_config.d/90-manabi.conf; warn "SSH setting skipped"; }

# 4) nginx: hide version, per-IP request + connection limits, body size cap
if command -v nginx >/dev/null; then
cat > /etc/nginx/conf.d/00-manabi-security.conf <<'N'
server_tokens off;
limit_req_zone $binary_remote_addr zone=mf_perip:20m rate=30r/s;
limit_conn_zone $binary_remote_addr zone=mf_conn:10m;
limit_req zone=mf_perip burst=300 nodelay;
limit_conn mf_conn 100;
limit_req_status 429;
limit_conn_status 429;
client_max_body_size 64m;
client_body_timeout 15s;
client_header_timeout 15s;
send_timeout 30s;
N
  if nginx -t 2>/dev/null; then systemctl reload nginx && ok "nginx limits on"; else
    sed -i '/server_tokens off;/d' /etc/nginx/conf.d/00-manabi-security.conf
    if nginx -t 2>/dev/null; then systemctl reload nginx && ok "nginx limits on"; else rm -f /etc/nginx/conf.d/00-manabi-security.conf; warn "nginx limits skipped (config conflict)"; fi
  fi
  grep -rqi "X-Real-IP" /etc/nginx/ && ok "nginx passes real visitor IP to the API" || warn "add 'proxy_set_header X-Real-IP \$remote_addr;' to the API location in nginx"
fi

# 5) Automatic security updates
cat > /etc/apt/apt.conf.d/20auto-upgrades <<'U'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
U
ok "automatic security updates on"

# 6) Kernel network hardening
cat > /etc/sysctl.d/90-manabi.conf <<'K'
net.ipv4.tcp_syncookies = 1
net.ipv4.conf.all.rp_filter = 1
net.ipv4.conf.default.rp_filter = 1
net.ipv4.conf.all.accept_redirects = 0
net.ipv4.conf.all.send_redirects = 0
net.ipv4.conf.all.accept_source_route = 0
net.ipv6.conf.all.accept_redirects = 0
net.ipv4.icmp_echo_ignore_broadcasts = 1
K
sysctl --system >/dev/null 2>&1 && ok "kernel network hardening on"

# 7) Check: database/API ports must not be open to the internet
if command -v docker >/dev/null; then
  docker ps --format '{{.Names}} {{.Ports}}' | grep -E '0\.0\.0\.0:(5432|6379|8787|7880)->' && warn "the ports above are open to the internet (Docker skips the firewall). Change them to 127.0.0.1:PORT:PORT in docker-compose.yml" || ok "database/API ports not exposed"
fi
ss -lnt | grep -E '0\.0\.0\.0:(5432|6379) ' && warn "database port open to the internet" || true

echo; echo "Banned IPs now:"; fail2ban-client status sshd 2>/dev/null | grep -E 'Currently banned|Banned IP' || true
echo "✅ DONE"
