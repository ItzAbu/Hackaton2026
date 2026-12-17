import { useEffect, useState, type FormEvent } from "react";
import { api } from "./api";
import { relDate, useToast } from "./ui";

const MAX_COMMENT = 1000;
const LABELS = ["Pessimo", "Scarso", "Discreto", "Buono", "Ottimo"];

// Recensione dell'azienda: la legge solo il gestore della piattaforma.
export function ReviewPage() {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const toast = useToast();

  useEffect(() => {
    let live = true;
    api.getReview().then(
      (r) => {
        if (!live) return;
        if (r.review) {
          setRating(r.review.rating);
          setComment(r.review.comment);
          setUpdatedAt(r.review.updatedAt);
        }
        setLoading(false);
      },
      (e: unknown) => {
        if (!live) return;
        setErr(e instanceof Error ? e.message : "Errore di caricamento");
        setLoading(false);
      },
    );
    return () => { live = false; };
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (rating < 1) {
      setErr("Scegli un voto da 1 a 5 stelle.");
      return;
    }
    setErr(null);
    setSaving(true);
    try {
      const r = await api.saveReview(rating, comment.trim());
      setUpdatedAt(r.review.updatedAt);
      toast.show("Recensione salvata. Grazie!");
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Salvataggio non riuscito");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="co-card" style={{ maxWidth: 640 }}>
      <p>
        Dicci come ti trovi con il servizio. La recensione la vede solo il gestore della piattaforma, non i candidati né le altre aziende.
        Puoi modificarla quando vuoi.
      </p>
      {loading ? (
        <p className="co-caption co-top">Caricamento...</p>
      ) : (
        <form onSubmit={(e) => void submit(e)} className="co-top">
          <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
            <legend>Il tuo voto</legend>
            <div role="radiogroup" aria-label="Voto da 1 a 5 stelle" style={{ display: "flex", gap: 4, marginTop: 6 }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={rating === n}
                  aria-label={`${n} ${n === 1 ? "stella" : "stelle"}: ${LABELS[n - 1]}`}
                  onClick={() => setRating(n)}
                  style={{
                    background: "none",
                    border: 0,
                    cursor: "pointer",
                    fontSize: 32,
                    lineHeight: 1,
                    padding: 4,
                    color: n <= rating ? "#f5b94a" : "rgba(255,255,255,.3)",
                  }}
                >
                  <span aria-hidden="true">{n <= rating ? "★" : "☆"}</span>
                </button>
              ))}
            </div>
            <p className="co-caption" aria-live="polite">{rating > 0 ? `${rating} su 5: ${LABELS[rating - 1]}` : "Nessun voto scelto"}</p>
          </fieldset>
          <label className="co-field co-top">
            <span>Commento (facoltativo)</span>
            <textarea
              rows={6}
              maxLength={MAX_COMMENT}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
          </label>
          <p className="co-caption">{comment.length} / {MAX_COMMENT} caratteri</p>
          {err && <p className="co-alert co-alert-err co-top" role="alert">{err}</p>}
          <div className="co-actions co-top">
            <button type="submit" className="co-btn co-btn-primary" disabled={saving}>
              {saving ? "Salvataggio..." : updatedAt ? "Aggiorna recensione" : "Invia recensione"}
            </button>
          </div>
          {updatedAt && <p className="co-caption">Ultimo aggiornamento: {relDate(updatedAt)}</p>}
        </form>
      )}
      {toast.node}
    </div>
  );
}
