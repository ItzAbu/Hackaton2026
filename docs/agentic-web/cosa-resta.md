# Open Agentic Web Challenge: cosa resta da fare (23/12/2026)

Consegna su Devpost entro l'**11 gennaio 2027 alle 17:00** (ora italiana); meglio entro il 9. La giuria lavora fino al 18 gennaio: il sito deve restare online almeno fino ad allora. Testi in inglese e copione del video: [devpost.md](devpost.md).

## Già fatto (su `main` dal 23/12)
- La rete pubblica `skillescape_guide` (agenti `guide` e `room_catalog`), MCP in sola lettura, router del modello con limiti di spesa, BYOK, runtime nel browser, pagina `/guida` e pulsante "Chat con la guida" su ogni pagina pubblica, guida in inglese e italiano.
- Sito rifatto (23/12): home con una stanza vera a tutto schermo e un enigma giocabile, logo nuovo, pagine pubbliche in inglese e italiano, guida con le stanze disegnate sulla linea e la ricevuta a parole. Scelte in [docs/design.md](../design.md).
- Controllo ufficiale della giuria: PASS con la home, con l'URL della rete e con `/guida` ([controllo-ufficiale.txt](controllo-ufficiale.txt)). Prova nel browser 7 su 7 ([prove.md](prove.md)). Rifatti dopo il nuovo aspetto del sito, con lo stesso esito. Test: web 481/481, server 857/857.

## Da fare per la consegna, in ordine
1. ~~Unire il branch a `main`~~: fatto il 23/12, su richiesta dell'utente.
2. **Mettere online il sito su HTTPS** (server Node con il sito compilato, per esempio col Dockerfile). Variabili d'ambiente del server (in `server/.env` o nelle impostazioni dell'hosting):
   - `WEB_URL=https://<sito>`: obbligatoria. Il manifest la usa per l'indirizzo dell'MCP: se resta `localhost` la rete punta al posto sbagliato.
   - `JWT_SECRET` lunga e casuale, come per il resto dell'app.
   - Modello: `AGENTIC_LLM_BASE_URL`, `AGENTIC_LLM_API_KEY`, `AGENTIC_LLM_MODEL`. Con Otari: `https://eu.api.otari.ai/api/v1` se la chiave inizia con `otk_v1_eu_`, altrimenti `https://api.otari.ai/api/v1`; modello `alibaba/qwen3.8-flash`. Facoltativi i limiti `AGENTIC_LLM_MAX_TOKENS`, `AGENTIC_LLM_DAILY_REQUESTS` e `AGENTIC_LLM_DAILY_TOKENS`: decidete voi quanto spendere.
   - Mai `AGENTIC_LLM_BASE_URL=mock` online: è il modello finto dei test.
3. **Pubblicare il sito di prova** (`tools/sito-prova/`, istruzioni nel suo README) su un hosting statico, poi `AGENTIC_PEER_TRAINING_URL=<base>/training_advisor` sul server.
4. **Controllo ufficiale sul sito pubblico**: dalla cartella del repository cognizant-ai-labs/agentic-web, `node conformance/check_site.mjs https://<sito>/guida` (Node 22 e Chrome; su Linux non da root). Deve dire `Result: PASS`; online l'avviso S2 (http) sparisce.
5. **Schermate in inglese per la galleria**, dal sito pubblico con il modello vero (`?lang=en`, 1280×800): la home col pulsante, la risposta sull'elettricista con la traccia, la conferma di create_game, la ricevuta, il consenso per `training_advisor`, un errore visibile.
6. **Video sotto i 2 minuti**, con la tua voce in inglese, pubblico su YouTube. Niente musica protetta né marchi di altri: nelle impostazioni BYOK non aprire l'elenco dei router. Copione in [devpost.md](devpost.md).
7. **Consegna su Devpost**: Site URL `https://<sito>/guida`, ripetuto tra i "Try it out links" insieme all'URL della rete. Testi da [devpost.md](devpost.md), dove vanno sostituiti i segnaposto `<URL del sito>` e `<URL del secondo sito>`. Partecipante unico; prima dell'invio va chiarito il contributo dell'altra persona presente nella storia del repository (nota in devpost.md).

## Decisioni che spettano a voi
- **Preferenza di lingua in [docs/dati.md](../dati.md)**: la riga è stata aggiunta, la scelta resta solo nel browser e non va mai al server. Per le regole del progetto serve l'accordo di entrambi: se non va bene, si toglie e la guida usa solo la lingua del browser.
- **Sito di prova come repository pubblico** (per esempio con licenza MIT), per presentarlo come strumento per la comunità: facoltativo.
- **Quanto spendere per il modello del sito**, cioè i limiti giornalieri del punto 2.

## Limiti noti (scritti anche nella pagina o nei documenti)
- La guida non ricorda le domande precedenti: ogni domanda è a sé.
- Il gioco e le aree con accesso sono solo in italiano; home, guida e pagine pubbliche sono in inglese e italiano, e la versione inglese lo dice.
- I limiti di spesa del server valgono per singola istanza: con più istanze si moltiplicano.
- Col modello finto le risposte sono JSON grezzo, quindi le schermate per Devpost vanno fatte col modello vero.
- L'avviso P4 del controllo ufficiale resta: il controllo conta come scrittura ogni chiamata MCP, anche le letture.

## Migliorie facoltative, se avanza tempo
- Gioco di prova in inglese: è la prima cosa che la giuria apre dalla home.
- Memoria della conversazione nella guida, per le domande di seguito.

## Note per chi riprende il lavoro
- Ambiente cloud "Hackaton2026" (creato il 23/12): consente `cognizant-agenticweb.devpost.com` per leggere il regolamento e ha uno script di setup (`npm ci` in server e web, `prisma generate`). Lo script non è ancora provato: controllarlo al primo avvio di una nuova sessione.
- Comandi:
  - prova nel browser: `cd web && npm run build && node scripts/prova-agentic.mjs` (su Windows usa Edge; se playwright non è installato in globale, `PLAYWRIGHT_PATH=<cartella di playwright-core>`);
  - test del server: `cd server && npx vitest run`, sempre con `DATABASE_URL` su un database temporaneo, perché purgeExpired cancella dati;
  - controllo ufficiale in locale: [prove.md](prove.md).
- Decisioni del 23/12: [docs/log/decisioni.md](../log/decisioni.md); memoria di ruflo, namespace `cervello`.
