#!/usr/bin/env bash
set -euo pipefail

# ============================================
# dev.sh — One-command development bootstrap
# ============================================
# Usage: ./dev.sh [--fresh]
#   --fresh  Wipe volumes and rebuild from scratch

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# --- Color helpers ---
info()  { printf '\033[1;34m[info]\033[0m  %s\n' "$*"; }
ok()    { printf '\033[1;32m[ok]\033[0m    %s\n' "$*"; }
warn()  { printf '\033[1;33m[warn]\033[0m  %s\n' "$*"; }
err()   { printf '\033[1;31m[error]\033[0m %s\n' "$*" >&2; }

# --- Pre-flight checks ---
for cmd in docker; do
  if ! command -v "$cmd" &>/dev/null; then
    err "$cmd is not installed. Please install Docker first."
    exit 1
  fi
done

if ! docker compose version &>/dev/null; then
  err "docker compose plugin is not available. Please install Docker Compose v2."
  exit 1
fi

if ! docker info &>/dev/null 2>&1; then
  err "Docker daemon is not running. Please start Docker first."
  exit 1
fi

# --- Ensure .env exists ---
if [[ ! -f .env ]]; then
  info "No .env found — creating from .env.example..."
  cp .env.example .env
  ok ".env created. Edit it to customize ports/credentials."
fi

# --- Load env for port config ---
set -a
source .env
set +a

# --- Handle --fresh flag ---
if [[ "${1:-}" == "--fresh" ]]; then
  warn "Fresh start requested — removing containers and volumes..."
  docker compose down -v
  info "Clean slate ready."
fi

# --- Build and start ---
info "Building and starting services..."
docker compose up --build -d

# --- Wait for database ---
info "Waiting for database to be ready..."
for i in $(seq 1 30); do
  if docker compose exec -T database pg_isready -U "${DB_USER:-postgres}" &>/dev/null; then
    ok "Database is ready."
    break
  fi
  if [ "$i" -eq 30 ]; then
    err "Database did not become ready in time."
    docker compose logs database
    exit 1
  fi
  sleep 1
done

# --- Run migrations ---
info "Running Prisma migrations..."
docker compose exec -T backend npx prisma migrate deploy
ok "Migrations complete."

# --- Seed if database is empty ---
ROLE_COUNT=$(docker compose exec -T database psql -U "${DB_USER:-postgres}" -d "${DB_NAME:-material_management}" -tAc "SELECT COUNT(*) FROM \"Role\";" 2>/dev/null || echo "0")
if [ "$ROLE_COUNT" -eq 0 ] 2>/dev/null; then
  info "Empty database detected — seeding..."
  docker compose exec -T backend node src/database/seed.js
  ok "Database seeded."
else
  info "Database already has data — skipping seed."
fi

# --- Follow logs ---
echo ""
ok "All services are running!"
echo ""
info "Frontend:  http://localhost:${FRONTEND_PORT:-3000}"
info "Backend:   http://localhost:${API_PORT:-5000}/api-docs"
info "Database:  localhost:${DB_PORT:-5432}"
echo ""
info "Default login: admin / Password123!"
echo ""
info "Streaming logs (Ctrl+C to stop — containers keep running)..."
echo ""
docker compose logs -f
