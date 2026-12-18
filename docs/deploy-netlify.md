# Pubblicare su Netlify (sito + server)

Sito (web/dist) sulla CDN di Netlify; le `/api/*` vanno alla funzione `server/functions/api.mts`, che usa la stessa app Fastify del server. Database: Netlify DB (Postgres). In locale e nei test resta SQLite.

## Come funziona
- `netlify.toml` (radice) comanda: build `sh server/netlify-build.sh`, publish `web/dist`, funzioni `server/functions`.
- Il build: compila il sito, installa il server, genera `server/prisma/pg/schema.prisma` (copia di `schema.prisma` per Postgres, file ignorato da git), crea il client Prisma, aggiorna le tabelle (`prisma db push`), toglie l'azienda demo, crea l'admin.
- `server/functions/retention.mts` cancella ogni giorno i dati scaduti (180 giorni, docs/dati.md).

## Passi
1. Netlify, progetto > Extensions (o "Database"): attiva **Netlify DB**. Crea le variabili `NETLIFY_DATABASE_URL` e `NETLIFY_DATABASE_URL_UNPOOLED`. Senza la seconda il build si ferma con un messaggio.
2. Progetto > Site configuration > Environment variables, aggiungi:
   - `JWT_SECRET`: almeno 32 caratteri casuali (obbligatoria).
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD` (almeno 12 caratteri): l'amministratore, creato o aggiornato a ogni build.
   - facoltative: `DEMO_COMPANY_EMAIL` (azienda che ospita le partite della pagina /demo; se manca si crea da sola, con password casuale), le variabili della posta se usate.
   - `WEB_URL` non serve: si usa l'indirizzo del sito dato da Netlify (`URL`). Impostala solo con un dominio tuo.
3. Le impostazioni di build nell'interfaccia (base, comando, publish) non contano: vale `netlify.toml`.
4. Pubblica (push sul branch collegato o "Trigger deploy"). Prova: `https://<sito>/api/health` deve rispondere `{"ok":true}`.

## Cosa NON funziona su Netlify
- **Joystick VR**: il WebSocket `/api/pad` non è possibile con le Netlify Functions. Serve un servizio a parte.
- **Limiti di tentativi** (login, registrazione, demo): sono in memoria e valgono per singola istanza della funzione, quindi sono più deboli. Un task separato li porterà nel database.
- La ricerca testuale dell'admin (candidati, aziende) su Postgres distingue maiuscole e minuscole (su SQLite no).
- `netlify dev` in locale: le pagine e l'instradamento delle /api funzionano, ma la funzione si ferma con un errore della CLI (`require()` di `content-disposition`, modulo solo ESM). Il pacchetto di produzione, provato da solo, funziona.
