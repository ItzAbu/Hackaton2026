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
Riscritto il 24/12: prima l'utilità, poi la prova in un minuto, poi la tecnica. I valori tra `<...>` si mettono solo dopo averli misurati.

### Tagline
Paste a job ad, get a 3D skills test you can walk into. Agents read the ad, code builds the plan, a person always decides.

### The problem
Employers can no longer tell applications apart. In [Greenhouse's 2026 survey](https://www.hrdive.com/news/job-candidates-ai-usage-is-obscuring-their-viability-report-finds/875232/) of about 1,350 recruiters and hiring managers, 86% said they changed their hiring process because of fake or AI-generated applications. For hands-on jobs, a CV never said much anyway.

### What it does
SkillEscape lets people show a piece of the job in a 3D room in the browser: an electrician picks the parts, mounts them, pulls the wires and turns on the light; a developer fixes code. Its open agent network turns a job ad into that test:
1. Paste a job ad in the Guide.
2. An agent reads the role, the skills and the time.
3. Code, not the model, picks the rooms that cover the most skills in that time, and lists what the test will not measure.
4. Change the plan, then play the practice rooms as a candidate would. The page shows what it will send and waits for your yes.

### Try it in one minute, no account, no key
Open `<site>/guida`, click the first example, press "Try the game now". Then open `<job board>` and ask it for a test for one of its ads.

### Why an open agentic website
Job boards, training centres and employers already have their own sites and agents. Any of them can ask our network for a plan, after their visitor agrees, with no platform in the middle. Our Guide can ask theirs. We built both directions: the example job board runs the official reference runtime, not ours, and gets the same plan.

### How it uses the specification
- A public, data-only network (`skillescape_guide`, two agents), manifest and links file.
- A runtime written from scratch, with no new dependencies: validation before any model call, delegation, limits on depth, calls and time, a visible trace.
- A read-only MCP server grounded in the live room catalog.
- Consent that shows the exact text before it leaves; under each answer, a line says what left the page. Emails and phone numbers are removed in the browser before sending.
- Writes only after confirmation, with a receipt. The link to the game goes to the page, never to the model.
- Data other sites publish through the official action bridge, read-only and only after consent.
- Site-funded model with spending limits, or the visitor's own key, kept in their browser.

### What we measured
- Stage 1 check: `<PASS on date>`. It also passes, with a warning, when our model budget is used up.
- Our independent runtime loads 278 of the 283 readable networks in the official list (24 December 2026).
- Twenty fixed questions on `<model>`: `<results table>`.
- 25 candidates starting at the same instant: no errors.

### Shared with the community
Probe networks that test a runtime's limits (valid peer, invalid network, cycle, private context, call limit), an example site that calls a partner network, and the interoperability numbers above. `<licence and link>`

### What it does not do
AI never scores a person: fixed rules on the server do, and a person decides. We have no proof yet that the score predicts job performance. Two jobs are ready-made today; the practice rooms are in English and Italian, the full games in Italian. The job board is a demo with made-up companies.

### New since the challenge opened
The project started on 17 December 2026 (decision log in the repository). Everything agentic was built for this challenge.

### Challenges we ran into
Room answers exist only on the server, while agent instructions are public by design: agents see catalog data, never questions or answers. And real networks are messier than the examples: our first runtime refused more than half of the official list.

### What's next
More trades reviewed by people who do them, full games in English, more partner networks.

### Built with
react, typescript, three.js, webxr, vite, node.js, fastify, prisma, sqlite, mcp, json-schema

### Try it
- Site (Stage 1 URL): `<site>/guida`
- Network URL: `<site>/skillescape_guide` (manifest at `<site>/agent-manifest.json`)
- Example job board: `<job board>`

## Copione del video (1 minuto e 50, la tua voce, niente musica protetta né marchi di altri)
| Tempo | Schermo | Cosa dire (in inglese) |
| --- | --- | --- |
| 0:00-0:10 | Stanza 3D buia: quadro montato, filo collegato, leva su, luce accesa | "Every application looks perfect now. So we stopped reading and started watching. This is SkillEscape: people show the job in a 3D room." |
| 0:10-0:22 | Guida in inglese, si incolla l'annuncio | "An employer pastes a job ad. Junior electrician, thirty minutes per candidate." |
| 0:22-0:45 | Passi degli agenti, scheda del piano | "The agents run in my browser. One reads the ad. Then plain code, not the model, picks the rooms that fit, and says what this test will not measure." |
| 0:45-1:00 | Si toglie una stanza, "Try the game now", conferma | "I can change it. When the guide wants to do something real, I see exactly what will be sent, and it waits for me." |
| 1:00-1:20 | Dentro la stanza, un enigma risolto | "Now I am the candidate. The answers stay on our server, and a person always makes the decision." |
| 1:20-1:38 | Northgate Jobs, consenso, piano, clic | "This is a different site, running the official reference runtime. After I agree, it asks our agents and gets the same plan." |
| 1:38-1:50 | Il numero delle reti caricate, poi la home | "Our runtime loads almost every network in the official list. Any site, open to every agent. Don't read about skills. Watch them." |

- Browser vero, sito pubblico, modello vero. Nascondi barra dei preferiti e altre schede; non aprire l'elenco dei fornitori (ha nomi di altre aziende).
- La prima scena si gira nella prima stanza del gioco da elettricista, non nella demo: lì si montano i pezzi.
- Frasi corte e sottotitoli in inglese. Se una parte non è pronta si toglie dal copione: deve essere tutto vero.

## Cosa devi fare tu (in ordine)
1. ~~Unire il branch a `main`~~: fatto il 23/12.
2. Mettere online il sito in **https** (Netlify o Railway, docs/deploy*.md) e impostare `AGENTIC_LLM_BASE_URL`, `AGENTIC_LLM_API_KEY`, `AGENTIC_LLM_MODEL` (per esempio Otari: `https://eu.api.otari.ai/api/v1` se la chiave inizia con `otk_v1_eu_`, altrimenti `https://api.otari.ai/api/v1`; modello `alibaba/qwen3.8-flash`, che fa chiamate a strumenti), poi `AGENTIC_PEER_TRAINING_URL`.
3. Pubblicare il secondo sito (`tools/sito-prova/README.md`).
4. Lanciare il controllo ufficiale sul sito pubblico e controllare che dica `Result: PASS`: `node conformance/check_site.mjs https://<sito>/guida` dalla cartella del repository cognizant-ai-labs/agentic-web (Node 22 e Chrome; su Linux non da root, perché Chrome deve tenere la sandbox).
5. Registrare il video (sotto i 2 minuti, la tua voce, in inglese), caricarlo su YouTube come pubblico.
   Schermate per la galleria (in inglese, dal sito pubblicato con il modello vero, `?lang=en`, finestra 1280×800): 1) la stanza con la luce accesa; 2) il piano dall'annuncio; 3) la conferma prima di giocare; 4) la bacheca Northgate Jobs con il consenso; 5) la tabella delle 20 domande; 6) un errore visibile. Quelle in `schermate/` vengono dalla prova automatica in italiano col modello finto: tienile come prova, non per la galleria.
6. Su Devpost: **Site URL `https://<sito>/guida`**, anche tra i "Try it out links"; testo e schermate da questo file; partecipante unico (vedi la nota in alto su chi ha contribuito). Inviare entro il 9 gennaio e tenere il sito online almeno fino al 18 gennaio.
