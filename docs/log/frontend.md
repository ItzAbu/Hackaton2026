# Storico team frontend

## 2026-12-17 17:02 - capo-frontend
Creato web/ (Vite, React, TS, three, R3F, drei), tipi dal contratto MVP, GameApi con client HTTP e server finto solo in sviluppo (soluzioni di prova escluse dalla build), interfacce interne tra motore/enigmi/telemetria/schermate, stile base. Coda GPT: lint e test.
File: web/package.json, web/vite.config.ts, web/tsconfig.json, web/index.html, web/src/types/api.ts, web/src/services, web/src/game/contracts.ts, web/src/styles/global.css, docs/coda-gpt-frontend.md

## 2026-12-17 17:02 - fe-ui
Routing minimo (/play/:token, rotte aziende opzionali da company/routes.tsx), flusso candidato con stati e ripresa, schermata di consenso con riepilogo dati, istruzioni, segnaposto gioco, schermata finale senza punteggi.
File: web/src/main.tsx, web/src/App.tsx, web/src/candidate, web/src/pages

## 2026-12-17 17:03 - fe-3d
Motore 3D: stanza low-poly 12x12, prop primitive per tipo, camera a clic con interpolazione verso l'oggetto, indicatore enigmi, porta animata, texture opzionali, misura fps. Leggero per portatili senza GPU.
File: web/src/game/engine

## 2026-12-17 17:03 - fe-rooms
PuzzlePanel con componenti per tipo (choice, code-fix, sequence, numeric, match) e telemetria
File: web/src/game/puzzles/index.ts, web/src/game/puzzles/PuzzlePanel.tsx, web/src/game/puzzles/types-components.tsx, web/src/game/puzzles/types.ts

## 2026-12-17 17:04 - fe-telemetria
useTelemetry + TelemetryCore: eventi di docs/dati.md con id e t, coda in sessionStorage, invio ogni 5 s a gruppi di 100 con backoff, flush su pagehide, room_enter, focus, position_sample ogni 2 s, session_meta. Niente prima del consenso.
File: web/src/game/telemetry

## 2026-12-17 17:05 - fe-ui
GameScreen: scena + HUD (timer, enigmi risolti, elenco), apertura enigmi al clic, object_interact, porta che si apre a stanza risolta, fine partita con room_exit, flush e finish.
File: web/src/candidate/GameScreen.tsx

## 2026-12-17 17:05 - capo-frontend
Type-check e build verdi; verificato che il server finto non entri nella build. Aggiornato stato e proposta campi prop in decisioni.md.
File: docs/stato-frontend.md, docs/log/decisioni.md
