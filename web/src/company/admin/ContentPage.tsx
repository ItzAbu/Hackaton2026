// Pagina unica per Mercato, Business plan, Aggiornamenti e Developer. I contenuti arrivano solo dall'API: il sito è pubblico.
import { ErrorBox, Loader } from "../ui";
import { adminApi, type ContentFigure, type ContentSection, type ContentSlug } from "./api";
import { fFigure, fSourceDate, isHttps } from "./fmt";
import { useFetch } from "./useFetch";

const KIND: Record<ContentFigure["kind"], { label: string; badge: string }> = {
  dato: { label: "Dato", badge: "co-badge-finished" },
  ipotesi: { label: "Ipotesi", badge: "co-badge-playing" },
  calcolo: { label: "Calcolo", badge: "co-badge-consented" },
};

function Figure({ f }: { f: ContentFigure }) {
  return (
    <li className="ad-figure">
      <div className="ad-figure-head">
        <span>{f.label}</span>
        <span className={`co-badge co-badge-pill ${KIND[f.kind].badge}`}>{KIND[f.kind].label}</span>
      </div>
      <strong className="ad-figure-value">{fFigure(f.value, f.unit)}</strong>
      <span className="co-caption">
        Fonte:{" "}
        {isHttps(f.url) ? (
          <a href={f.url} target="_blank" rel="noopener noreferrer">
            {f.source || f.url}
            <span className="co-sr"> (si apre in una nuova scheda)</span>
          </a>
        ) : (
          f.source || "non indicata"
        )}
      </span>
      <span className="co-caption">Data: {fSourceDate(f.date)} · Affidabilità: {f.reliability}</span>
    </li>
  );
}

function Section({ s }: { s: ContentSection }) {
  const id = `sez-${s.id}`;
  const hasTable = !!s.table && s.table.rows.length > 0;
  return (
    <section className="co-card ad-content" id={id} aria-labelledby={`${id}-t`} tabIndex={-1}>
      <h2 className="co-h2" id={`${id}-t`}>{s.title}</h2>
      {s.text && <p className="ad-comment">{s.text}</p>}
      {s.figures.length > 0 && (
        <ul className="co-list ad-figures" aria-label={`Cifre: ${s.title}`}>
          {s.figures.map((f, i) => <Figure key={i} f={f} />)}
        </ul>
      )}
      {s.table && hasTable && (
        <div className="co-scroll" tabIndex={0} role="region" aria-label={`Tabella: ${s.title}, scorri in orizzontale`}>
          <table className="co-table">
            <thead>
              <tr>{s.table.columns.map((c, i) => <th key={i} scope="col">{c}</th>)}</tr>
            </thead>
            <tbody>
              {s.table.rows.map((r, i) => (
                <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!s.text && s.figures.length === 0 && !hasTable && <p className="co-caption">Sezione ancora vuota.</p>}
    </section>
  );
}

export function ContentPage({ slug }: { slug: ContentSlug }) {
  const { data, error, loading, reload } = useFetch(`content-${slug}`, () => adminApi.content(slug));

  if (loading && !data) return <Loader />;
  if (error || !data) return <ErrorBox message={error ?? "Dati non disponibili."} onRetry={reload} />;

  return (
    <div className="co-stack" aria-busy={loading}>
      <section className="co-card ad-content" aria-labelledby="ad-h-content">
        <h2 className="co-h2" id="ad-h-content">In sintesi</h2>
        {data.summary && <p className="ad-comment">{data.summary}</p>}
        <p className="co-caption">Aggiornato: {fSourceDate(data.updatedAt)}</p>
      </section>
      {data.sections.length === 0 ? (
        <div className="co-card co-empty"><p>Nessun contenuto per ora.</p></div>
      ) : (
        <>
          <nav className="co-card co-noprint" aria-labelledby="ad-h-index">
            <h2 className="co-h2" id="ad-h-index">Indice</h2>
            <ol className="ad-index">
              {data.sections.map((s) => <li key={s.id}><a href={`#sez-${s.id}`}>{s.title}</a></li>)}
            </ol>
          </nav>
          {data.sections.map((s) => <Section key={s.id} s={s} />)}
        </>
      )}
    </div>
  );
}
