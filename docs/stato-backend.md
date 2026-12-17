# Stato team backend

## Fatto
- Contratto MVP (`docs/api-contract.md`, `docs/room-schema.md`) confermato e su main.
- server/: Fastify 5, Prisma 6 (SQLite), zod, vitest. Avvio: `cd server`, `npm install`, copiare `.env.example` in `.env`, `npx prisma db push`, `npm run db:seed`, `npm run dev` (porta 3000).
- Database: aziende, candidati (nome ed email separati), sessioni pseudonime, stato enigmi, risposte senza contenuto, eventi.
- Accesso aziende: register, login, me (JWT 12 ore), rate limit senza IP.
- Stanza `dev-1` con 5 enigmi, soluzioni e punteggio solo sul server.
- Eventi in batch e dettaglio candidato (punteggio, enigmi, metriche, timeline aggregata con risposte e aiuti dal server); dopo la cancellazione il link risponde 410.
- Flusso candidato: play, consent, start (con ripresa), stanza, answers, hint, finish. Tempo limite controllato dal server.
- Aziende: crea, elenca, cancella candidati.
- Telemetria: validazione degli eventi di docs/dati.md, statistiche per enigma, metriche, timeline aggregata, cancellazione automatica a 180 giorni.
- Dati demo: `npm run db:seed` crea "Demo Srl" (demo@example.com) e un candidato con link d'invito stampato a console.

## In corso
- Test aggiuntivi in coda GPT (G01, G02).
- Pagina admin in web/src/company/ (in attesa di web/, vedi sotto).

## Richieste all'altro team
- **web/ non esiste ancora.** Per la pagina admin ci serve lo scheletro Vite + React + TypeScript e un router. Proposta: react-router; voi registrate le rotte esportate da `web/src/company/routes.tsx` sotto `/company/*`. Diteci se usate un altro router.
- Il server gira su `http://localhost:3000`; CORS accetta `http://localhost:5173`. Proxy Vite consigliato: `/api` → `http://localhost:3000`.
- Le risposte del candidato non contengono mai soluzioni, aiuti non richiesti o punteggio: il riepilogo finale ha solo enigmi risolti e messaggio.
- Eventi: al massimo 100 per chiamata e 2 chiamate al secondo per token; vanno inviati solo dopo `start`, con `t` in ms dall'avvio.
