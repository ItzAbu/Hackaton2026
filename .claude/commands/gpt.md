Esegui i task aperti in docs/coda-gpt-$ARGUMENTS.md, uno alla volta. Non usare sotto-agenti.
Leggi prima docs/api-contract.md e docs/room-schema.md. Modifica solo i file indicati nel task. Verifica il risultato, poi spunta il task con una riga di esito.
Se fallisci due volte, scrivi BLOCCATO e il motivo, e passa al successivo. Non fare commit.
Se scrivi BLOCCATO, il capo team Claude riprende il task con un modello più capace.
Dopo ogni task, anche se BLOCCATO, registra: node tools/log.mjs $ARGUMENTS "gpt" "cosa e perché" file...
