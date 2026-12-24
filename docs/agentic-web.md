# SkillEscape come "agent site" (Open Agentic Web Challenge)

Contratto tra i team per la gara Open Agentic Web Challenge (consegna 11/01/2027). Lo cambia solo il cervello.
Specifica di riferimento: [Minimum Viable Specification for a Worldwide Agentic Web, MVP Profile 0.3](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md).
Implementazione di riferimento: [nsDeploy](https://github.com/cognizant-ai-lab/nsdeploy) (Apache-2.0): ne copiamo i **formati** dei file pubblici, non il codice.

## Decisioni (22/12/2026, notte, cervello con via libera dell'utente)
- **Runtime nostro in TypeScript** dentro il sito (`web/src/agentic/`), senza dipendenze nuove: si integra con la grafica, con la CSP e con il login dell'azienda. La conformità si misura sui file pubblici e sui comportamenti, non sulla libreria (spec, §1).
- **File pubblici nel formato di nsDeploy** (manifest, rete, `links.json`): un runtime nsDeploy deve poter caricare la nostra rete e il nostro runtime deve poter caricare reti pubblicate con nsDeploy.
- **Router predefinito neutrale**: il server inoltra richieste in formato OpenAI chat completions (il formato dell'implementazione di riferimento) a un fornitore scelto con variabili d'ambiente. Nessun fornitore e nessuna chiave nel codice: fornitore, modello e spesa li sceglie l'utente. Senza chiave il sito dice chiaramente che il modello non è configurato. `AGENTIC_LLM_BASE_URL=mock` attiva un modello finto, deterministico, solo per sviluppo e test.
- **Grounding via MCP**: il catalogo delle stanze è un server MCP pubblico in sola lettura (`/api/agentic/mcp`), così funziona anche quando un altro sito carica la nostra rete. Le azioni del sito (scritture) restano solo sul nostro sito.
- **Minimalismo (plugin ponytail)**: la soluzione più piccola che funziona per intero; niente opzioni non richieste.
- Escluso: condivisione dei risultati dei candidati con agenti esterni (privacy).

## Indirizzi (ORIGIN = `WEB_URL` del server)
| Cosa | Indirizzo |
| --- | --- |
| URL della rete (identità) | `ORIGIN/skillescape_guide` |
| Manifest | `ORIGIN/agent-manifest.json` |
| Definizione della rete | `ORIGIN/agents/skillescape_guide.network.json` |
| Collegamenti pubblici | `ORIGIN/links.json` |
| MCP pubblico, sola lettura | `ORIGIN/api/agentic/mcp` |
| Router predefinito (chiave del sito) | `ORIGIN/api/agentic/llm/chat/completions` |
| Proxy BYOK (chiave del visitatore) | `ORIGIN/api/agentic/byok/chat/completions` |
| Pagina "Guida" | `ORIGIN/guida` e `ORIGIN/skillescape_guide` |

Secondo la spec (§3.2) la base del sito è il percorso prima del nome della rete: qui la radice, quindi il manifest sta alla radice.

## File pubblici (li genera il server, team backend)
Serviti da Fastify (prima del sito statico) con `ORIGIN` preso da `config.webUrl`. Solo GET, HEAD e OPTIONS. Header:
`Access-Control-Allow-Origin: *`, `Cross-Origin-Resource-Policy: cross-origin`, `Content-Type: application/json; charset=utf-8`, `Cache-Control: public, max-age=300`, nessun cookie.
Su Netlify gli stessi percorsi vanno alla funzione (`server/functions/api.mts`, `config.path`); in sviluppo Vite li inoltra alla 3000.

### `agent-manifest.json`
```json
{
  "brand": "SkillEscape",
  "networks": [{
    "name": "skillescape_guide",
    "front_man": "guide",
    "hocon": "./agents/skillescape_guide.network.json",
    "description": "Guide to SkillEscape, the hiring platform where candidates show their skills in 3D escape rooms. Explains how assessments work and suggests rooms for a job role.",
    "tags": ["skillescape", "hiring", "skills-assessment", "escape-room"],
    "sample_queries": ["Which rooms fit a junior electrician?", "How does a SkillEscape assessment work?", "Quali stanze uso per uno sviluppatore junior?"]
  }],
  "llm_router": { "base_url": "ORIGIN/api/agentic/llm", "model": "<AGENTIC_LLM_MODEL o null>", "available": true, "mock": false, "publisher_funded": true, "byok_router": "ORIGIN/api/agentic/byok" },
  "allowed_peers": [],
  "peer_policy": { "mode": "open", "deny_origins": ["<AGENTIC_DENY_ORIGINS, separati da virgola>"], "note": "Public agent sites are reachable like web pages after user consent; credentials and private context never transfer." },
  "linking": {
    "protocol": "nsdeploy-link/v1",
    "exports": [{ "network": "skillescape_guide", "front_man": "guide", "aliases": ["skillescape_guide", "guide"], "url": "skillescape_guide" }],
    "imports": [],
    "link_updates": { "mode": "browser-local" }
  },
  "deployment": { "mode": "application", "default_inference": true, "byok": true, "public_mcp": "ORIGIN/api/agentic/mcp" },
  "limits": { "max_depth": 4, "max_agent_calls": 24, "max_remote_calls": 6, "max_calls_per_peer": 3, "max_concurrency": 2, "deadline_seconds": 90 }
}
```
`available` è false quando manca la chiave (o vale `mock` se il modello è finto). `publisher_funded` è true quando il sito paga il modello (router configurato, non finto): il controllo di conformità e il runtime di riferimento allora non chiedono una chiave al visitatore. `deny_origins` vuoto se la variabile manca.

### `agents/skillescape_guide.network.json` (JSON, quindi anche HOCON valido)
Due agenti con nome unico, descrizione, istruzioni e input in JSON Schema. Istruzioni in inglese, risposta nella lingua dell'utente.
```json
{
  "metadata": { "description": "SkillEscape guide network", "sample_queries": ["..."], "publisher": "SkillEscape", "spec": "MVP Profile 0.3" },
  "llm_config": { "temperature": 0.2 },
  "max_iterations": 8,
  "max_execution_seconds": 90,
  "tools": [
    {
      "name": "guide",
      "function": {
        "description": "Front agent of SkillEscape: answers questions about skills-based hiring with 3D escape rooms and suggests a room path for a job role.",
        "parameters": { "type": "object", "properties": { "inquiry": { "type": "string", "description": "The user's question or request" } }, "required": ["inquiry"] }
      },
      "instructions": "<vedi sotto>",
      "tools": ["assessment_planner", "<AGENTIC_PEER_TRAINING_URL, solo se impostata>"],
      "allow": { "to_downstream": { "sly_data": [] }, "to_upstream": { "sly_data": [] } }
    },
    {
      "name": "assessment_planner",
      "function": {
        "description": "<dal testo di un annuncio ricava ruolo, competenze, minuti e livello e prepara un piano di stanze; dice anche che cosa la prova non misura>",
        "parameters": { "type": "object", "properties": { "request": { "type": "string" } }, "required": ["request"] }
      },
      "instructions": "<vedi sotto>",
      "tools": [{ "url": "ORIGIN/api/agentic/mcp", "tools": ["plan_assessment"] }]
    }
  ],
  "link_labels": { "<AGENTIC_PEER_TRAINING_URL, solo se impostata>": "Partner agent on another website: suggests training courses for one skill. Send one short question that names the skill, without personal data. It cannot see this conversation." }
}
```
L'enum dei ruoli viene dai ruoli disponibili del catalogo (`isRoleId`), non scritto a mano.

Istruzioni di `guide` (sostanza, il testo esatto lo scrive il backend): sei la guida di SkillEscape; spiega come funziona la valutazione (invito, consenso, stanze 3D di difficoltà crescente, punteggio per competenza calcolato dal server); per suggerire stanze chiama `assessment_planner`, non inventare stanze, livelli o tempi; per corsi di formazione chiama `training_advisor` solo se disponibile e dillo all'utente; il punteggio è un supporto alla decisione e decide una persona; mai soluzioni, mai domande sugli enigmi; non chiedere dati personali dei candidati; rispondi nella lingua dell'utente, breve. Istruzioni di `room_catalog`: usa solo i risultati degli strumenti `list_roles` e `list_rooms`; restituisci elenco con id, titolo, livello, minuti e competenze.

### `links.json`
```json
{ "version": 1, "networks": { "skillescape_guide": { "training_advisor": "<AGENTIC_PEER_TRAINING_URL>" } } }
```
Senza la variabile: `{ "version": 1, "networks": { "skillescape_guide": {} } }` e il runtime chiede l'indirizzo all'utente.

## API del server (team backend), cartella `server/src/agentic/`
Tutte sotto il limite per IP già esistente; mai nei log il contenuto delle richieste né gli header `Authorization`.

### `POST /api/agentic/mcp` (MCP, trasporto "streamable HTTP", solo risposte JSON)
- JSON-RPC 2.0. Metodi: `initialize` (risponde `protocolVersion` uguale a quello chiesto se è `2025-06-18` o `2025-03-26`, altrimenti `2025-06-18`; `capabilities: { tools: {} }`; `serverInfo: { name: "skillescape-rooms", version: "1.0.0" }`), `notifications/initialized` (202 senza corpo), `ping`, `tools/list`, `tools/call`. Metodo ignoto: errore `-32601`; JSON non valido: `-32700`; parametri non validi: `-32602`. Nessuna sessione (`Mcp-Session-Id` non serve). `GET` risponde 405.
- CORS aperto (`*`), anche per la preflight OPTIONS (metodi `POST, OPTIONS`; header `Content-Type, Accept, Mcp-Protocol-Version, Mcp-Session-Id`). Nessuna credenziale. Limite: 120 richieste al minuto per IP (un piano ne usa circa 7).
- Strumenti (con `inputSchema` JSON Schema):
  - `list_roles` `{}` → ruoli disponibili: `[{ id, title, usesLanguages, rooms }]`.
  - `list_rooms` `{ role, max_level? }` → `{ role, title, totalMinutes, rooms: [{ id, level, title, minutes, skills, puzzleCount, practical }] }`, solo stanze standard del catalogo (mai stanze delle aziende, domande, soluzioni, aiuti). Riusare `roomView`/`roleRoomIds`.
  - `plan_assessment` `{ role, skills?, max_minutes? (5-120), max_level? (1-5) }` → `{ rooms, totalMinutes, covered, notCovered, planUrl, practiceMinutes }`, oppure `rooms: []` e `reason`. Le stanze le sceglie il codice, non il modello: prima chi copre più competenze chieste, poi chi usa più minuti, poi il livello più basso. `planUrl` = `ORIGIN/guida?plan=<ruolo>.<id>...`. Ruoli, stanze e competenze hanno anche il nome inglese.
  - Azione della pagina `start_practice` (`write`, senza account): `POST /api/demo` dopo la conferma; il collegamento alla partita va solo alla pagina, mai a ricevuta, traccia o modello.
  - Risultato MCP: `{ content: [{ type: "text", text: JSON.stringify(dati) }], structuredContent: dati }`; errore dello strumento: `isError: true` con testo.

### `POST /api/agentic/llm/chat/completions` (router predefinito)
- Corpo: sottoinsieme di OpenAI chat completions: `messages` (max 60), `tools` (max 32), `tool_choice`, `temperature`, `max_tokens`, `stream`. Corpo max 256 KB. Il server impone `model = AGENTIC_LLM_MODEL` (quello del client si ignora) e `max_tokens ≤ AGENTIC_LLM_MAX_TOKENS` (1024). Con `stream: true` aggiunge `stream_options: { include_usage: true }` e passa gli eventi SSE così come arrivano.
- `content` è solo testo: una stringa, `null` o parti `{ type: "text", text }`. Immagini e altri contenuti: 400 `validation_error`, perché falserebbero la stima dei token. Vale anche per il BYOK. I campi dei messaggi non previsti si scartano.
- Chiave da `AGENTIC_LLM_API_KEY`, inviata solo a `AGENTIC_LLM_BASE_URL`. Timeout 60 s (BYOK: 180 s), risposta intera compresa.
- Limiti: per IP (dalla connessione, oppure dall'header di `CLIENT_IP_HEADER`) 40 al minuto, 400 al giorno e `AGENTIC_LLM_DAILY_TOKENS_PER_IP` token (200.000); in tutto `AGENTIC_LLM_DAILY_REQUESTS` (1000) richieste e `AGENTIC_LLM_DAILY_TOKENS` (1.000.000, da `usage.total_tokens`) al giorno, azzerati a mezzanotte UTC. In memoria (su Netlify valgono per istanza: scriverlo come `shortcut:`).
- Errori nel formato del contratto `{ "error": "codice", "message": "testo" }`: 503 `llm_not_configured`, 429 `rate_limited` / `budget_exhausted` (con `Retry-After`), 400 `validation_error`, 502 `upstream_error` (solo lo stato del fornitore, mai il suo corpo), 504 `upstream_timeout`.
- CORS: solo il nostro sito e le origini esatte di `AGENTIC_ROUTER_ORIGINS` (vuota di base; https, http solo per localhost in sviluppo), senza credenziali, metodi `POST, OPTIONS`, header `Content-Type`. Stessi limiti per tutti. La usa la bacheca d'esempio `tools/bacheca-lavoro/`, un sito su un'altra origine con il runtime ufficiale: legge l'annuncio aperto, chiama `skillescape_guide` dopo il consenso e mostra il `planUrl`.
- Modo finto (`AGENTIC_LLM_BASE_URL=mock`, modello `mock`): se l'ultimo messaggio è dell'utente e ci sono strumenti, chiama lo strumento il cui nome compare nel testo dell'utente, altrimenti il primo; argomenti obbligatori: se il testo è un oggetto JSON con quel campo, quel valore; se il campo ha un `enum`, il valore dell'enum che compare nel testo (senza maiuscole) o il primo; il primo campo stringa senza enum = testo dell'utente; gli altri 1 (aggiornato il 23/12); se l'ultimo messaggio è un risultato di strumento risponde `"[mock] "` + i primi 600 caratteri dei risultati; senza strumenti risponde `"[mock] "` + testo dell'utente. Rispetta `stream`. Serve solo a sviluppo, test e prove senza chiave.

### `POST /api/agentic/byok/chat/completions` (chiave del visitatore)
- Obbligatori `Authorization: Bearer <chiave del visitatore>` e `X-Agentic-Router: <base URL>`; il router deve essere nell'elenco `AGENTIC_BYOK_ROUTERS` (predefinito: `https://eu.api.otari.ai/api/v1` e `https://api.otari.ai/api/v1` (Mozilla Otari, sponsor della gara), `https://api.openai.com/v1`, `https://openrouter.ai/api/v1`, `https://api.groq.com/openai/v1`, `https://generativelanguage.googleapis.com/v1beta/openai`, `https://api.mistral.ai/v1`). Altrimenti 400.
- Inoltra a `<router>/chat/completions` il corpo (stessi limiti di dimensione; il modello lo sceglie il visitatore) e **solo** l'`Authorization` del visitatore: mai la chiave del sito, mai cookie. Nessun limite di spesa (paga il visitatore), 30 richieste al minuto per IP. Nessun redirect seguito. Gli stati 400, 401, 402, 403, 404 e 429 del fornitore si restituiscono uguali; gli altri errori diventano 502 `upstream_error`.

### Configurazione (`server/src/config.ts`, `.env.example`)
`AGENTIC_LLM_BASE_URL`, `AGENTIC_LLM_API_KEY`, `AGENTIC_LLM_MODEL`, `AGENTIC_LLM_MAX_TOKENS`, `AGENTIC_LLM_DAILY_REQUESTS`, `AGENTIC_LLM_DAILY_TOKENS`, `AGENTIC_LLM_DAILY_TOKENS_PER_IP`, `CLIENT_IP_HEADER`, `AGENTIC_ROUTER_ORIGINS`, `AGENTIC_BYOK_ROUTERS`, `AGENTIC_PEER_TRAINING_URL`, `AGENTIC_DENY_ORIGINS`. Nessuna è obbligatoria.

### Sicurezza degli header
La CSP resta uguale tranne `connect-src` e `frame-src`: `'self' https:` (per caricare reti, MCP e ponti di altri siti dal browser); fuori produzione anche `http://localhost:*` e `http://127.0.0.1:*`. Uguale in `server/src/app.ts` e `netlify.toml` (c'è un test che li confronta).

## Runtime nel browser (team frontend), cartella `web/src/agentic/`
Niente React nei moduli del runtime; niente dipendenze nuove. Test vitest accanto ai file.
- **Rete**: tipi e `validateNetwork(json, frontMan)` → elenco di errori. Rifiuta prima di chiamare il modello: JSON non valido, `tools` mancante, nomi doppi o vuoti, riferimenti a agenti mancanti (tranne `link_slots` e URL), front man assente o chiamato da altri, definizioni eseguibili (`class`, codice; `toolbox` è solo il nome di uno strumento del loro sito e non fa rifiutare la rete), schemi `parameters` non oggetto.
- **Manifest e reti esterne**: da un URL di rete ricava base e nome (ultimo segmento), legge `base/agent-manifest.json`, sceglie la rete con nome **identico** (altrimenti errore), risolve `hocon` rispetto alla base, scarica, valida. `fetch` con `credentials: "omit"`. Redirect verso un'altra origine, o rete su un'origine diversa dal manifest = nuova destinazione, nuovo consenso. I segnaposto `{nome}` di `commondefs` si espandono prima della validazione.
- **Ponte di altri siti** (`nsdeploy-actions-v1`): dopo il consenso, solo azioni in lettura dichiarate dal manifest, in un iframe nascosto di un'altra origine; mai scritture, mai per la nostra rete. CSP: `frame-src 'self' https:`.
- **Consenso**: prima di ogni contatto con un'altra origine (manifest, rete, MCP esterno) il runtime chiede all'utente origine e scopo; il sì vale per quell'origine fino a fine sessione della pagina. Rifiuto = errore visibile. Le origini in `peer_policy.deny_origins` del nostro manifest si rifiutano senza contattarle.
- **Modello**: client OpenAI chat completions verso il router attivo: predefinito (`/api/agentic/llm`) oppure BYOK (`/api/agentic/byok` con `X-Agentic-Router` e la chiave del visitatore). Streaming SSE per la risposta finale. Una rete esterna usa sempre il router del sito che la chiama; la chiave BYOK non va mai a siti esterni, in URL, prompt, argomenti, tracce.
- **Ciclo degli agenti**: istruzioni come messaggio di sistema; agenti interni, strumenti MCP, reti esterne e azioni del sito diventano funzioni per il modello; risultati restituiti all'agente che ha chiamato; cronologia limitata (ultimi 20 messaggi per agente). Strumento rifiutato o non disponibile: errore restituito all'agente che chiama (fail closed), mai dato per riuscito.
- **Limiti** (dal nostro manifest, con questi massimi): profondità 4, chiamate di agenti 24, chiamate remote 6 (3 per sito), 2 in parallelo, 90 secondi. Ciclo tra reti (stessa origine e nome già nella catena) = errore. Chiamare più volte lo stesso agente non è un ciclo.
- **Dati privati (`sly_data`)**: oggetto accanto alla conversazione (per noi: `{ companyLoggedIn, page }`, mai token). Non passa a un'altra rete né torna indietro salvo i campi elencati in `allow.to_downstream.sly_data` / `allow.to_upstream.sly_data` dell'agente che chiama. Per noi gli elenchi sono vuoti.
- **Azioni del sito**: registro con nome, scopo, JSON Schema, effetto (`read` | `write`), funzione. Solo la nostra rete le vede (mai le reti esterne). Prima di una `write` il runtime (non il modello) mostra destinazione e argomenti e aspetta la conferma; poi mostra la ricevuta. Timeout o rete caduta dopo l'invio = esito sconosciuto, nessun nuovo tentativo automatico. Azione prevista: `create_game` (`write`, solo con accesso azienda) → `POST /api/company/custom-games` `{ name, role, roomIds }`.
- **Traccia visibile**: router scelto, origini contattate, chiamate di agenti e strumenti, consensi, errori, ricevute. Mai segreti.
- **Moduli (23/12)**: tipi comuni in `web/src/agentic/types.ts` (li cambia il cervello). `validate.ts` (`validateNetwork(def, frontMan): string[]`, `validateArgs(schema, value): string[]`), `engine.ts` (`runNetwork(opts: RunOptions): Promise<string>`, `limitsFromManifest(manifest)`), `consent.ts` (`createConsent`), `peers.ts` (`parseNetworkUrl`, `createPeerLoader`, `loadOwnNetwork`), `mcp.ts` (`createMcpClient`), `llm.ts` (`createLlmClient(choice: RouterChoice)`), `byok.ts` (impostazioni BYOK in localStorage, `BYOK_ROUTERS`), `actions.ts` (`createGameAction`).
- **Regole precise del motore (23/12)**:
  - Memoria: `RunOptions.history` porta le domande e risposte precedenti. Il motore passa le ultime 3 coppie, 1200 caratteri per testo, solo al front man della nostra rete al primo livello: mai agli agenti interni, a reti di altri siti o a una rete esterna scelta come attiva. Vive nella pagina aperta; "Nuova conversazione" la svuota.
  - Un agente chiamato riceve come messaggio utente `JSON.stringify(argomenti)`; il front man al primo livello riceve il testo del visitatore. Argomenti validati con `validateArgs` sullo schema del destinatario; non validi: errore `ACTION_INVALID_ARGS` restituito a chi chiama.
  - Strumenti offerti al modello, nell'ordine di `tools`: agenti interni (schema del loro `function.parameters`, altrimenti `{ inquiry: string }`); link slot con URL in `links` (schema `{ inquiry: string }`, descrizione da `link_labels`; slot senza URL: non offerto); URL di rete esterna (nome = ultimo segmento; "/nome" si risolve rispetto alla base del sito della rete); server MCP (strumenti da `tools/list`, filtrati e ordinati come `tools` del riferimento; server irraggiungibile: strumenti non offerti ed errore nella traccia). Solo il front man della nostra rete riceve anche le azioni del sito disponibili e le reti collegate dal visitatore.
  - Ogni esecuzione di una rete di un'altra origine (anche quella scelta come "Rete attiva") conta una chiamata remota per quell'origine. Una rete esterna si esegue sempre col nostro router: il `llm_router` del suo manifest si ignora.
  - Fail closed (spec §5): un limite superato da una singola chiamata (chiamate di agenti, remote, per sito, anche verso MCP di altre origini, tetto di 48 chiamate di strumenti) non la esegue e torna all'agente che chiama come risultato `{"error":{"code":"BUDGET_EXCEEDED",...}}`, visibile nella traccia; lo stesso per tutti gli altri errori di uno strumento. Fermano tutta la risposta solo: la scadenza (90 s, ferma mentre l'utente legge consenso o conferma), l'annullamento dell'utente, `LLM_NOT_CONFIGURED`, `LLM_ERROR` e i turni esauriti del front man.
  - Sicurezza: sulla nostra origine il client MCP usa solo `/api/agentic/mcp` (una rete esterna non può far partire richieste verso altre rotte del sito); nomi delle funzioni ridotti a `[A-Za-z0-9_-]{1,64}` e unici; parallelismo massimo per tutta la risposta sulle chiamate foglia.
  - Scritture: il runtime genera un `requestId` per ogni scrittura, lo mostra nella conferma con l'indirizzo assoluto, lo invia come `Idempotency-Key` e lo riporta nella ricevuta.
  - Nessun redirect automatico verso altri siti (`redirect: "error"`): un redirect è un errore, l'utente inserisce l'indirizzo finale. Risposte oltre 512 KB: `INVALID_NETWORK`.
- **Codici di errore**: `INVALID_NETWORK`, `NETWORK_NOT_FOUND`, `COMPOSITION_CYCLE`, `COMPOSITION_DEPTH`, `BUDGET_EXCEEDED`, `ORIGIN_DENIED`, `CONSENT_REFUSED`, `CAPABILITY_UNAVAILABLE`, `LLM_NOT_CONFIGURED`, `LLM_ERROR`, `ACTION_INVALID_ARGS`, `ACTION_REJECTED`, `ACTION_UNKNOWN_OUTCOME`.

## Interfaccia (team frontend)
- Pagina `/guida` (anche `/skillescape_guide`) con la veste delle pagine pubbliche: chat, esempi di domande, stato del modello (predefinito, BYOK, finto, non configurato), traccia richiudibile, errori in chiaro con il codice. Avviso fisso: le domande vanno al fornitore del modello; non scrivere dati personali. Vicino al campo, prima della prima domanda, si legge che risponde un'IA e può sbagliare (art. 50 del regolamento europeo sull'IA).
- Collegamento a "Guida" dalla home e dal menu dell'area aziende (il menu è del team backend).
- Finestra di consenso: origine, rete, scopo, "Consenti per questa visita" / "Rifiuta".
- Finestra di conferma per le scritture: per `create_game` la domanda è a parole (nome del gioco, numero di stanze, ruolo) con "Crea il gioco" / "Annulla", poi ricevuta. Azione, metodo e indirizzo, ID richiesta e argomenti stanno sotto "Dettagli tecnici".
- Impostazioni BYOK: router (elenco), modello, chiave (salvata solo in questo browser), "Cancella chiave". La guida funziona anche senza.
- Campo "Collega gli agenti di un altro sito" (URL): carica una rete esterna con consenso e la rende chiamabile dalla guida.
- Scelta "Con chi parli": la guida SkillEscape oppure una rete collegata, a cui si parla direttamente (serve anche alle prove di conformità).

## Secondo sito di prova (team frontend)
`tools/sito-prova/`: file statici di un sito diverso (origine diversa) e `tools/sito-prova.mjs`, server senza dipendenze con CORS aperto (porta 4180; la 4181 serve da origine negata).
Reti: `training_advisor` (due agenti; catalogo di corsi d'esempio scritto nelle istruzioni e segnato "Esempio"), `broken_network` (non valida), `loop_a` e `loop_b` (si chiamano a vicenda: ciclo), `sly_probe` (la traccia mostra quali chiavi di `sly_data` riceve), `chain_1`…`chain_4` (ognuna chiama la successiva: supera le 3 chiamate per sito, `BUDGET_EXCEEDED`). Il suo manifest dichiara un `llm_router` finto (`https://router.invalid/v1`) per provare che si usa il nostro. Porte: 4180 sito di prova, 4181 stessa cosa ma origine negata, 4182 router finto compatibile OpenAI per provare il BYOK; registro delle richieste in `GET /__log` per le prove. Istruzioni per pubblicarlo su GitHub Pages o Netlify (CORS aperto) in `tools/sito-prova/README.md`.

## Prove di conformità (spec §6)
| Prova | Come si mostra |
| --- | --- |
| Rete di due agenti e manifest da un host HTTPS | `GET /agent-manifest.json` e la rete, anche da un'altra origine (CORS) |
| Esecuzione nel browser con il router predefinito; anche BYOK | pagina `/guida`, stato del modello e traccia |
| Agente interno e capacità reale via MCP o azione del sito | `guide` → `assessment_planner` → MCP `plan_assessment`; azioni `start_practice` e `create_game` con conferma |
| Rete esatta da una seconda origine, dopo consenso | `training_advisor` dal secondo sito |
| Chiave del visitatore mai al secondo sito, router non sostituibile | traccia delle richieste; test e2e |
| `sly_data` assente nella rete esterna salvo campi permessi | `sly_probe` |
| Errori visibili: rete non valida, ciclo, limite superato, origine negata | `broken_network`, `loop_a`, limite basso, porta 4181 |

Verifica: test vitest del server e del sito, `web/scripts/prova-agentic.mjs` (Playwright, modello finto, secondo sito sulla 4180) con schermate.

## Dati
Vedi docs/dati.md, "Guida agentica". In breve: le domande vanno al fornitore del modello e non si salvano sul server; la cronologia vive solo nella scheda aperta; la chiave BYOK resta nel browser finché il visitatore non la cancella; agli agenti non arriva nessun dato dei candidati.
