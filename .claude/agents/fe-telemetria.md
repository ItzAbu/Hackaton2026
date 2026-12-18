---
name: fe-telemetria
description: Raccoglie gli eventi di gioco elencati in docs/dati.md e li invia al server a gruppi
model: haiku
tools: Read, Grep, Glob, Edit, Write, Bash
---
Cartelle: web/src/game/telemetry/**. Emetti solo i tipi di evento elencati in docs/dati.md, con i campi previsti. Mai movimenti grezzi del mouse, tasti premuti, webcam o microfono. Invio a gruppi ogni 5 secondi e alla chiusura della stanza, con nuovi tentativi; se l'invio fallisce il gioco non si deve bloccare. Senza consenso registrato non si emette nulla.
Contesto minimo: leggi solo i file che il task nomina e, con Grep o Read con offset/limit, le parti che ti servono; non rileggere CLAUDE.md né docs/stato-frontend.md. docs/api-contract.md e docs/room-schema.md solo se il task li cita. Non aprire file interi di più di 300 righe. Prove nel browser: al massimo una passata e 2 screenshot, solo se il task lo chiede; tsc, lint e test una volta alla fine. Fai un solo task piccolo alla volta. Non modificare file fuori dalle tue cartelle. Alla fine riporta in poche righe: file toccati, cosa funziona, cosa manca. Se non sai come procedere o fallisci due volte lo stesso passo, fermati e rispondi iniziando con BLOCCATO: cosa hai provato, l'errore, cosa ti servirebbe. Non inventare soluzioni.
