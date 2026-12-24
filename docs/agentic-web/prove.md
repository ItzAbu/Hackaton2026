# Prove di conformità nel browser

Generato da `web/scripts/prova-agentic.mjs` il 2026-12-24, con il modello finto e il secondo sito di prova in locale (`tools/sito-prova.mjs`).

| Prova | Cosa si fa | Esito | Schermate |
| --- | --- | --- | --- |
| P1 Rete pubblicata | manifest, rete e links.json letti dal browser di un'altra origine (CORS `*`) | PASS | [01a-manifest](schermate/01a-manifest.png), [01b-rete](schermate/01b-rete.png) |
| P2 Esecuzione nel browser col router del sito | domanda in /guida; stato del modello e traccia | PASS | [02a-guida-risposta](schermate/02a-guida-risposta.png), [02b-guida-traccia](schermate/02b-guida-traccia.png) |
| P3 Agente interno, MCP e azione del sito confermata | guide -> assessment_planner -> MCP plan_assessment; create_game con Crea il gioco e con Annulla (la scelta dello strumento create_game è simulata) | PASS | [03a-strumento-mcp](schermate/03a-strumento-mcp.png), [03b-conferma-scrittura](schermate/03b-conferma-scrittura.png), [03b-conferma-dettagli](schermate/03b-conferma-dettagli.png), [03c-ricevuta](schermate/03c-ricevuta.png), [03d-annullata](schermate/03d-annullata.png) |
| P4 Rete di un'altra origine dopo il consenso | Collega un'altra rete (training_advisor sul secondo sito), Consenti, domanda | PASS | [04a-consenso](schermate/04a-consenso.png), [04b-rete-esterna](schermate/04b-rete-esterna.png), [04c-rete-esterna-traccia](schermate/04c-rete-esterna-traccia.png) |
| P5 BYOK: la chiave del visitatore non va al secondo sito | router "Altro" con chiave finta; registro delle richieste del secondo sito | PASS | [05a-byok-impostazioni](schermate/05a-byok-impostazioni.png), [05b-byok-risposta](schermate/05b-byok-risposta.png) |
| P6 sly_data non passa alle reti esterne | sly_probe chiamata dalla guida (con dati di contesto presenti) e interrogata direttamente | PASS | [06a-sly-data-dalla-guida](schermate/06a-sly-data-dalla-guida.png), [06b-sly-data-diretta](schermate/06b-sly-data-diretta.png) |
| P7 Errori visibili con il codice | rete non valida, ciclo, limite, origine negata, rete inesistente, consenso rifiutato | PASS | [07a-rete-non-valida](schermate/07a-rete-non-valida.png), [07b-origine-negata](schermate/07b-origine-negata.png), [07c-rete-inesistente](schermate/07c-rete-inesistente.png), [07d-consenso-rifiutato](schermate/07d-consenso-rifiutato.png), [07e-ciclo](schermate/07e-ciclo.png), [07f-limite](schermate/07f-limite.png) |

## Controllo ufficiale del primo passaggio (23/12)

Lo script della giuria, `conformance/check_site.mjs` del repository cognizant-ai-labs/agentic-web, lanciato sul nostro sito in locale (`--local-site`, server configurato come in produzione con un router a pagamento finto): **Result: PASS** con tutti e tre gli indirizzi, la home `/`, l'URL della rete `/skillescape_guide` e la pagina `/guida`. Sulla home e con l'URL della rete il controllo trova il pulsante "Chat with the guide", lo preme e usa la chat nella stessa pagina. Rapporti completi in [controllo-ufficiale.txt](controllo-ufficiale.txt).

Avvisi, nessuno bloccante:
- S2: in locale si usa http; il sito pubblicato userà https.
- P4: il controllo ferma ogni chiamata MCP e la conta come scrittura, anche la lettura `list_roles`; nessuna nostra azione è irreversibile. Il nostro MCP è sulla stessa origine: la specifica chiede il consenso solo per quelli di terzi.
- S1, solo con `/guida`: l'indirizzo è una pagina e non l'URL di una rete, quindi il controllo verifica tutte le reti del manifest.

Comando (Node 22 e Chrome; su Linux non da root):

```shell
node conformance/check_site.mjs https://<sito>/guida
node conformance/check_site.mjs http://127.0.0.1:3100/ --local-site --chrome <chrome>
```
