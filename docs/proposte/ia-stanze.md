# Creare stanze con l'IA: JSON con schema e modello su Azure

Decisioni dell'utente (24/12/2026): il modello è GPT-5 mini su Azure OpenAI; l'IA restituisce un JSON e la stanza si forma da quello. Formato deciso dal cervello.

## Perché uno schema
Oggi il modello scrive il JSON a mano libera, guidato solo dal testo. Con **Structured Outputs** (`response_format: { type: "json_schema", json_schema: { name, strict: true, schema } }`) il fornitore garantisce la forma: campi, tipi e valori ammessi. Restano da controllare lunghezze, numeri e senso: li controlla il codice, come adesso.

Limiti su Azure ([documentazione](https://learn.microsoft.com/en-us/azure/foundry/openai/how-to/structured-outputs)): 100 proprietà in tutto, 5 livelli, tutti i campi in `required` (il facoltativo è `["string","null"]`), `additionalProperties: false`, radice mai `anyOf`; `minLength`, `maxLength`, `minimum`, `maximum`, `minItems`, `maxItems`, `pattern` non si possono usare: vanno scritti nelle istruzioni e controllati dopo.

## Il modello scrive i contenuti, il codice monta la stanza
- Una richiesta per stanza: risposta breve, errore limitato a una stanza, avanzamento visibile.
- Lo schema elenca come `enum` solo ciò che esiste: ambienti, tipi di attività, competenze, unità.
- **Punto e arredo non li sceglie più il modello**: li sceglie il codice tra quelli liberi che accettano quel tipo.
- Quattro forme di attività con `anyOf`: coppie (`ledger`, `wiring`), opzioni con quella giusta (`panel`, `documents`, `choice`), numero (`calculator`, `multimeter`), passaggi (`procedure`).
- La risposta giusta è sempre esplicita e il modello scrive prima `check`: una frase che dice perché è giusta (nei calcoli, il conto). Si mostra all'azienda in revisione, mai al candidato.
- Resta una bozza: l'azienda rilegge, conferma e pubblica.
- Se il fornitore non accetta lo schema (400), si riprova una volta senza, con la lettura tollerante che c'è già. Rifiuto (`refusal`) e risposta troncata (`finish_reason: "length"`) hanno messaggi propri.

## Configurazione per Azure (server)
| Variabile | Valore |
| --- | --- |
| `AGENTIC_LLM_BASE_URL` | `https://<risorsa>.openai.azure.com/openai/v1` |
| `AGENTIC_LLM_API_KEY` | la chiave della risorsa, solo nell'ambiente del server |
| `AGENTIC_LLM_MODEL` | il **nome del deployment**, non del modello |
| `AGENTIC_LLM_REASONING` | nuova: `minimal`, `low`, `medium` o `high`; vuota per i modelli senza ragionamento |
| `AGENTIC_LLM_REASONING_ROOMS` | come sopra, solo per le stanze; vuota = `low`. Per la guida si consiglia `minimal` |

- Host Azure (`*.openai.azure.com`, `*.services.ai.azure.com`): la chiave va nell'header `api-key`; per gli altri resta `Authorization: Bearer`.
- Con `AGENTIC_LLM_REASONING` impostata: `max_completion_tokens` al posto di `max_tokens`, `reasoning_effort`, e niente `temperature` (e simili), che il modello rifiuta. Il limite di token comprende il ragionamento: va alzato.
- Structured Outputs non convive con le chiamate di strumenti in parallelo: con entrambi, `parallel_tool_calls: false`.
- GPT-5 mini su Azure si ritira il 13/07/2027 ([calendario](https://learn.microsoft.com/en-us/azure/foundry/openai/concepts/model-retirement-schedule)). Su OpenAI diretto è già spento dall'11/12/2026.

## Dati
Al fornitore va solo il testo dell'azienda (ruolo, competenze, attività da riscrivere). Mai dati dei candidati. Niente si salva nei log.
