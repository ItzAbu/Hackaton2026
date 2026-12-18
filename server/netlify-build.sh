#!/bin/sh
# Build su Netlify (dalla radice del repo): sito, server, schema Postgres, tabelle, admin. Come start.sh ma senza avvio.
set -e
if [ -z "$NETLIFY_DATABASE_URL_UNPOOLED" ]; then
  echo "ERRORE: NETLIFY_DATABASE_URL_UNPOOLED mancante. Attiva Netlify DB (vedi docs/deploy-netlify.md)."; exit 1
fi
(cd web && npm ci && npm run build)
cd server
npm ci
node scripts/pg-schema.mjs
npx prisma generate --schema prisma/pg/schema.prisma
# Le modifiche di schema vanno fatte sulla connessione diretta (non pooled)
export DATABASE_URL="$NETLIFY_DATABASE_URL_UNPOOLED"
npx prisma db push --skip-generate --schema prisma/pg/schema.prisma
npx tsx prisma/remove-demo.ts
if [ -n "$ADMIN_EMAIL" ] && [ -n "$ADMIN_PASSWORD" ]; then
  npx tsx prisma/create-admin.ts
fi
