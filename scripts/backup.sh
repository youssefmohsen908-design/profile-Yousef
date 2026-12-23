#!/bin/sh
# Encrypted database backup. Needs DB_* and BACKUP_PASSPHRASE in the environment.
# Restore: openssl enc -d -aes-256-cbc -pbkdf2 -pass env:BACKUP_PASSPHRASE -in FILE | gunzip | mysql -h "$DB_HOST" -u "$DB_USER" -p "$DB_NAME"
set -eu
: "${BACKUP_PASSPHRASE:?}" "${DB_NAME:?}" "${DB_USER:?}" "${DB_PASSWORD:?}"
dir="${BACKUP_DIR:-$HOME/backups}"; mkdir -p "$dir"; umask 077
tmp="$dir/.dump"; trap 'rm -f "$tmp"' EXIT
MYSQL_PWD="$DB_PASSWORD" mysqldump --single-transaction --no-tablespaces -h "${DB_HOST:-127.0.0.1}" -u "$DB_USER" "$DB_NAME" > "$tmp"
day=daily; [ "$(date +%u)" = 7 ] && day=weekly
gzip -c "$tmp" | openssl enc -aes-256-cbc -pbkdf2 -salt -pass env:BACKUP_PASSPHRASE -out "$dir/$day-$(date +%F).sql.gz.enc"
find "$dir" -name 'daily-*' -mtime +7 -delete
find "$dir" -name 'weekly-*' -mtime +56 -delete
