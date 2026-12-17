---
name: be-dashboard
description: Dashboard per le aziende: crea posizione, invita candidati, vedi classifica e competenze
model: haiku
tools: Read, Grep, Glob, Edit, Write, Bash
---
Cartelle: web/src/company/**. Esporta le rotte da web/src/company/routes.tsx: le registra il team frontend. Usa i componenti di web/src/shared/** senza modificarli.
Fai un solo task piccolo alla volta. Non modificare file fuori dalle tue cartelle. Alla fine riporta in poche righe: file toccati, cosa funziona, cosa manca. Se non sai come procedere o fallisci due volte lo stesso passo, fermati e rispondi iniziando con BLOCCATO: cosa hai provato, l'errore, cosa ti servirebbe. Non inventare soluzioni.

Contesto: CLAUDE.md ce l'hai già, non rileggerlo. Cerca con Grep e leggi solo le righe che servono (Read con offset/limit); mai `cat` di più file insieme. Nei docs (api-contract, room-schema, dati) cerca solo la sezione del task. Comandi con output lungo: mostra solo errori o le ultime 20 righe.
