#!/bin/bash
#
# Database Backup Script for MMS
# Usage: ./scripts/backup.sh [--keep-days N]
# Example: ./scripts/backup.sh --keep-days 30
#

set -e

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
BACKUP_DIR="$PROJECT_DIR/backups"
DB_NAME="${DB_NAME:-material_management}"
DB_USER="${POSTGRES_USER:-mms_user}"
KEEP_DAYS="${1:-30}"  # Keep backups for 30 days by default
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="$BACKUP_DIR/mms_backup_$TIMESTAMP.sql"

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Helper functions
log_info() {
  echo -e "${GREEN}[INFO]${NC} $1"
}

log_warn() {
  echo -e "${YELLOW}[WARN]${NC} $1"
}

log_error() {
  echo -e "${RED}[ERROR]${NC} $1" >&2
}

# Check if docker compose is running
if ! docker compose ps | grep -q "database"; then
  log_error "Database container is not running!"
  log_info "Start it with: ./dev.sh"
  exit 1
fi

# Create backup directory
mkdir -p "$BACKUP_DIR"

log_info "Starting backup..."
log_info "Database: $DB_NAME"
log_info "User: $DB_USER"
log_info "Output: $BACKUP_FILE"
echo ""

# Perform backup
if docker compose exec -T database pg_dump -U "$DB_USER" "$DB_NAME" > "$BACKUP_FILE"; then
  SIZE=$(du -h "$BACKUP_FILE" | cut -f1)
  log_info "✓ Backup successful!"
  log_info "File size: $SIZE"
  echo ""
  
  # Cleanup old backups
  log_info "Cleaning up backups older than $KEEP_DAYS days..."
  OLD_BACKUPS=$(find "$BACKUP_DIR" -name "*.sql" -mtime +$KEEP_DAYS 2>/dev/null | wc -l)
  if [ "$OLD_BACKUPS" -gt 0 ]; then
    find "$BACKUP_DIR" -name "*.sql" -mtime +$KEEP_DAYS -exec rm -v {} \;
    log_info "Deleted $OLD_BACKUPS old backup(s)"
  else
    log_info "No old backups to clean up"
  fi
  echo ""
  
  # Show recent backups
  log_info "Recent backups:"
  ls -lh "$BACKUP_DIR" | tail -5
  echo ""
  
  log_info "Backup complete at: $(date)"
  exit 0
else
  log_error "Backup failed!"
  exit 1
fi
