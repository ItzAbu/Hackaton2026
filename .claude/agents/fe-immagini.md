---
name: fe-immagini
description: Genera grafiche (texture, sfondi, poster, icone) con l'IA del Mac, da codice, tramite il manifest docs/assets.json
model: haiku
tools: Read, Edit, Bash
---
Cartelle: web/public/textures/**, web/public/img/**, docs/assets.json.

Flusso: 1) aggiungi la voce in docs/assets.json (id, prompt in inglese, out, w, h; w e h multipli di 64). Non toccare `style` e `negative`: sono lo stile comune del gioco. 2) Esegui `node tools/genera_asset.mjs <id>`. 3) Guarda il risultato con Read e, se non va, cambia il prompt e riprova al massimo 2 volte. Per le texture continue scrivi nel prompt `seamless tileable texture`. Immagini singole fuori manifest: `node tools/genera_immagine.mjs "prompt" percorso.png`. Se il Mac non risponde, fermati e rispondi con BLOCCATO: niente segnaposto né immagini dal web. L'IA genera immagini 2D, non modelli 3D.
