#!/bin/bash
# ManabiFly — one-time VPS setup (Ubuntu). Run as root.
set -e
D=manabifly.com
apt-get update -y
DEBIAN_FRONTEND=noninteractive apt-get install -y nginx git certbot python3-certbot-nginx
if [ -d /var/www/manabi/.git ]; then git -C /var/www/manabi pull -q; else git clone --depth 1 https://github.com/talukdershorifs-boop/kanji-no-kagi /var/www/manabi; fi
cat > /etc/nginx/sites-available/manabi <<NG
server {
  listen 80; listen [::]:80;
  server_name $D www.$D;
  root /var/www/manabi; index index.html;
  location ~ /\.git { deny all; }
  location = /sw.js { add_header Cache-Control "no-cache"; }
  location / { try_files \$uri \$uri/ /index.html; }
  gzip on; gzip_types text/css application/javascript application/json image/svg+xml;
}
NG
ln -sf /etc/nginx/sites-available/manabi /etc/nginx/sites-enabled/manabi
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx
( crontab -l 2>/dev/null | grep -v manabi; echo "*/2 * * * * git -C /var/www/manabi pull -q --ff-only >/dev/null 2>&1 # manabi" ) | crontab -
command -v ufw >/dev/null && ufw status | grep -q active && ufw allow 'Nginx Full' || true
if certbot --nginx -d $D -d www.$D --non-interactive --agree-tos --register-unsafely-without-email --redirect; then
  echo "✅ DONE: https://$D"
else
  echo "⏳ Site is up on http://$D . SSL failed (DNS not ready yet). Run this again in 1 hour."
fi
