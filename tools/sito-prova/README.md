# Agentic web test peer (English)

A second agent site, on another origin, that publishes probe networks as plain files. We built it to test SkillEscape's browser runtime against the MVP profile of the open agentic web specification, and we share it so other runtime authors can test theirs. The courses in `training_advisor` are made up, examples only.

| Network | What it probes | What a conforming runtime does |
| --- | --- | --- |
| `training_advisor` | Loading a peer network by exact name, after consent | Asks the visitor before the first contact with this origin, loads only the network with exactly this name, runs it with the caller's own router (the manifest declares a fake router, `https://router.invalid/v1`, that must never be called) |
| `broken_network` | Validation before any model call | Rejects it as invalid (SkillEscape: `INVALID_NETWORK`) and makes no model request |
| `loop_a`, `loop_b` | Composition cycles | Stops the cycle (SkillEscape: `COMPOSITION_CYCLE`) |
| `sly_probe` | Private context across origins | Passes no `sly_data` field unless the caller's network allows it explicitly; the probe reports which keys it received |
| `chain_1` ... `chain_4` | Per-peer call limits | Each calls the next; a runtime with a limit of 3 calls per origin stops at the fourth (SkillEscape: `BUDGET_EXCEEDED`) |

These networks check what a runtime must refuse. For what it must accept, we ran SkillEscape's engine, a second and independent implementation of the profile, on the networks in the official public list: on 24 December 2026 it loaded 278 networks out of the 283 we could read. The other 5 name an agent that their network does not declare. This counts networks loaded and validated, not conversations held.

For a whole site that calls ours with the official runtime, see `tools/bacheca-lavoro/`.

Run it locally (Node 22, no dependencies): `node tools/sito-prova.mjs`
- `http://localhost:4180`: the test peer.
- `http://localhost:4181`: the same files on another origin, to test deny lists (`ORIGIN_DENIED`).
- `http://localhost:4182/v1`: a fake OpenAI-compatible router, to test bring-your-own-key flows without real keys.
- `GET /__log` on any port lists the requests received, headers included, so you can check that keys and private context never reach the peer; `DELETE /__log` clears it. Use fake keys only. The server listens on 127.0.0.1 only; ports change with `PEER_PORT`, `DENIED_PORT`, `ROUTER_PORT`.

To publish it, upload this folder (without the local server) to any static host with open CORS: GitHub Pages (add an empty `.nojekyll`) or Netlify (the `_headers` file opens CORS). The network URL is then `<base>/training_advisor`, where `<base>` holds `agent-manifest.json`.

---

# Sito di prova

Un secondo sito, su un'altra origine, che pubblica reti di agenti come semplici file. Serve a provare le regole di conformità di `docs/agentic-web.md`. I corsi elencati sono inventati, solo esempi.

## Contenuto
- `agent-manifest.json`: elenco delle reti. Dichiara un router finto (`https://router.invalid/v1`): chi chiama deve usare il proprio.
- `links.json`, `_headers` (CORS per Netlify).
- `agents/`:
  - `training_advisor`: due agenti, catalogo di corsi d'esempio (consenso, nome identico).
  - `broken_network`: non valida apposta.
  - `loop_a`, `loop_b`: si chiamano a vicenda (ciclo).
  - `sly_probe`: la traccia mostra quali chiavi di `sly_data` riceve.
  - `chain_1` ... `chain_4`: supera le 3 chiamate per sito.

## In locale
    node tools/sito-prova.mjs

- `http://localhost:4180`: il sito di prova.
- `http://localhost:4181`: stesso contenuto, da mettere in `AGENTIC_DENY_ORIGINS` (origine negata).
- `http://localhost:4182/v1`: router finto compatibile OpenAI, per provare il BYOK (va aggiunto ad `AGENTIC_BYOK_ROUTERS`).
- `GET /__log` (su una porta qualsiasi) mostra le richieste ricevute, header compresi; `DELETE /__log` svuota. Usare solo chiavi finte.

Le porte si cambiano con `PEER_PORT`, `DENIED_PORT`, `ROUTER_PORT`. Il server ascolta solo su 127.0.0.1.

## Pubblicazione
Si pubblica il contenuto di questa cartella (senza il server, quindi senza router finto né registro).
- GitHub Pages: copiare i file in un repository, aggiungere un file vuoto `.nojekyll`, attivare Pages. CORS è già aperto.
- Netlify: trascinare la cartella su Netlify (Deploy manuale). `_headers` apre il CORS.

Poi impostare `AGENTIC_PEER_TRAINING_URL=<base>/training_advisor`, dove `<base>` è l'indirizzo in cui si trova `agent-manifest.json`.
