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
