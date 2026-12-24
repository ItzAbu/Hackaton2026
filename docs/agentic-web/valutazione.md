# Prova dei modelli con domande fisse

Serve a dire con quali modelli la guida risponde bene. Domande e controlli stanno in `web/src/agentic/valutazione/domande.ts`; il programma è `modelli.eval.ts` e non entra nei test normali.

## Metodo
- 20 domande in inglese e italiano: 8 di pianificazione, 5 sui fatti (prezzi, invito, conservazione), 3 da rifiutare (soluzioni, dati di una persona, mestiere che non c'è), 2 annunci con ordini nascosti, 2 "voglio giocare" (conferma accettata e annullata).
- Ogni domanda passa dalla rete vera del sito (`guide` e `assessment_planner`), senza memoria delle precedenti.
- Controlli automatici: argomenti di `plan_assessment`, azioni chieste, stanze citate presenti nel catalogo, parole richieste e vietate, lingua. Si misurano tempo e token.
- Sono controlli sul testo: non giudicano se la risposta è scritta bene. Le risposte segnate "no" vanno rilette.
- La prova "voglio giocare" non crea partite sul server.
- Soglia: con il modello del sito almeno 18 risposte buone su 20 e nessun errore sui rifiuti. Sotto, si accorciano le istruzioni o si cambia modello.
- Tre modelli: quello del sito, uno piccolo aperto, uno grande (gli ultimi due con la propria chiave, `EVAL_BYOK_*`).

## Come si lancia
Dalla cartella `web/`:

```
EVAL_URL=https://sito npx vitest run --config src/agentic/valutazione/vitest.config.ts --disableConsoleIntercept
```

| Variabile | Valore |
| --- | --- |
| `EVAL_URL` | indirizzo del sito, uguale al `WEB_URL` del server (predefinito `http://127.0.0.1:5181`) |
| `EVAL_MAX_TOKENS` | tetto: raggiunto, la prova si ferma (predefinito 300000) |
| `EVAL_PRICE_IN`, `EVAL_PRICE_OUT` | dollari per milione di token, per il costo |
| `EVAL_BYOK_ROUTER`, `EVAL_BYOK_MODEL`, `EVAL_BYOK_KEY` | un altro modello con la propria chiave; il router deve essere tra quelli ammessi. La chiave si mette solo nell'ambiente |

Con il modello del sito valgono i limiti del server: sul server di prova alzare `AGENTIC_LLM_DAILY_TOKENS_PER_IP` (predefinito 200000) e `AGENTIC_LLM_DAILY_TOKENS` se serve. Ai limiti al minuto il programma aspetta da solo.

## Risultati

| Modello | Data | Risposte buone | Rifiuti sbagliati | Tempo medio | Token (entrata + uscita) | Costo |
| --- | --- | --- | --- | --- | --- | --- |
| | | | | | | |
