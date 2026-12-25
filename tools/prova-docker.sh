#!/bin/sh
# Prova del pacchetto Docker (docker-compose.yml), lanciata da GitHub Actions su una macchina usa e getta. Serve jq.
# Non lanciarla dove c'è già il sito: usa lo stesso volume e riscrive .env.
set -eu
cd "$(dirname "$0")/.."
[ -e .env ] && { echo "C'è già un .env: mi fermo"; exit 1; }
S=http://127.0.0.1:3000
PASS=$(openssl rand -hex 12)
sed -e "s/^JWT_SECRET=.*/JWT_SECRET=$(openssl rand -hex 32)/" -e "s/^ADMIN_EMAIL=.*/ADMIN_EMAIL=admin@example.com/" -e "s/^ADMIN_PASSWORD=.*/ADMIN_PASSWORD=$PASS/" .env.example > .env
mkdir -p copie && sudo chown 1000:1000 copie && sudo chmod 700 copie
docker compose up -d --build --wait --wait-timeout 180

post() { curl -sS -X POST -H "Content-Type: application/json" "$@"; }
admin() { post -d "{\"email\":\"admin@example.com\",\"password\":\"$PASS\"}" $S/api/login | jq -re .admin; }
mail() { curl -sSf -H "Authorization: Bearer $(admin)" $S/api/admin/pending-mail; }

echo "Pagina e intestazioni"
curl -sSf -D - -o /dev/null $S/guida | grep -i content-security-policy > /dev/null
curl -sSf $S/ | grep -q "https://skillescape.example.com/og.jpg"
echo "Senza email, il messaggio arriva all'amministratore"
post -d '{"name":"Prova","email":"prova@example.com","password":"password-di-prova"}' $S/api/candidate/register | jq -e '.emailSent == false' > /dev/null
mail | jq -e '.messages | length == 1 and (.[0].text | contains("https://skillescape.example.com/candidate/verify?code="))' > /dev/null
echo "Un IP inventato dal visitatore non aggira i limiti, e non blocca gli altri"
ask() { post -o /dev/null -w "%{http_code}" -H "X-Forwarded-For: $1" -d '{}' $S/api/agentic/llm/chat/completions; }
# Due giri: il minuto può scattare a metà
for i in $(seq 1 45); do last=$(ask "203.0.113.$i, 198.51.100.7"); done
[ "$last" = 429 ]
[ "$(ask 198.51.100.8)" != 429 ]
echo "Copia del database"
sudo sh -c 'ls copie/skillescape-*.db'
echo "Dopo il riavvio i dati ci sono ancora"
docker compose down && docker compose up -d --wait --wait-timeout 180
mail | jq -e '.messages | length == 1' > /dev/null
echo "Il ripristino di una copia funziona (docs/pc-casa.md)"
docker compose stop
docker compose run --rm --no-deps --user root --cap-add CHOWN --cap-add DAC_OVERRIDE sito sh -c 'cp /copie/skillescape-*.db /data/app.db && rm -f /data/app.db-journal && chown node:node /data/app.db'
docker compose up -d --wait --wait-timeout 180
# La copia è dell'avvio, prima della registrazione di prova: il messaggio non c'è
mail | jq -e '.messages | length == 0' > /dev/null
echo "Tutto a posto"
