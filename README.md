# SkillEscape

Piattaforma web con cui le aziende valutano i candidati tramite giochi: per ogni ruolo (sviluppatore, elettricista) c'è un'escape room 3D con stanze di difficoltà crescente. L'azienda invita il candidato con un link, il candidato gioca dal browser (PC, telefono o Meta Quest 3), il server calcola il punteggio per competenza e l'azienda lo vede nella sua dashboard.

Dettagli del prodotto in `docs/prodotto.md`, piano in `docs/roadmap.md`.

## Open agentic web (English)

SkillEscape is also an agent site for the Open Agentic Web Challenge: it publishes a data-only agent network and runs it in the visitor's browser.

| What | Where |
| --- | --- |
| Public files: manifest, links, network (CORS open) | `/agent-manifest.json`, `/links.json`, `/agents/skillescape_guide.network.json`; network URL `/skillescape_guide` |
| Agents | `guide` (front agent) and `assessment_planner`, grounded in the live room catalog through a read-only MCP server at `POST /api/agentic/mcp` |
| Browser runtime (validation, delegation, consent, limits, confirmed writes, visible errors) | `web/src/agentic/` |
| Chat UI in English and Italian: page `/guida` and a "Chat with the guide" button on every public page | `web/src/guide/` |
| Server: public files, MCP, default model router with spending limits, BYOK relay | `server/src/agentic/` |
| Second site for interoperability tests (consent, cycles, limits, private context) | `tools/sito-prova/` (README in English) |
| Example job board on another origin that asks our agents for a test, with the official reference runtime (made-up companies) | `tools/bacheca-lavoro/` |

Run it locally with the development setup below and `AGENTIC_LLM_BASE_URL=mock` in `server/.env` (a fake model for tests), then open http://localhost:5173/guida. For a real model set `AGENTIC_LLM_BASE_URL`, `AGENTIC_LLM_API_KEY` and `AGENTIC_LLM_MODEL` (any OpenAI-compatible router, for example Mozilla Otari; see `server/.env.example`).

Checks: `cd web && npm run build && node scripts/prova-agentic.mjs` runs the seven interoperability checks in a browser against the second site (results in `docs/agentic-web/prove.md`); the organizers' Stage 1 check is `node conformance/check_site.mjs <site>/guida` from the cognizant-ai-labs/agentic-web repository. Contract and rules (in Italian): `docs/agentic-web.md`.

## Avvio rapido (sviluppo)

Serve **Node 24** (o almeno 22) con npm.

```bash
# 1. Server (API) - porta 3000
cd server
npm install
cp .env.example .env        # poi cambia JWT_SECRET con una stringa lunga e casuale
npx prisma db push          # crea il database SQLite (server/prisma/dev.db)
npm run db:seed             # dati di prova: azienda demo e un candidato
npm run dev                 # server con riavvio automatico

# 2. Sito (in un secondo terminale) - porta 5173
cd web
npm install
npm run dev
```

Apri http://localhost:5173. In sviluppo Vite inoltra `/api` al server sulla 3000.

| Cosa | Dove |
| --- | --- |
| Accesso unico (azienda, candidato, admin) | http://localhost:5173/login |
| Azienda di prova | `demo@example.com` / `demo-password-123` (cambiabile con `SEED_PASSWORD`) |
| Amministratore | imposta `ADMIN_EMAIL` e `ADMIN_PASSWORD` in `.env`, poi `npm run admin:create` |
| Gioco sviluppatore senza server | http://localhost:5173/play/demo?mock |
| Gioco elettricista senza server | http://localhost:5173/play/demo-elettricista?mock |

Senza `?mock` il gioco usa il server vero. Senza `SMTP_URL` le email (inviti, verifiche) non partono: finiscono nel log del server.

## Avvio "produzione" (un solo processo)

Il server può servire anche il sito già compilato:

```bash
cd web && npm run build                 # crea web/dist
cd ../server
NODE_ENV=production WEB_DIST=../web/dist PORT=3100 npm start
```

Oppure con Docker: `docker build -t skillescape . && docker run -p 3000:3000 -e JWT_SECRET=... skillescape` (vedi `server/start.sh` per `SEED_DEMO`, `SEED_PASSWORD`, `ADMIN_EMAIL`).

### Metterlo online dal proprio PC (temporaneo)

