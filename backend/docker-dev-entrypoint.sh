#!/bin/sh
set -e

SCHEMA_FILE="/app/prisma/schema.prisma"
SCHEMA_HASH_FILE="/app/node_modules/.prisma-schema.hash"

if [ ! -f "$SCHEMA_FILE" ]; then
  echo "[backend-dev-entrypoint] Prisma schema not found at $SCHEMA_FILE"
  exit 1
fi

CURRENT_SCHEMA_HASH="$(sha256sum "$SCHEMA_FILE" | awk '{ print $1 }')"
SAVED_SCHEMA_HASH=""

if [ -f "$SCHEMA_HASH_FILE" ]; then
  SAVED_SCHEMA_HASH="$(cat "$SCHEMA_HASH_FILE")"
fi

if [ "$CURRENT_SCHEMA_HASH" != "$SAVED_SCHEMA_HASH" ] || [ ! -d "/app/node_modules/.prisma/client" ]; then
  echo "[backend-dev-entrypoint] Prisma schema drift detected, generating client..."
  npx prisma generate
  mkdir -p /app/node_modules
  echo "$CURRENT_SCHEMA_HASH" > "$SCHEMA_HASH_FILE"
fi

echo "[backend-dev-entrypoint] Applying migrations..."
npx prisma migrate deploy

exec nodemon src/server.js
