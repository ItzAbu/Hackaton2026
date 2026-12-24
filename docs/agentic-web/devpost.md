# Consegna su Devpost: bozza (Open Agentic Web Challenge)

Bozza preparata dal cervello il 23/12/2026. Da rileggere prima dell'invio: le parti tra `<...>` le completi tu, le righe con [verifica] vanno controllate sul regolamento.

## Cosa chiede la gara (regolamento ufficiale letto il 23/12, cognizant-agenticweb.devpost.com/rules)
- Consegna entro **11 gennaio 2027, 8:00 PST** (17:00 in Italia). Giuria fino al 18 gennaio, vincitori verso il 19.
- **Site URL: metti `https://<sito>/guida`.** La giuria lancia il controllo ufficiale (`conformance/check_site.mjs` del repository cognizant-ai-labs/agentic-web) sulla colonna "Site URL" (riserva: "Try it out links"). Dal 23/12 il controllo passa con tutti e tre gli indirizzi (la home, l'URL della rete, `/guida`), perché su ogni pagina pubblica c'è il pulsante "Chat with the guide" (prove in `controllo-ufficiale.txt`). `/guida` resta il migliore: porta la giuria direttamente nella chat, in inglese se il browser è in inglese.
- Il sito deve avere: il file `.json` della rete, pubblico e conforme; un runtime che la esegue nel browser; un'interfaccia per usarla; facoltativa, un'interfaccia per modello e chiavi; la rete deve agire sul sito (noi: MCP e create_game), facoltativo con altri siti. Pubblico, gratuito e funzionante fino alla fine della giuria.
- Testo di presentazione, almeno una schermata, video **sotto i 2 minuti** su YouTube pubblico: il progetto che gira nel browser e tu che lo spieghi; niente marchi di altri né musica protetta senza permesso. Tutto in inglese (o tradotto).
- Progetto nuovo o aggiornato in modo significativo dopo l'11/11/2026: SkillEscape è nato il 17/12/2026, quindi è nuovo.
- Codice aperto o repository pubblico: **non richiesti**. Se usate software open source vanno rispettate le licenze. Otari è facoltativo.
- Lavoro originale e solo vostro. Partecipa una persona sola (scelta dell'utente, 23/12). Da chiarire prima dell'invio: nella storia del repository ci sono anche commit di un'altra persona e il log parla di due PC. Se quel lavoro resta nel progetto, controllate sul regolamento se va aggiunta al team; nel testo non si scrive mai "fatto da solo". Italia ammessa (esclusi Brasile, Québec, Russia, Crimea, Cuba, Iran, Corea del Nord e paesi sotto sanzioni USA).
- Primo passaggio: conformità (passa o non passa). Secondo: quattro criteri con lo stesso peso: realizzazione tecnica, design ("un prodotto completo, non solo una prova tecnica"), impatto potenziale (anche strumenti condivisi con la comunità), qualità dell'idea.

## Testo in inglese (da incollare su Devpost)

### Tagline
Hiring through play, now open to the agentic web: SkillEscape publishes its own agent network so any browser, and any other agent site, can ask which escape rooms fit a job role.

### Inspiration
SkillEscape lets companies assess candidates with 3D escape rooms built around real job tasks: a developer debugs code in a server room, an electrician wires a panel on a building site. Before using it, a company needs three answers: which rooms fit this role, how long does it take, what does it measure. We wanted those answers to be available to people and to agents, on the open web, without a proprietary platform in the middle.

### What it does
- **SkillEscape is an agent site.** It publishes a public, data-only agent network (`skillescape_guide`) with two agents: `guide`, the front agent, and `assessment_planner`, which turns a job ad into a plan of rooms, grounded in the live room catalog through a public read-only MCP server.
- **The Guide runs in the browser.** The page `/guida` runs the network in JavaScript: it validates the network before any model call, delegates between agents, calls MCP tools and streams the answer, with a visible trace of every step.
- **One click from any page.** A "Chat with the guide" button on every public page opens the same chat in place, so a visitor (or the organizers' check) can start from the home page. The guide and all public pages are in English and Italian; the games are in Italian for now.
- **Follow-up questions work.** The guide remembers the last three questions and answers while the page is open, never sends them to other sites, and says clearly that an AI is answering.
- **Answers you can read at a glance.** While the agents work the page shows each step in plain words. When the catalog answers, its rooms are drawn on a line in scale with their minutes, using only the data the tool returned.
- **Pluggable inference.** By default the site's own router answers (key kept on the server, with per-IP and daily spending limits). Visitors can bring their own key (BYOK) for an allowed OpenAI-compatible router, including Mozilla Otari. The key is stored only in their browser (one click deletes it); SkillEscape's server relays it to the chosen router without storing or logging it, and it never goes to partner networks or any other site.
- **Composable with other sites.** With the visitor's consent the guide loads an exact named network from another origin (our demo partner `training_advisor`) and runs it locally with SkillEscape's router. Private context does not cross the boundary unless a field is explicitly allowed.
- **User-owned writes.** A logged-in company can ask the guide to create a game from the suggested rooms. The runtime, not the model, shows the destination and the arguments and waits for confirmation; then it shows the receipt.
- **Safe by default.** Invalid networks, composition cycles, over-budget requests and denied origins stop with visible errors. Room solutions never leave the server, and no candidate data is ever given to agents.

### How we built it
- Existing stack: React, TypeScript, three.js (@react-three/fiber) on the front end; Node, Fastify, Prisma on the server.
- Public artifacts in the format of the nsDeploy reference implementation: `agent-manifest.json`, `agents/skillescape_guide.network.json` (Neuro SAN data model, JSON is valid HOCON), `links.json`, served with CORS.
- A small TypeScript runtime with no new dependencies: network validation, peer loading with consent and exact-name resolution, MCP client, OpenAI-compatible model client with streaming, site actions with confirmation, execution limits (depth, agent calls, remote calls, concurrency, time) and a trace.
- Server: public MCP endpoint (`list_roles`, `list_rooms`), default router with spending limits and a deterministic mock for tests, BYOK forwarding proxy limited to allowed routers.
- A second test site on another origin with valid, invalid, cyclic and private-context probe networks, plus an end-to-end browser test that checks every MVP interoperability item.

### Shared with the community
**Agentic web test peer**: a static second agent site with probe networks for runtime authors: a valid peer loaded by exact name after consent, an invalid network, a composition cycle, a private-context probe that reports which keys it received, and a chain that exceeds a per-origin call limit. Locally it also runs a fake OpenAI-compatible router and a request log, to check that keys and private context never reach the peer. Published at `<URL del secondo sito>`.
[Nota per te: per condividerlo davvero, pubblica il sito di prova e, se volete, la cartella tools/sito-prova come piccolo repository pubblico con licenza MIT: decisione vostra.]

### What's new since the challenge opened
SkillEscape was started on 17 December 2026, after the challenge opened (decision log in the repository). The game and the company area came first; everything agentic was added for this challenge: the published network and manifest, the public MCP catalog, the in-browser runtime and the Guide page, the default router and BYOK, consent-based peer loading, the confirmed write action and the conformance tests.

[Nota per te: la data viene da docs/log/decisioni.md (prima voce: 17/12/2026). Se il regolamento chiede altro (per esempio progetti nati prima di una certa data), controlla e correggi.]

### Challenges we ran into
Keeping one strict rule from the original product, room solutions exist only on the server, while publishing instructions that are public by design. The agents only see public catalog data; scoring stays on the server.

### Accomplishments
- The organizers' own Stage 1 conformance check (`conformance/check_site.mjs`) passes with result PASS from the home page, the network URL and the guide page: no file or page check fails (the page runs the network, a real model request, a grounded capability, partner consent, key handling).
- All seven interoperability checks of the MVP profile pass in an automated end-to-end browser test against a second site on other origins: published network, in-browser execution with the site router, internal agent + MCP + confirmed site action, a cross-origin network after consent, BYOK isolation, private-context isolation, and visible errors (invalid network, cycle, limit, denied origin, missing network, refused consent). Every step has a screenshot.
- 857 server tests and 481 web tests pass; 153 of them cover the agentic part (121 for the browser runtime and the guide, 32 for the server endpoints).
- A security review of our own runtime found eight issues, for example an external network could point an "MCP" tool at another route of our site; all were fixed with tests before submission.
- No new dependencies: the runtime is about 1,400 lines of plain TypeScript on top of the existing stack.

### What's next
More roles (accountant, customer support), more partner networks (training providers, job boards), and model-compatibility declarations in the manifest.

### Built with
react, typescript, three.js, vite, node.js, fastify, prisma, sqlite, mcp, json-schema

### Try it
- Site (Stage 1 URL): `<URL del sito>/guida`
- Network URL: `<URL del sito>/skillescape_guide` (manifest at `<URL del sito>/agent-manifest.json`)
- Partner test site: `<URL del secondo sito>/training_advisor`
- Sample questions: "Which rooms fit a junior electrician?", "How does a SkillEscape assessment work?", "Quali stanze uso per uno sviluppatore junior?"

## Copione del video (sotto i 2 minuti, la tua voce, niente musica protetta né marchi di altri)
| Tempo | Schermo | Cosa dire (in inglese) |
| --- | --- | --- |
| 0:00-0:12 | Home di SkillEscape in inglese (`/?lang=en`): la stanza a tutto schermo, poi l'enigma dei fili che riaccende la luce | "SkillEscape lets companies assess candidates with 3D escape rooms built on real job tasks. Today it is also an open agent site." |
| 0:12-0:25 | `agent-manifest.json` e la rete nel browser | "We publish a data-only agent network: a front agent, the guide, and a room catalog agent grounded through a public MCP server." |
| 0:25-0:50 | Clic su "Chat with the guide" nella home (o /guida?lang=en): domanda sull'elettricista, traccia aperta | "The network runs right here in the browser. It validates the network, the guide delegates to the catalog, the catalog calls MCP, and every step is in the trace." |
| 0:50-1:10 | Consenso e `training_advisor` | "With my consent, the guide loads an exact named network from another site and runs it locally, with our router. No keys and no private context go to that site." |
| 1:10-1:30 | Conferma di `create_game` e ricevuta | "Writes are owned by the user: the runtime shows the destination and arguments, I confirm, and I get a receipt." |
| 1:30-1:45 | Errori: ciclo, rete non valida, origine negata | "Invalid networks, cycles, budgets and denied origins fail closed, with visible errors." |
| 1:45-1:58 | Impostazioni BYOK (senza aprire l'elenco dei router: ha nomi di altre aziende), poi home | "Inference is pluggable: our default router, or your own key, kept in your browser and relayed only to the router you pick. SkillEscape: hiring through play, on the open agentic web." |

## Cosa devi fare tu (in ordine)
1. ~~Unire il branch a `main`~~: fatto il 23/12.
2. Mettere online il sito in **https** (Netlify o Railway, docs/deploy*.md) e impostare `AGENTIC_LLM_BASE_URL`, `AGENTIC_LLM_API_KEY`, `AGENTIC_LLM_MODEL` (per esempio Otari: `https://eu.api.otari.ai/api/v1` se la chiave inizia con `otk_v1_eu_`, altrimenti `https://api.otari.ai/api/v1`; modello `alibaba/qwen3.8-flash`, che fa chiamate a strumenti), poi `AGENTIC_PEER_TRAINING_URL`.
3. Pubblicare il secondo sito (`tools/sito-prova/README.md`).
4. Lanciare il controllo ufficiale sul sito pubblico e controllare che dica `Result: PASS`: `node conformance/check_site.mjs https://<sito>/guida` dalla cartella del repository cognizant-ai-labs/agentic-web (Node 22 e Chrome; su Linux non da root, perché Chrome deve tenere la sandbox).
5. Registrare il video (sotto i 2 minuti, la tua voce, in inglese), caricarlo su YouTube come pubblico.
   Schermate per la galleria (in inglese, dal sito pubblicato con il modello vero, `?lang=en`, finestra 1280×800): 1) la home con il pulsante "Chat with the guide"; 2) la risposta sull'elettricista con la traccia aperta; 3) la conferma di create_game con destinazione e identificativo; 4) la ricevuta; 5) la finestra di consenso per `training_advisor`; 6) un errore visibile (per esempio il ciclo, dal sito di prova). Quelle in `schermate/` vengono dalla prova automatica in italiano col modello finto: tienile come prova, non per la galleria.
6. Su Devpost: **Site URL `https://<sito>/guida`**, anche tra i "Try it out links"; testo e schermate da questo file; partecipante unico (vedi la nota in alto su chi ha contribuito). Inviare entro il 9 gennaio e tenere il sito online almeno fino al 18 gennaio.