Con il server avviato sulla 3100, scarica [cloudflared](https://github.com/cloudflare/cloudflared/releases) e lancia:

```bash
cloudflared tunnel --no-autoupdate --url http://localhost:3100
```

Stampa un indirizzo `https://...trycloudflare.com`. Funziona solo col PC acceso e cambia a ogni riavvio. Per un indirizzo fisso: `docs/pc-casa.md` (un PC di casa con Docker), `docs/deploy.md` (Railway) o `docs/deploy-netlify.md`.

## Comandi utili

| Cartella | Comando | A cosa serve |
| --- | --- | --- |
| server | `npm test` | test (vitest) |
| server | `npm run typecheck` | controllo dei tipi |
| server | `npm run db:push` | applica `prisma/schema.prisma` al database |
| server | `npm run db:seed` | dati di prova |
| web | `npm test`, `npm run lint`, `npm run build` | test, lint, build |
| web | `npm run dev:lan` | sito in HTTPS sulla rete locale (porta 5180), per provare da telefono e VR |

## Cose da sapere

- **Le soluzioni delle stanze esistono solo sul server.** Il client non le riceve mai e non calcola il punteggio.
- **Dati raccolti:** solo quelli elencati in `docs/dati.md`, con scopo e tempo di conservazione. Il server cancella da solo i dati scaduti (`purgeExpired`): **i test vanno sempre fatti su un database temporaneo**, mai su quello vero.
- **Segreti:** mai nel codice. Stanno in `server/.env`, che git ignora. Anche i database (`*.db`) sono ignorati.
- Il punteggio è solo un supporto alla decisione: la scelta sul candidato resta a una persona (GDPR art. 22). Niente riconoscimento delle emozioni, e in VR non si salvano i movimenti di testa e mani.
- La modalità VR usa WebXR nel browser del Meta Quest 3 (serve HTTPS: in sviluppo `npm run dev:lan`), senza telefoni.
- Su telefono (`pointer: coarse`) si gioca coi controlli touch.

## Struttura

```
server/                 API: Node, Fastify, Prisma, SQLite
  prisma/schema.prisma  modelli: Company, Candidate, Session, RoomState, PuzzleState,
                        Answer, Event, HintUse, CandidateAccount, Review, Admin, ...
  prisma/seed*.ts       dati di prova; create-admin.ts crea l'amministratore
  src/index.ts          avvio; src/app.ts registra plugin e rotte, serve web/dist in produzione
  src/config.ts         legge le variabili d'ambiente
  src/auth/             login unico (POST /api/login), JWT, inviti, candidati, admin
  src/routes/           rotte REST: play (partita), candidates, company-games, portal, demo, ...
  src/rooms/            catalogo delle stanze per ruolo (role-dev, role-elettricista) con soluzioni;
                        public.ts toglie le soluzioni prima di mandarle al client
  src/scoring/          verifica delle risposte e punteggio per competenza
  src/services/         sessione di gioco, tempo, consenso, risultati
  src/telemetry/        eventi di gioco (validazione, limiti) e cancellazione dei dati scaduti
  src/mail/             invio email (o log in sviluppo)

web/                    sito: Vite, React, TypeScript, three.js con @react-three/fiber
  src/App.tsx           rotte del sito
  src/pages/            home, login, roadmap, pagine pubbliche
  src/candidate/        percorso del candidato: consenso, istruzioni, gioco, risultato, touch
  src/game/engine/      motore 3D (scena, giocatore, stanze; cantiere/ per l'elettricista, xr/ per il visore)
  src/game/puzzles/     enigmi e le loro cornici grafiche
  src/game/telemetry/   raccolta degli eventi e invio al server a gruppi
  src/game/contracts.ts interfacce interne tra le parti del frontend
  src/company/          dashboard dell'azienda, area candidato (candidate/) e admin (admin/)
  src/services/         client API (httpApi), versione finta (mock/)

docs/                   contratto API, schema delle stanze, dati, stato dei team, decisioni (log/)
tools/                  log.mjs (storico delle modifiche), genera_asset.mjs (grafiche)
Dockerfile, docker-compose.yml, railway.json, netlify.toml   deploy
```

### Come funziona una partita

1. L'azienda crea un invito dalla dashboard: il candidato riceve un link con un token.
2. Il candidato apre `/play/<token>`, dà il consenso e legge le istruzioni.
3. Il client chiede al server le stanze **senza soluzioni** e le disegna in 3D.
4. Ogni risposta va al server (`/api/play/...`), che la verifica e aggiorna il punteggio. Il client manda anche gli eventi di gioco previsti da `docs/dati.md`.
5. Alla fine l'azienda vede punteggio per competenza, stanza per stanza, e può confrontare i candidati.

Il contratto completo tra sito e server è in `docs/api-contract.md`, il formato delle stanze in `docs/room-schema.md`.

## Come lavora il team

Un cervello (la sessione principale di Claude) coordina due team, frontend e backend, sullo stesso branch: regole in `CLAUDE.md` e `LEGGIMI.md`. Lo stato di ciascuno è in `docs/stato-frontend.md` e `docs/stato-backend.md`.
