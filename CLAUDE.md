# Progetto hackathon

Piattaforma web con cui le aziende valutano i candidati tramite giochi: per ogni ruolo c'è un'escape room 3D, con stanze di difficoltà crescente. Dettagli in docs/prodotto.md.

Due team, due computer, una repository, due app separate.

| Team | Branch | Cartelle |
| --- | --- | --- |
| frontend | frontend | web/** (tranne web/src/company/**) |
| backend | backend | server/** e web/src/company/** |

Stack: web = Vite, React, TypeScript, three.js con @react-three/fiber; server = Node, Fastify, Prisma, SQLite.

- Il contratto tra i team è docs/api-contract.md, lo schema delle stanze è docs/room-schema.md. Si cambiano solo su main, se le due persone sono d'accordo.
- Le soluzioni delle stanze esistono solo sul server. Il client non le riceve mai e non calcola il punteggio.
- I dati raccolti dal gioco sono solo quelli di docs/dati.md. Per aggiungerne uno serve l'accordo di entrambi, con scopo e conservazione scritti lì.
- Chi si blocca non inventa: risponde BLOCCATO. Il capo team fa salire il task di livello: GPT o Haiku, poi Sonnet, poi `esperto` (Opus), poi voi due.
- Ogni team scrive solo il proprio docs/stato-<team>.md.
- File comuni (configurazioni alla radice): li modifica una persona alla volta, avvisando l'altra.
- Le grafiche raster si generano sul Mac con tools/genera_asset.mjs e docs/assets.json, mai con segnaposto o immagini prese dal web. Icone e loghi restano SVG.
- Ogni modifica va registrata nello storico con tools/log.mjs. Le decisioni comuni vanno in docs/log/decisioni.md.

## Piano backend in corso (18/12)

### Piano: fix /admin, pagine Giochi, report più precisi

#### 0. Da chiarire prima (domanda per te)
- "Fix dello /admin": quale problema vedi? (login, pagina bianca, numeri sbagliati, una pagina precisa)
- Se non lo specifichi parto dalla diagnosi del punto 1

#### 1. Fix /admin (diagnosi poi correzione)
- be-qa: avvia il server, prova login admin e tutte le API /api/admin/* (status e JSON)
- Controllo mirato su admin/stats.ts e admin/candidates.ts: sono stati toccati dal cambio di ruolo (sessioni "legacy" ricalcolate)
- be-dashboard: prova delle pagine web/src/company/admin/* (Panoramica, Aziende, Candidati, Richieste, Recensioni, Guadagni)
- Correzione con be-core (server) o be-dashboard (pagine), solo sui problemi trovati
- Sistemo anche il test edge.test.ts (429 invece di 401) se è un problema reale e non un effetto dei test

#### 2. Pagine Giochi (/company/games e dettaglio)
- I dati del catalogo arrivano dal server invece che da web/src/company/catalog.ts: stanze, tempi, numero di enigmi e competenze presi da server/src/rooms, senza soluzioni
- Nuovo endpoint aziende GET /api/company/games (be-core): solo i dati pubblici
- Pagina elenco: una scheda per gioco (Sviluppatore, Elettricista) con il percorso delle 5 stanze, la durata e le competenze
- Pulsante "Invita a questo gioco" che apre l'invito con il ruolo già scelto
- Dettaglio: stanze con tempo ed enigmi, tipi di prova (pratiche e teoriche per l'elettricista), quanti candidati dell'azienda lo hanno giocato

#### 3. Report più precisi (/company/reports)
- Filtri: gioco (ruolo), stato, periodo
- Per ogni gioco: punteggio medio per competenza, per stanza e tasso di completamento delle stanze
- Confronto tra candidati dello stesso gioco (mai tra giochi diversi)
- CSV con il ruolo e i risultati per stanza; si aggiorna csv.test.ts
- Dati calcolati dal server con un endpoint aggregato; niente dati che non sono in docs/dati.md

#### Ordine e operatori
- Prima il punto 1 (be-qa, poi la correzione), in parallelo con be-core sugli endpoint dei punti 2 e 3
- Poi be-dashboard sulle pagine Giochi e Report
- Alla fine be-qa, log, stato-backend, commit e push
- Il contratto delle API aziende non è in api-contract.md, quindi non serve passare da main
