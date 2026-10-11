#!/usr/bin/env bash
# Backup diário do banco da composteira, mantendo os últimos 14 dias.
# Rode como root (autentica pelo socket do MySQL, sem senha no script).
#   sudo cp deploy/backup-mysql.sh /usr/local/bin/backup-composteira.sh
#   sudo chmod +x /usr/local/bin/backup-composteira.sh
#   sudo crontab -e   ->   0 3 * * * /usr/local/bin/backup-composteira.sh >> /var/log/backup-composteira.log 2>&1
set -euo pipefail

DESTINO=/var/backups/composteira
DIAS=14
ARQUIVO="$DESTINO/db_composteira_$(date +%F_%H%M).sql.gz"

mkdir -p "$DESTINO"
mysqldump --single-transaction --routines --triggers --databases db_composteira | gzip > "$ARQUIVO"
find "$DESTINO" -name 'db_composteira_*.sql.gz' -mtime +"$DIAS" -delete

echo "$(date -Is) backup salvo em $ARQUIVO ($(du -h "$ARQUIVO" | cut -f1))"
