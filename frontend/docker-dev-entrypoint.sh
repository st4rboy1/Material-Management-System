#!/bin/sh
set -e

LOCK_HASH_FILE="/app/node_modules/.package-lock.hash"
LOCK_FILE="/app/package-lock.json"

if [ ! -f "$LOCK_FILE" ]; then
  echo "[frontend-dev-entrypoint] package-lock.json not found, installing dependencies..."
  npm install --force
  exec npx vite --host
fi

CURRENT_HASH="$(sha256sum "$LOCK_FILE" | awk '{ print $1 }')"
SAVED_HASH=""

if [ -f "$LOCK_HASH_FILE" ]; then
  SAVED_HASH="$(cat "$LOCK_HASH_FILE")"
fi

if [ "$CURRENT_HASH" != "$SAVED_HASH" ] || [ ! -d "/app/node_modules/react-konva" ] || [ ! -d "/app/node_modules/konva" ]; then
  echo "[frontend-dev-entrypoint] Dependency drift detected, running npm ci..."
  npm ci --workspace=frontend --force --ignore-scripts
  mkdir -p /app/node_modules
  echo "$CURRENT_HASH" > "$LOCK_HASH_FILE"
fi

exec npx vite --host
