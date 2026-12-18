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


### Da confermare (rispondi qui)
- **Errore in "Crea account":** che cosa vedi? Testo sbagliato, scheda graficamente rotta o un messaggio d'errore dopo l'invio? Se non rispondi, lo cerco io nel browser.
- **Dove va lo stile dello screenshot:** proposta: tutte le pagine di accesso (candidato, azienda, admin) e "Crea account". Anche la home (`landing/`)?
- **Schede admin:** tolgo i riquadri grigi che compaiono cambiando scheda o filtro. È questa la "pagina di caricamento"?

### 1. Crea account (be-dashboard, Haiku)
- Riproduco nel browser su `/candidate/register`: scheda, modulo, invio, errori del server.
- Indizi già trovati: le schede sono link con stili da pulsante e `!important` (`candidate.css:81-83`); la registrazione ha un limite di richieste e un "registerWindowGuard" sul server.
- Fatto quando: la registrazione arriva fino alla verifica email, e un errore mostra un messaggio chiaro.

### 2. Schede admin senza caricamento (be-dashboard, Haiku)
- In `admin/useFetch.ts` tengo i dati precedenti mentre arrivano i nuovi: niente più riquadri grigi nelle 6 pagine.
- Solo al primo accesso, senza dati, resta un indicatore discreto (accessibile con `aria-busy`).
- Fatto quando: cambiando scheda o filtro la pagina non lampeggia e non si svuota.

### 3. Grafica minimal (be-dashboard, Haiku)
- Prendo dallo screenshot solo lo stile: sfumatura dal blu notte al tono caldo, profilo di montagne in SVG disegnato da noi, grana leggera.
- Titolo grande centrato e modulo essenziale, con palette e logo SkillEscape. Niente testi, logo o foto di micro1.
- Animazione piccola, solo CSS: montagne o luce che si spostano lentamente. Spenta con "riduci movimento".
- Un solo componente di sfondo, riusato in tutte le pagine scelte. Contrasto dei testi almeno AA.

### 4. Mobile (be-dashboard, Haiku, poi be-qa)
- Screenshot a 360 e 390 px di accesso, registrazione, area aziende (menu, elenco, dettaglio, report) e admin.
- Correggo testi o tabelle che escono dallo schermo, pulsanti sotto i 44 px e campi che fanno zoomare iOS (testo sotto i 16 px).
- Il gioco 3D è del team frontend: controllo solo che si apra.

### 5. Verifica (be-qa, Haiku)
- tsc, lint, test e build di web e server; screenshot desktop e mobile delle pagine toccate.

### 6. Prova da telefono, rete di casa (lo faccio io)
- Build del web, servito dal server Fastify sulla porta 3000 (`WEB_DIST`, già previsto). Un solo indirizzo, senza vite.
- In `server/.env` metto `WEB_URL=http://<IP-del-PC>:3000`, che serve per i link degli inviti e delle email.
- Regola del firewall solo per la rete privata, da togliere dopo la prova. Telefono sulla stessa Wi-Fi.
- Ti do l'indirizzo e il QR. Chiunque sia sulla stessa rete può aprirlo: niente reti pubbliche.

### 7. Chiusura
- Roadmap in `docs/roadmap.md`, log con `tools/log.mjs`, `stato-backend.md`, commit e push.

### Regole di esecuzione
- Un agente alla volta in `web/src/company/` (le parti 1-4 toccano gli stessi file). Brief brevi con file e righe precise.
- Haiku sempre; Sonnet solo se Haiku risponde BLOCCATO.
