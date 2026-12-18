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

## Ripartire da un contesto vuoto (team frontend)
- Prima di lavorare leggi: TODOLIST.txt e "Hackaton Punti di interesse.txt" alla radice (richieste del team dopo ogni prova della demo, non sono in git), docs/stato-frontend.md (fatto, in corso con i prossimi passi, come verificare) e le ultime voci di docs/log/decisioni.md.
- Due giochi sullo stesso motore: sviluppatore `/play/demo?mock`, elettricista `/play/demo-elettricista?mock`. Senza `?mock` si usa il server vero.
- Interfacce interne tra le parti del frontend: web/src/game/contracts.ts.
- Gioco dell'elettricista: sfondo da cantiere, forbici a due dita e stanze a luci spente valgono SOLO per `room.role === "elettricista"` (sviluppatore invariato). Codice in web/src/game/engine/cantiere/: `SiteCorridorBackdrop.tsx` (sfondo pre-gioco e tra stanze, scelto in candidate/OfficeShell.tsx), `ToolsInHand.tsx` (forbici e nastro), `RoomLights.tsx` (luci spente, accese quando tutti gli enigmi della stanza sono risolti, stanza sempre leggibile).
- Mobile: con `pointer: coarse` (game/input/device.ts) si gioca coi controlli touch (candidate/TouchControls.tsx → engine/touchInput.ts → Player.tsx); senza schermo intero (iPhone) la regola dei 30 s usa la visibilità della pagina. Prova in emulazione mobile via CDP (Emulation.setTouchEmulationEnabled, 844×390).
- Modalità VR: telefono nel visore (engine/vr/: stereo + giroscopio, niente WebXR perché iPhone non lo ha) e secondo telefono come joystick su /pad/<codice> via WebSocket `/api/pad` (formato in services/padProtocol.ts; in sviluppo relay in web/vite.config.ts). Pannello enigmi 3D in puzzles/vr/.
- Un lavoro è finito solo dopo la prova nel browser (web/scripts/prova-browser.mjs), non basta che tsc e i test passino.
