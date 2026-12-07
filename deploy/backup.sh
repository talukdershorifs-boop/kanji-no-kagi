#!/bin/sh
# Daily database backup: add to cron →  0 3 * * * /path/deploy/backup.sh
cd "$(dirname "$0")" && mkdir -p backups
docker compose exec -T db pg_dump -U nihongo nihongo | gzip > "backups/nihongo-$(date +%F).sql.gz"
find backups -name '*.sql.gz' -mtime +30 -delete
