import { useEffect, useState, type FormEvent } from "react";
import { Link } from "../router";
import { Loader } from "../ui";
import { ApiError, candidateApi, type Review } from "./api";
import { usePageTitle } from "./title";

const LABELS = ["Pessimo", "Scarso", "Discreto", "Buono", "Ottimo"];

export function ReviewPage() {
  usePageTitle("Recensione · Area utente");
  const [loaded, setLoaded] = useState(false);
  const [saved, setSaved] = useState<Review | null>(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    candidateApi
      .getReview()
      .then((r) => {
        if (!alive) return;
        if (r.review) {
          setSaved(r.review);
          setRating(r.review.rating);
          setComment(r.review.comment);
        }
        setLoaded(true);
      })
      .catch((err: unknown) => {
        if (!alive) return;
        // senza la lettura non si mostra il modulo: salvandolo vuoto si sovrascriverebbe la recensione
        setLoadError(err instanceof Error ? err.message : "Errore imprevisto.");
      });
    return () => {
      alive = false;
    };
  }, [attempt]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (rating < 1) {
      setMsg({ ok: false, text: "Scegli un voto da 1 a 5 stelle." });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const r = await candidateApi.putReview(rating, comment.trim());
      setSaved(r.review);
      setMsg({ ok: true, text: "Recensione salvata. Grazie! Puoi modificarla quando vuoi." });
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setMsg({
          ok: false,
          text: "Puoi lasciare una recensione dopo aver concluso almeno una prova. Torna qui quando hai finito un invito.",
        });
      } else if (err instanceof ApiError && err.status === 400) {
        setMsg({ ok: false, text: err.message || "Controlla voto e commento." });
      } else {
        setMsg({ ok: false, text: err instanceof Error ? err.message : "Errore imprevisto." });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="cp-stack cp-narrow-page">
      <div>
        <h1 className="cp-h1">La tua recensione</h1>
        <p className="cp-lead">Com'è andata con il servizio?</p>
        <p><Link to="/candidate/account" className="cp-back">Torna all'account</Link></p>
      </div>
      <p className="cp-note">
        La recensione riguarda il servizio, non l'azienda che ti ha invitato. La vede solo il gestore della
        piattaforma, non l'azienda, e non influisce in alcun modo sulla tua valutazione.
      </p>
      {loadError ? (
        <div className="cp-card" role="alert">
          <p className="co-alert co-alert-err">Recensione non caricata. {loadError}</p>
          <button type="button" className="co-btn co-btn-secondary co-top" onClick={() => { setLoadError(null); setAttempt((n) => n + 1); }}>Riprova</button>
        </div>
      ) : !loaded ? (
        <Loader />
      ) : (
        <form onSubmit={submit} className="cp-card cp-form">
          <fieldset className="cp-stars">
            <legend>Voto</legend>
            <div className="cp-stars-row">
              {[1, 2, 3, 4, 5].map((n) => (
                <label key={n} className={`cp-star${rating >= n ? " cp-star-on" : ""}`}>
                  <input
                    type="radio"
                    name="rating"
                    value={n}
                    checked={rating === n}
                    onChange={() => setRating(n)}
                    className="cp-sr"
                  />
                  <span aria-hidden="true">{rating >= n ? "★" : "☆"}</span>
                  <span className="cp-sr">{n} su 5: {LABELS[n - 1]}</span>
                </label>
              ))}
            </div>
            <p className="cp-caption" aria-live="polite">
              {rating > 0 ? `${rating} su 5: ${LABELS[rating - 1]}` : "Nessun voto scelto"}
            </p>
          </fieldset>
          <label className="co-field">
            <span>Commento (facoltativo)</span>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              maxLength={1000}
              rows={5}
              aria-describedby="cp-count"
            />
          </label>
          <p id="cp-count" className="cp-caption">{comment.length} / 1000 caratteri</p>
          {msg && <p className={msg.ok ? "co-alert co-alert-ok" : "co-alert co-alert-err"} role={msg.ok ? "status" : "alert"}>{msg.text}</p>}
          <div>
            <button type="submit" className="co-btn co-btn-primary" disabled={busy}>
              {busy ? "Salvo..." : saved ? "Aggiorna recensione" : "Salva recensione"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
