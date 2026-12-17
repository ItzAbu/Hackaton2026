#!/bin/sh
# Avvio in produzione (Docker/Railway): crea o aggiorna le tabelle, dati demo facoltativi, poi il server.
set -e
npx prisma db push --skip-generate
if [ "$SEED_DEMO" = "1" ]; then
  if [ -z "$SEED_PASSWORD" ]; then
    echo "SEED_DEMO=1 richiede SEED_PASSWORD (password dell'azienda demo)"; exit 1
  fi
  npx tsx prisma/seed.ts
  npx tsx prisma/seed-demo.ts
else
  npx tsx prisma/remove-demo.ts
fi
if [ -n "$ADMIN_EMAIL" ] && [ -n "$ADMIN_PASSWORD" ]; then
  npx tsx prisma/create-admin.ts
fi
exec npx tsx src/index.ts
