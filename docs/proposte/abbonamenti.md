# Abbonamenti e limiti

Decisione dell'utente (24/12/2026): creare la gestione degli abbonamenti con i limiti già attivi. I pagamenti online restano fuori: servono un fornitore e le sue chiavi. Fino ad allora il pagamento lo registra l'amministratore. Formato deciso dal cervello.

## Piani
| | Starter | Pro | Enterprise |
| --- | --- | --- | --- |
| Prezzo all'anno | 490 € | 1.490 € | 3.990 € |
| Candidati al mese | 50 | 250 | senza limite |
| Giochi composti attivi | 3 | 8 | senza limite |
| Stanze scritte dall'azienda, non archiviate | 5 | 20 | senza limite |
| Creazioni al mese con la nostra IA | 10 | 50 | 200 |

Prezzi, candidati e giochi sono quelli del listino già pubblicato (`web/src/company/plans.ts`). Stanze e creazioni sono nuovi. La nostra IA si accende per ogni azienda dall'amministratore (`aiEnabled`, spenta di base): è il supplemento, il prezzo lo decide l'utente. Con la propria chiave l'IA non ha limiti.

Una sola fonte sul server, `server/src/services/plans.ts`; la copia per le pagine pubbliche resta in `web/src/company/plans.ts` e un test le confronta.

## Abbonamento di un'azienda
Campi nuovi di `Company`: `plan` (`starter` di base), `planStatus` (`active` | `suspended`, `active` di base), `planRenewsAt` (facoltativa), `planRequested` (facoltativo), `aiEnabled` (`false`). Tabella `PlanChange`: azienda, che cosa è cambiato, chi, quando. Tabella `AiUsage`: azienda, mese (`2026-12`), creazioni.
- Un solo contatore mensile per inviti e creazioni con l'IA (tabella `Usage` al posto di `AiUsage`: azienda, mese, inviti, creazioni), così cancellare un candidato non cambia il conto.
- Le aziende che esistono già partono da `starter`, attive, senza scadenza.
- Mese = mese solare, ora italiana. I candidati si contano alla creazione dell'invito; cancellarne uno non restituisce il posto nel mese.
- La data di rinnovo passata non blocca da sola: l'amministratore la vede e decide se sospendere. Nessuno perde l'accesso per una dimenticanza.

## Che cosa succede al limite
- Errore `403 plan_limit` con che cosa è finito, quanto se n'è usato e quando si libera.
- **Sospesa o al limite, l'azienda legge sempre tutto** (candidati, report, stampa, cancellazioni) e **chi è già invitato gioca sempre**. Si fermano solo nuovi inviti, giochi, stanze e creazioni con l'IA.
- Passando a un piano più piccolo niente si cancella: si blocca solo l'aggiunta finché si è sopra il limite.
- Inviti a più candidati insieme: si controlla l'intero gruppo prima e si dice quanti posti restano. Due richieste contemporanee non superano il limite.
- La demo pubblica non ha limiti di piano.

## Schermate
- **Azienda, Impostazioni > Piano:** piano, stato, rinnovo, quattro barre di consumo, confronto dei piani e "Chiedi questo piano" (salva `planRequested`; l'attivazione la fa l'amministratore). Avviso all'80% e al limite, anche dove si invita.
- **Admin, Aziende:** piano, stato, rinnovo e consumo in elenco; nella scheda si cambiano piano, stato, rinnovo e IA, con lo storico. Le richieste di cambio sono in evidenza.
- **Admin, Guadagni:** abbonamenti attivi per piano, valore annuo dei piani assegnati (scritto così: non sono incassi), rinnovi nei prossimi 30 giorni.

## Dati
Solo dati dell'azienda cliente, nessun dato nuovo sui candidati. Da scrivere in `docs/dati.md`: piano, storico dei cambi e conteggio mensile delle creazioni.
