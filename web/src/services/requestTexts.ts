// Testi delle richieste del candidato: gli stessi nella schermata finale e nell'area utente.
import { trKey } from "../game/text";
import type { RequestKind } from "../types/api";

export const REQUEST_TEXTS: Record<RequestKind, { ask: string; confirm: string; open: string; done: string }> = {
  review: {
    ask: trKey("Chiedi una revisione"),
    confirm: trKey("Chiedere a {0} che una persona riveda il tuo risultato?"),
    open: trKey("Hai chiesto una revisione il {0}. La fa una persona di {1}."),
    done: trKey("La revisione chiesta il {0} è stata fatta. Per sapere com'è andata, scrivi a chi ti ha mandato l'invito."),
  },
  deletion: {
    ask: trKey("Chiedi la cancellazione dei dati"),
    confirm: trKey("Chiedere a {0} di cancellare tutti i dati di questa prova? Quando li cancella, il risultato non si può più recuperare."),
    open: trKey("Hai chiesto la cancellazione dei dati il {0}. La fa una persona di {1}."),
    done: trKey("La cancellazione dei dati chiesta il {0} è stata fatta."),
  },
};
export const SENDING = trKey("Invio...");
export const SEND_FAILED = trKey("Richiesta non inviata. Riprova.");
export const REQUESTS_LABEL = trKey("Richieste a {0}");
