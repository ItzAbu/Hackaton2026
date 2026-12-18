import { useMemo, useState } from "react";
import { Skeleton, ErrorBox } from "../ui";
import { Link, navigate } from "../router";
import { adminApi, type AdminCompany } from "./api";
import { SeriesChart } from "./AdminCharts";
import { fAgo, fDate, fInt, fRating } from "./fmt";
import { Kpi, RoomsTable } from "./OverviewPage";
import { useFetch } from "./useFetch";

type SortKey = "name" | "email" | "createdAt" | "invites" | "started" | "completed" | "lastActivityAt" | "rating";

const COLUMNS: { key: SortKey; label: string }[] = [
  { key: "name", label: "Azienda" },
  { key: "email", label: "Email" },
  { key: "createdAt", label: "Registrata il" },
  { key: "invites", label: "Inviti" },
  { key: "started", label: "Iniziate" },
  { key: "completed", label: "Concluse" },
  { key: "lastActivityAt", label: "Ultima attività" },
  { key: "rating", label: "Voto" },
];

function cmp(a: AdminCompany, b: AdminCompany, key: SortKey): number {
  const va = a[key];
  const vb = b[key];
  // I valori mancanti vanno sempre in fondo.
  if (va == null && vb == null) return 0;
  if (va == null) return 1;
  if (vb == null) return -1;
  if (typeof va === "number" && typeof vb === "number") return va - vb;
  return String(va).localeCompare(String(vb), "it");
}

export function CompaniesPage() {
  const { data, error, loading, reload } = useFetch("companies", () => adminApi.companies("", "createdAt"));
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "createdAt", dir: -1 });

  const rows = useMemo(() => {
    if (!data) return [];
    const needle = q.trim().toLowerCase();
    const list = data.companies.filter((c) => !needle || c.name.toLowerCase().includes(needle) || c.email.toLowerCase().includes(needle));
    return list.sort((a, b) => {
      const va = a[sort.key];
      const vb = b[sort.key];
      if (va == null || vb == null) return cmp(a, b, sort.key);
      return cmp(a, b, sort.key) * sort.dir;
    });
  }, [data, q, sort]);

  function toggle(key: SortKey) {
    setSort((s) => (s.key === key ? { key, dir: s.dir === 1 ? -1 : 1 } : { key, dir: key === "name" || key === "email" ? 1 : -1 }));
  }

  if (loading && !data)
    return (
      <div className="co-stack" aria-busy="true" aria-label="Caricamento">
        <Skeleton h={56} />
        <Skeleton h={320} />
      </div>
    );
  if (error || !data) return <ErrorBox message={error ?? "Dati non disponibili."} onRetry={reload} />;

  return (
    <div className="co-stack" aria-busy={loading}>
      <div className="co-toolbar">
        <label className="co-field co-grow">
          <span>Cerca per nome o email</span>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Es. Demo" />
        </label>
        <p className="co-count" role="status" aria-live="polite">
          {rows.length === 1 ? "1 azienda" : `${fInt(rows.length)} aziende`}
        </p>
      </div>
      {rows.length === 0 ? (
        <div className="co-card co-empty">
          <p>{data.companies.length === 0 ? "Nessuna azienda registrata." : "Nessuna azienda corrisponde alla ricerca."}</p>
        </div>
      ) : (
        <div className="co-card ad-flush">
          <div className="co-scroll">
            <table className="co-table co-clickable">
              <caption className="co-sr">Aziende clienti</caption>
              <thead>
                <tr>
                  {COLUMNS.map((c) => (
                    <th key={c.key} scope="col" aria-sort={sort.key === c.key ? (sort.dir === 1 ? "ascending" : "descending") : "none"}>
                      <button type="button" className="co-th-btn" onClick={() => toggle(c.key)} title={`Ordina per ${c.label.toLowerCase()}`}>
                        {c.label}
                        {sort.key === c.key ? (sort.dir === 1 ? " ▲" : " ▼") : ""}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.id} onClick={() => navigate(`/admin/companies/${c.id}`)}>
                    <td><Link to={`/admin/companies/${c.id}`}>{c.name}</Link></td>
                    <td>{c.email}</td>
                    <td>{fDate(c.createdAt)}</td>
                    <td>{fInt(c.invites)}</td>
                    <td>{fInt(c.started)}</td>
                    <td>{fInt(c.completed)}</td>
                    <td>{fAgo(c.lastActivityAt)}</td>
                    <td>{fRating(c.rating)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// key={id}: cambiando azienda il dettaglio si rimonta, così non mostra i dati di un'altra azienda.
export function CompanyDetailPage(props: { id: string; onTitle: (t: string) => void }) {
  return <CompanyDetail key={props.id} {...props} />;
}

function CompanyDetail({ id, onTitle }: { id: string; onTitle: (t: string) => void }) {
  const { data, error, loading, reload } = useFetch(`company-${id}`, async () => {
    const r = await adminApi.company(id);
    onTitle(r.company.name);
    return r;
  });

  if (loading && !data)
    return (
      <div className="co-stack" aria-busy="true" aria-label="Caricamento">
        <Skeleton h={120} />
        <Skeleton h={280} />
      </div>
    );
  if (error || !data) return <ErrorBox message={error ?? "Azienda non trovata."} onRetry={reload} />;
  const { company: c, series, rooms } = data;

  return (
    <div className="co-stack" aria-busy={loading}>
      <p className="co-banner" role="note">
        I risultati dei singoli candidati restano nell'area dell'azienda; da qui puoi vedere l'elenco dei candidati invitati.
      </p>
      <section className="co-card" aria-labelledby="ad-h-anag">
        <h2 className="co-h2" id="ad-h-anag">Anagrafica</h2>
        <dl className="ad-dl">
          <div><dt>Nome</dt><dd>{c.name}</dd></div>
          <div><dt>Email</dt><dd>{c.email}</dd></div>
          <div><dt>Registrata il</dt><dd>{fDate(c.createdAt)}</dd></div>
          <div><dt>Ultima attività</dt><dd>{fAgo(c.lastActivityAt)}</dd></div>
        </dl>
      </section>
      <div className="co-kpis">
        <Kpi label="Candidati" value={fInt(data.candidatesCount ?? c.candidatesCount)} />
        <Kpi label="Inviti" value={fInt(c.invites)} />
        <Kpi label="Partite iniziate" value={fInt(c.started)} />
        <Kpi label="Partite concluse" value={fInt(c.completed)} />
        <Kpi label="Voto dato al servizio" value={fRating(c.rating)} />
      </div>
      <section className="co-card" aria-labelledby="ad-h-ser">
        <h2 className="co-h2" id="ad-h-ser">Ultimi 30 giorni</h2>
        <SeriesChart series={series} title="Inviti, partite iniziate e concluse dell'azienda, ultimi 30 giorni" withCompanies={false} />
      </section>
      <section className="co-card" aria-labelledby="ad-h-rm">
        <h2 className="co-h2" id="ad-h-rm">Stanze</h2>
        <RoomsTable rooms={rooms} />
      </section>
      <div>
        <Link to={`/admin/candidates?companyId=${encodeURIComponent(c.id)}`} className="co-btn">Vedi i candidati</Link>{" "}
        <Link to="/admin/companies" className="co-btn co-btn-secondary">Torna alle aziende</Link>
      </div>
    </div>
  );
}
