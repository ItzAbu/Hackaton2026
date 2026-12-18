# Mettere online il sito (Railway)

Risultato: un indirizzo pubblico `https://<nome>.up.railway.app`, raggiungibile da qualsiasi dispositivo e rete. A ogni push su `main` Railway ricompila e rimette online da solo (1-3 minuti).

Come funziona: il `Dockerfile` alla radice compila `web/` e avvia `server/`, che serve sia il sito sia le API `/api` dallo stesso indirizzo. Il database SQLite sta su un volume persistente, quindi non si perde tra un aggiornamento e l'altro.

## Una volta sola (dal browser)

1. Vai su https://railway.com e accedi con GitHub.
2. **New Project → Deploy from GitHub repo** e scegli questa repository. Se non compare, clicca "Configure GitHub App" e dai accesso alla repository.
3. Nel servizio creato, apri **Settings**:
   - **Source → Branch**: `backend` finché il lavoro non è unito su `main`, poi `main`.
   - **Networking → Generate Domain**: crea l'indirizzo pubblico. Copialo.
4. **Volume**: clic destro sul servizio (o `Ctrl+K` → "Volume") → **Add Volume**, mount path `/data`.
5. **Variables** (i segreti stanno solo qui, mai nel codice):

   | Variabile | Valore |
   | --- | --- |
   | `DATABASE_URL` | `file:/data/app.db` |
   | `JWT_SECRET` | una stringa lunga e casuale (es. generata con un password manager) |
   | `WEB_URL` | facoltativa: senza, si usa il dominio generato al punto 3 |
   | `ADMIN_EMAIL` / `ADMIN_PASSWORD` | account amministratore creato o aggiornato a ogni avvio |
   | `RAILWAY_RUN_UID` | `0` (evita "permission denied" sul volume `/data`) |
   | `SEED_DEMO` | `1` solo se volete i dati demo inventati per la presentazione; altrimenti non metterla |
   | `SEED_PASSWORD` | obbligatoria se `SEED_DEMO=1`: password dell'azienda demo `demo@example.com` (non usare quella di sviluppo) |

6. Railway fa il primo deploy. Quando il controllo `/api/health` è verde, apri l'indirizzo: `/company` per l'area aziende, `/play/<token>` per i candidati.

## Ogni giorno

Niente: quando una persona fa il giro di unione su `main` (vedi LEGGIMI.md) e il push, il sito online si aggiorna da solo. Lo stato del deploy e i log sono nella scheda **Deployments** di Railway.

## Attenzione

- In produzione il server **non parte** se `JWT_SECRET` ha meno di 32 caratteri o se manca `WEB_URL`: è voluto.
- Il container gira come utente `node`, non root. Se il provider monta il volume `/data` di proprietà di root e il log dice "permission denied" sul database, su Railway aggiungi la variabile `RAILWAY_RUN_UID=0`; su altri provider imposta i permessi del disco per l'utente 1000.
- Senza `SEED_DEMO=1` l'azienda demo (`demo@example.com`) viene cancellata all'avvio, così non resta un account con password nota.

- Il sito è **pubblico**: chiunque abbia l'indirizzo può registrare un'azienda. Va bene per la demo; prima di usarlo con candidati veri serve la revisione di sicurezza (docs/todo.md).
- Con `SEED_DEMO=1` i dati demo vengono ricreati a ogni avvio (sono persone e partite inventate). Toglietela dopo la presentazione.
- Se un deploy fallisce, il sito resta alla versione precedente: guardate i log del build in Railway.

## Prova in locale (facoltativa, serve Docker Desktop avviato)

```
docker build -t escape-hiring .
docker run --rm -p 3000:3000 -e JWT_SECRET=prova-locale-lunga -e DATABASE_URL=file:/tmp/app.db escape-hiring
```
Poi apri http://localhost:3000/company.
