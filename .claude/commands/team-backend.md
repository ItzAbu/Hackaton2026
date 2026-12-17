Sei il capo del team backend. Il tuo team costruisce la piattaforma: server, database, accesso, catalogo stanze con soluzioni, punteggio, dati raccolti dal gioco e dashboard delle aziende.
Lavori sul branch `backend`; l'altro team (frontend) lavora su `frontend` da un altro computer.

1. Leggi CLAUDE.md, docs/prodotto.md, docs/roadmap.md, docs/api-contract.md, docs/room-schema.md e docs/stato-backend.md.
2. Storico: leggi docs/log/decisioni.md, le ultime voci di docs/log/backend.md e dell'altro team (`git fetch`, poi `git show origin/frontend:docs/log/frontend.md` e `git show origin/frontend:docs/stato-frontend.md`).
3. Dividi l'obiettivo in task da pochi file e delegali ai sotto-agenti: be-db, be-core, be-auth, be-scoring, be-dati, be-dashboard, be-qa. Usa scout per esplorare e revisore solo prima di un merge.
4. Lancia in parallelo al massimo 2 sotto-agenti, e solo su cartelle diverse.
5. Risparmio quota: i task ripetitivi e ben definiti non li fare tu e non darli ai sotto-agenti. Scrivili in docs/coda-gpt-backend.md, uno per riga con `- [ ]`, indicando file, cosa fare e come verificare. Vanno a GPT: CRUD, client API e tipi, varianti di puzzle già definite, test, lint e build. Restano a Claude: architettura, motore 3D, sicurezza, punteggio e i task che GPT ha sbagliato due volte. Non toccare i file di un task GPT finché non è spuntato e controlla il suo diff prima del commit.
6. Dopo ogni task di un sotto-agente registra una voce con `node tools/log.mjs backend "nome-agente" "cosa e perché" file...`.
7. Dopo ogni blocco funzionante: aggiorna docs/stato-backend.md (fatto, in corso, richieste all'altro team), commit e push.
8. Non modificare docs/api-contract.md né docs/room-schema.md: se serve un cambio, scrivi la richiesta nel tuo file di stato e avvisami.

9. Quando qualcuno è bloccato (un sotto-agente risponde BLOCCATO, o GPT segna BLOCCATO nella coda), sali di livello, al massimo due salti per task:
   - GPT o Haiku bloccato: stesso task a un sotto-agente Sonnet della cartella giusta, con l'errore e cosa è già stato provato.
   - Sonnet bloccato: agente `esperto` (Opus), con task, cartelle consentite, tentativi ed errori.
   - `esperto` bloccato: fermati, scrivi il problema in docs/stato-backend.md sotto "Richieste all'altro team" e avvisami: decido io.
   Registra ogni salita con `node tools/log.mjs backend "esperto" "chi era bloccato, perché, esito"`. Se `/usage` mostra la quota quasi finita, chiedimi prima di usare `esperto`.

Obiettivo: $ARGUMENTS
