#!/bin/bash
#
# Database Restore Script for MMS
# Usage: ./scripts/restore.sh <backup-file.sql>
# Example: ./scripts/restore.sh backups/mms_backup_20250512_020000.sql
#

set -e

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
DB_NAME="${DB_NAME:-material_management}"
DB_USER="${POSTGRES_USER:-mms_user}"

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

# Check arguments
if [ $# -eq 0 ]; then
  log_error "No backup file specified!"
  log_info "Usage: ./scripts/restore.sh <backup-file.sql>"
  log_info "Example: ./scripts/restore.sh backups/mms_backup_20250512_020000.sql"
  echo ""
  log_info "Available backups:"
  ls -lh "$PROJECT_DIR/backups/"*.sql 2>/dev/null || log_warn "No backups found in $PROJECT_DIR/backups/"
  exit 1
fi

BACKUP_FILE="$1"

# Check if file exists
if [ ! -f "$BACKUP_FILE" ]; then
  log_error "Backup file not found: $BACKUP_FILE"
  exit 1
fi

# Check if docker compose is running
if ! docker compose ps | grep -q "database"; then
  log_error "Database container is not running!"
  log_info "Start it with: ./dev.sh"
  exit 1
fi

log_warn "⚠️  This will REPLACE the current database with the backup!"
log_info "Backup file: $BACKUP_FILE"
log_info "File size: $(du -h "$BACKUP_FILE" | cut -f1)"
echo ""
read -p "Are you sure you want to restore? Type 'yes' to confirm: " confirm

if [ "$confirm" != "yes" ]; then
  log_info "Restore cancelled"
  exit 0
fi

log_info "Starting restore..."
echo ""

# Perform restore
if cat "$BACKUP_FILE" | docker compose exec -T database psql -U "$DB_USER" "$DB_NAME"; then
  log_info "✓ Restore successful!"
  echo ""
  
  # Verify restore
  log_info "Verifying restore..."
  MATERIAL_COUNT=$(docker compose exec -T database psql -U "$DB_USER" "$DB_NAME" -t -c "SELECT COUNT(*) FROM \"Material\";")
  USER_COUNT=$(docker compose exec -T database psql -U "$DB_USER" "$DB_NAME" -t -c "SELECT COUNT(*) FROM \"User\";")
  
  log_info "Materials in database: $MATERIAL_COUNT"
  log_info "Users in database: $USER_COUNT"
  echo ""
  
  log_info "Restore completed at: $(date)"
  exit 0
else
  log_error "Restore failed!"
  exit 1
fi
