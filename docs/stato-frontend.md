# Stato team frontend

## Fatto
- web/ creato: Vite + React 19 + TypeScript + three.js con @react-three/fiber e drei. `npm run dev` (porta 5173, proxy `/api` → localhost:3000), `npm run build`.
- Tipi dal contratto MVP (web/src/types/api.ts) e GameApi con client HTTP (web/src/services/). Server finto solo in sviluppo: `/play/demo?mock`. Le soluzioni di prova non entrano nella build (verificato).
- Flusso candidato: link `/play/:token` → informativa e consenso → istruzioni → gioco → schermata finale (enigmi risolti e durata, nessun punteggio). Ripresa dopo ricaricamento.
- Stanza 3D `dev-1` in stile pixel, ambientata in un ufficio anni '90 (scelte del team in "Hackaton Punti di interesse.txt"), camera a clic (vista d'insieme / zoom sull'oggetto), oggetti cliccabili, indicatori degli enigmi, porta che si apre a stanza risolta.
- Cursore: mano pixel-art con l'indice puntato, si illumina sugli oggetti cliccabili.
- Enigmi 2D sopra la scena per choice, code-fix, sequence, numeric, match.
- Telemetria: tutti e solo gli eventi di docs/dati.md, invio a gruppi ogni 5 s con nuovi tentativi, coda salvata in sessionStorage, nulla prima del consenso.

## In corso
- Coda GPT: lint, test del server finto, del client HTTP e della telemetria.
- Non ancora provato a mano nel browser fino in fondo.
- Texture: tunnel verso il Mac non aperto; la stanza usa colori e motivi generati da codice finché non si generano `muro-ufficio`, `pavimento-ufficio`, `soffitto-ufficio` (stile aggiornato in docs/assets.json).
- Lint: 6 errori react-hooks in GameScreen, PuzzlePanel e telemetria (non bloccano la build).

## Richieste all'altro team
- **Campi facoltativi delle prop** (proposta in docs/log/decisioni.md): `rotationY` (radianti) e `label` (nome mostrato al passaggio del mouse). Il motore funziona anche senza.
- **Tipi di prop** (ora disegnati come mobili d'ufficio) riconosciuti dal motore: `terminal`, `door`, `whiteboard`, `server-rack`, `log-monitor`, `desk`, `cabinet`, `plant` (altri tipi diventano un cubo). Stanza 12x12, x e z tra -6 e 6, porta sulla parete z = -6. Esempio completo di disposizione: web/src/services/mock/mockRoom.ts.
- **Dashboard aziende:** App.tsx carica `web/src/company/routes.tsx` se esiste; deve esportare un componente React (`default` o `CompanyRoutes`) che gestisce le rotte diverse da `/play/...`.
- Il server in sviluppo sulla porta 3000; `inviteUrl` su `http://localhost:5173/play/<token>`.
