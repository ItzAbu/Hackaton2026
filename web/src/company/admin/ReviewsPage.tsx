import { useState } from "react";
import { Skeleton, ErrorBox } from "../ui";
import { adminApi } from "./api";
import { HBars, Stars } from "./AdminCharts";
import { fDate, fInt, fRating } from "./fmt";
import { useFetch } from "./useFetch";

export function ReviewsPage() {
  const [author, setAuthor] = useState("all");
  const [rating, setRating] = useState("");
  const { data, error, loading, reload } = useFetch(`reviews-${author}-${rating}`, () => adminApi.reviews(author, rating));

  return (
    <div className="co-stack" aria-busy={loading}>
      <div className="co-toolbar">
        <label className="co-field">
          <span>Autore</span>
          <select value={author} onChange={(e) => setAuthor(e.target.value)}>
            <option value="all">Tutti</option>
            <option value="company">Aziende</option>
            <option value="candidate">Candidati</option>
          </select>
        </label>
        <label className="co-field">
          <span>Voto</span>
          <select value={rating} onChange={(e) => setRating(e.target.value)}>
            <option value="">Tutti</option>
            {[5, 4, 3, 2, 1].map((n) => (
              <option key={n} value={n}>{n} su 5</option>
            ))}
          </select>
        </label>
      </div>

      {loading && !data ? (
        <div className="co-stack" aria-busy="true" aria-label="Caricamento">
          <Skeleton h={150} />
          <Skeleton h={220} />
        </div>
      ) : error || !data ? (
        <ErrorBox message={error ?? "Dati non disponibili."} onRetry={reload} />
      ) : (
        <>
          <section className="co-card" aria-labelledby="ad-h-sum">
            <h2 className="co-h2" id="ad-h-sum">Riepilogo</h2>
            <div className="ad-summary">
              <div>
                <div className="co-kpi-value">{fRating(data.summary.avg)}</div>
                <div className="co-kpi-label">{data.summary.count === 1 ? "1 recensione" : `${fInt(data.summary.count)} recensioni`}</div>
              </div>
              <HBars
                label="Distribuzione dei voti"
                rows={[5, 4, 3, 2, 1].map((n) => ({ label: `${n} su 5`, value: data.summary.distribution[String(n)] ?? 0 }))}
              />
            </div>
          </section>

          {data.reviews.length === 0 ? (
            <div className="co-card co-empty"><p>Nessuna recensione con questi filtri.</p></div>
          ) : (
            <ul className="co-list ad-reviews" aria-label="Elenco delle recensioni">
              {data.reviews.map((r) => (
                <li key={r.id} className="co-card">
                  <div className="ad-review-head">
                    {r.authorType === "company" && <strong>{r.authorLabel}</strong>}
                    <span className="co-badge co-badge-pill">{r.authorType === "company" ? "Azienda" : "Candidato"}</span>
                    <Stars value={r.rating} />
                    <time className="co-caption" dateTime={r.createdAt}>{fDate(r.createdAt)}</time>
                  </div>
                  <p className={r.comment ? "ad-comment" : "co-caption"}>{r.comment || "Nessun commento."}</p>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
