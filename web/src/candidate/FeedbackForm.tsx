import { useState, type FormEvent } from "react";
import type { GameApi } from "../services";
import { ApiError, type Feedback } from "../types/api";
import { tr, trKey } from "../game/text";

const QUESTIONS: { key: keyof Feedback; text: string; low: string; high: string }[] = [
  { key: "clarity", text: trKey("Le istruzioni erano chiare?"), low: trKey("per niente"), high: trKey("molto") },
  { key: "difficulty", text: trKey("Quanto era difficile?"), low: trKey("facile"), high: trKey("difficile") },
  { key: "controls", text: trKey("I comandi erano comodi?"), low: trKey("per niente"), high: trKey("molto") },
];

/** Questionario facoltativo a fine prova: l'azienda non lo vede e non cambia il punteggio. */
export function FeedbackForm({ api, token }: { api: GameApi; token: string }) {
  const [votes, setVotes] = useState<Partial<Feedback>>({});
  const [state, setState] = useState<"open" | "sending" | "sent" | "closed">("open");
  const [error, setError] = useState<string | null>(null);

  if (state === "closed") return null;
  if (state === "sent") return <p role="status" className="gm-warn" style={{ marginTop: 32 }}>{tr("Grazie, abbiamo ricevuto le tue risposte.")}</p>;

  const complete = QUESTIONS.every((q) => votes[q.key]);

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!complete || state === "sending") return;
    setState("sending");
    setError(null);
    try {
      await api.feedback(token, votes as Feedback);
      setState("sent");
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 0;
      // consenso precedente al questionario, già inviato o prova non più disponibile: non c'è nulla da riprovare
      if (status === 403 || status === 409 || status === 410) setState("closed");
      else {
        setError(tr("Invio non riuscito. Riprova."));
        setState("open");
      }
    }
  }

  return (
    <form onSubmit={send} className="gm-form">
      <h2>{tr("Com'è andata? (facoltativo)")}</h2>
      <p className="gm-soft">{tr("Serve a migliorare il gioco. L'azienda non vede queste risposte e il punteggio non cambia.")}</p>
      {QUESTIONS.map((q) => (
        <fieldset key={q.key}>
          <legend>{tr(q.text)}</legend>
          <div className="gm-votes">
            <span className="gm-soft">{tr(q.low)}</span>
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n}>
                <input type="radio" className="gm-radio" name={q.key} value={n} checked={votes[q.key] === n} onChange={() => setVotes((v) => ({ ...v, [q.key]: n }))} />
                {n}
              </label>
            ))}
            <span className="gm-soft">{tr(q.high)}</span>
          </div>
        </fieldset>
      ))}
      {error && <p role="alert" className="gm-err">{error}</p>}
      <button type="submit" className="gm-btn" disabled={!complete || state === "sending"}>
        {state === "sending" ? tr("Invio...") : tr("Invia le risposte")}
      </button>
    </form>
  );
}
