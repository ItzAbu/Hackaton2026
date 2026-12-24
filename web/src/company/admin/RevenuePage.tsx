import { formatDay, formatPrice, planName } from "../plans";
import { Link } from "../router";
import { ErrorBox, Loader } from "../ui";
import { adminApi } from "./api";
import { fInt, romeToday } from "./fmt";
import { Kpi } from "./OverviewPage";
import { useFetch } from "./useFetch";

export function RevenuePage() {
  const { data, error, loading, reload } = useFetch("subscriptions", adminApi.subscriptions);
  if (loading && !data) return <Loader />;
  if (error || !data) return <ErrorBox message={error ?? "Dati non disponibili."} onRetry={reload} />;

  return (
    <div className="co-stack" aria-busy={loading}>
      <p className="co-banner" role="note">Questi numeri sono il valore annuo dei piani assegnati: non sono incassi. Oggi il sito non riceve pagamenti.</p>
      <div className="co-kpis">
        <Kpi label="Abbonamenti attivi" value={fInt(data.plans.reduce((n, p) => n + p.active, 0))} />
        <Kpi label="Valore annuo dei piani assegnati" value={formatPrice(data.yearlyValueEur).replace(" / anno", "")} />
      </div>
      <section className="co-card" aria-labelledby="ad-h-plans">
        <h2 className="co-h2" id="ad-h-plans">Abbonamenti per piano</h2>
        <div className="co-scroll">
          <table className="co-table">
            <thead>
              <tr><th scope="col">Piano</th><th scope="col">Attivi</th><th scope="col">Sospesi</th><th scope="col">Valore annuo</th></tr>
            </thead>
            <tbody>
              {data.plans.map((p) => (
                <tr key={p.plan}>
                  <th scope="row">{p.name}</th>
                  <td>{fInt(p.active)}</td>
                  <td>{fInt(p.suspended)}</td>
                  <td>{formatPrice(p.yearlyValueEur).replace(" / anno", "")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="co-caption">Sono escluse le aziende chiuse, quella della demo e, dal valore, gli abbonamenti sospesi. Il supplemento IA non ha ancora un prezzo.</p>
      </section>
      <section className="co-card" aria-labelledby="ad-h-renew">
        <h2 className="co-h2" id="ad-h-renew">Rinnovi nei prossimi 30 giorni</h2>
        {data.renewals.length === 0 ? <p className="co-muted">Nessun rinnovo in arrivo.</p> : (
          <ul className="co-list">
            {data.renewals.map((r) => (
              <li key={r.id} className="co-list-row">
                <span><Link to={`/admin/companies/${r.id}`}>{r.name}</Link>, {planName(r.plan)}</span>
                <span>{r.planRenewsAt < romeToday() && <strong>Scaduto: </strong>}{formatDay(r.planRenewsAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
