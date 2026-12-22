import { useState, type FormEvent } from "react";
import type { GameApi } from "../services";
import { ApiError, type Feedback } from "../types/api";
import { pxButtonSecondary } from "./pixelStyle";

const QUESTIONS: { key: keyof Feedback; text: string; low: string; high: string }[] = [
  { key: "clarity", text: "Le istruzioni erano chiare?", low: "per niente", high: "molto" },
  { key: "difficulty", text: "Quanto era difficile?", low: "facile", high: "difficile" },
  { key: "controls", text: "I comandi erano comodi?", low: "per niente", high: "molto" },
];

/** Questionario facoltativo a fine prova: l'azienda non lo vede e non cambia il punteggio. */
export function FeedbackForm({ api, token }: { api: GameApi; token: string }) {
  const [votes, setVotes] = useState<Partial<Feedback>>({});
  const [state, setState] = useState<"open" | "sending" | "sent" | "closed">("open");
  const [error, setError] = useState<string | null>(null);

  if (state === "closed") return null;
  if (state === "sent") return <p role="status" style={{ fontWeight: 700 }}>Grazie, abbiamo ricevuto le tue risposte.</p>;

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
        setError("Invio non riuscito. Riprova.");
        setState("open");
      }
    }
  }

  return (
    <form onSubmit={send} style={{ borderTop: "3px solid currentColor", marginTop: 18, paddingTop: 12 }}>
      <h2 style={{ fontSize: 16, margin: "0 0 4px" }}>Com'è andata? (facoltativo)</h2>
      <p style={{ margin: "0 0 10px", color: "var(--muted)" }}>
        Serve a migliorare il gioco. L'azienda non vede queste risposte e il punteggio non cambia.
      </p>
      {QUESTIONS.map((q) => (
        <fieldset key={q.key} style={{ border: 0, padding: 0, margin: "0 0 10px" }}>
          <legend style={{ fontWeight: 700, padding: 0 }}>{q.text}</legend>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 4 }}>
            <span>{q.low}</span>
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n} style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "8px 6px", cursor: "pointer" }}>
                <input type="radio" name={q.key} value={n} checked={votes[q.key] === n} onChange={() => setVotes((v) => ({ ...v, [q.key]: n }))} />
                {n}
              </label>
            ))}
            <span>{q.high}</span>
          </div>
        </fieldset>
      ))}
      {error && <p role="alert" style={{ color: "var(--err)" }}>{error}</p>}
      <button type="submit" style={{ ...pxButtonSecondary, opacity: complete ? 1 : 0.5 }} disabled={!complete || state === "sending"}>
        {state === "sending" ? "Invio..." : "Invia le risposte"}
      </button>
    </form>
  );
}
