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

## Piano backend in corso (18/12, notte)

### Fatto (commit e push su backend)
- Loader in stile al posto di "Caricamento..." (anche in App.tsx e CandidateFlow.tsx, righe del frontend); barra laterale richiudibile; Impostazioni vere (nome, password); roadmap pubblica /roadmap.
- Home rifatta sullo spunto di ../micro1_ai_dark_mode_landing_page.html; stessa veste in tutte le pagine senza accesso.
- Pagina bianca dopo una ricompilazione risolta (server/src/app.ts).
- Test: server 264/264, web 99/99, lint e build ok.

### Da fare: piano in attesa del via dell'utente
1. Home: togliere la sezione "Perché adesso" (con STATS e gli stili inutilizzati).
2. Roadmap dentro la home: linea di avanzamento riempita fino a dove siamo, tappe con stato scritto (Fatto, In corso, Prossimo), verticale su telefono, niente percentuali o date inventate. La voce del menu porta alla sezione; /roadmap resta con la stessa linea.
3. "Crea account": barra di scorrimento accanto alle schede (../errore crea account.png). Causa: .co-tabs ha overflow-x: auto e le schede sporgono di 1 px. Correggere il CSS comune e controllare tutte le schede.
4. Home: "la grafica si ferma e rimane blu". Riprodurre nel browser: se sono sezioni che non compaiono allo scorrimento, correggere; altrimenti portare lo sfondo (aloni, montagne, stacchi) lungo tutta la pagina.
5. Stessa grafica anche in dashboard aziende, area candidato e admin, senza testata grande; restano barra laterale e tabelle. /play è del frontend: non toccarlo.

Verifica: tsc, lint, test, build; screenshot a 1280 e 390 px; link pubblico; poi commit e push.

### Aperto
- Il branch frontend (elettricista, telefono, VR) non è unito in backend: proposta l'unione, l'utente non ha ancora risposto. Conflitti solo in CLAUDE.md e docs/log/decisioni.md. Per la VR manca sul server il relay (POST /api/play/:token/pad, WebSocket /api/pad).
- Eventi di uscita dallo schermo intero: dato nuovo, serve l'accordo di entrambi.
- Favicon mancante in web/index.html (frontend): richiesta in docs/stato-backend.md.
- Prova online: server sulla 3100 con server/prisma/public.db e web/dist, dietro tunnel Cloudflare temporaneo (indirizzo: http://127.0.0.1:20241/quicktunnel).

### Regole di esecuzione
- Grafica (layout, stile): sub-agenti con Opus. Il resto Haiku; Sonnet solo se Haiku si blocca. Controllare attivamente che non siano fermi.
- In parallelo al massimo 2 sub-agenti e solo su file diversi.
- Test del server sempre su un database temporaneo (purgeExpired cancella dati).
