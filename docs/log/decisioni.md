# Decisioni e storia del progetto

Si aggiunge in fondo, non si riscrive.

## 2026-12-17 - impostazione del team
- Partenza: piano a 10 agenti con Qwen in locale su Mac e PC (RPC). Scartato: il fisso non ha scheda video.
- Due team, uno per abbonamento Claude Pro, su due PC e due branch. GPT-4.1 e GPT-5-mini fanno i task ripetitivi in un secondo terminale.
- Installazione con installa-pc-frontend.ps1 e installa-pc-backend.ps1; strumenti in Node.

## 2026-12-17 - cambio di progetto
- Nuovo obiettivo: piattaforma con cui le aziende assumono tramite escape room 3D, una per ruolo, con stanze di difficoltà crescente.
- Frontend: gioco 3D, candidato, grafiche. Backend: server, punteggio, catalogo stanze e dashboard aziende (web/src/company).
- Le soluzioni stanno solo sul server; il punteggio lo calcola solo il server.
- Il Mac genera le grafiche 2D con Draw Things, da codice, con tools/genera_asset.mjs e un manifest con stile comune.
- Primo traguardo: un ruolo (sviluppatore) con 3 stanze.
- Se un agente si blocca, il capo team passa il task a un modello più potente: GPT o Haiku, Sonnet, `esperto` (Opus), poi le persone.

## 2026-12-17 - raccolta dati dal gioco
- Obiettivo: raccogliere più dati possibili sul comportamento di gioco, per valutare le competenze.
- Si raccolgono eventi legati ai puzzle (tempi, tentativi, aiuti, percorso tra gli oggetti, perdita di focus), elencati in docs/dati.md.
- Esclusi: webcam, microfono, movimenti grezzi del mouse, tasti premuti, inferenza di emozioni o personalità, indirizzi IP. Motivi in docs/dati.md.
- Consenso prima di giocare, dati pseudonimi, cancellazione automatica; l'azienda vede punteggi e metriche e decide una persona.
