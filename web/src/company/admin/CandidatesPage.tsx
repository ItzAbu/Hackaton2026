import { useEffect, useState } from "react";
import { Loader, ErrorBox } from "../ui";
import { Link } from "../router";
import { adminApi, type AdminCandidate } from "./api";
import { fDate, fInt, fPct } from "./fmt";
import { roleName, shownStatus } from "../format";
import type { ShownStatus } from "../types";
import { useFetch } from "./useFetch";

const STATUS_LABEL: Record<ShownStatus, string> = {
  invited: "Invitato",
  consented: "Consenso dato",
  playing: "In gioco",
  finished: "Completato",
  interrupted: "Interrotta",
  expired: "Tempo scaduto",
};

// Parametri iniziali dall'URL (es. /admin/candidates?companyId=...).
function initialParams() {
  const p = new URLSearchParams(location.search);
  return { companyId: p.get("companyId") ?? "", status: p.get("status") ?? "", q: p.get("q") ?? "", deletion: p.get("deletion") === "1" };
}

export function CandidatesPage() {
  const [init] = useState(initialParams);
  const [companyId, setCompanyId] = useState(init.companyId);
  const [status, setStatus] = useState(init.status);
  const [qInput, setQInput] = useState(init.q);
  const [q, setQ] = useState(init.q);
  const [deletion, setDeletion] = useState(init.deletion);
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<{ text: string; ok: boolean } | null>(null);

  // Ricerca con ritardo di 300 ms.
  useEffect(() => {
    const t = setTimeout(() => {
      setQ(qInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [qInput]);

  // Tiene l'URL allineato ai filtri, senza aggiungere voci alla cronologia.
  useEffect(() => {
    const p = new URLSearchParams();
    if (companyId) p.set("companyId", companyId);
    if (status) p.set("status", status);
    if (q) p.set("q", q);
    if (deletion) p.set("deletion", "1");
    const qs = p.toString();
    history.replaceState(null, "", location.pathname + (qs ? `?${qs}` : ""));
  }, [companyId, status, q, deletion]);

  const companies = useFetch("candidates-companies", () => adminApi.companies("", "createdAt"));
  const list = useFetch(`candidates-${companyId}-${status}-${q}-${deletion}-${page}`, () =>
    adminApi.candidates({ companyId, status, q, deletion, page }),
  );

  async function remove(c: AdminCandidate) {
    if (!window.confirm(`Cancellare tutti i dati di ${c.name}? Non si torna indietro.`)) return;
    setBusy(true);
    try {
      await adminApi.deleteCandidate(c.id);
      setSaid({ text: `Dati di ${c.name} cancellati.`, ok: true });
      list.reload();
    } catch (e) {
      setSaid({ text: e instanceof Error ? e.message : "Cancellazione non riuscita.", ok: false });
    } finally {
      setBusy(false);
    }
  }

  const data = list.data;
  const pageSize = data?.pageSize ?? 50;
  const pages = data ? Math.max(1, Math.ceil(data.total / pageSize)) : 1;

  return (
    <div className="co-stack">
      <p className="co-banner" role="note">
        Ogni azienda vede solo i propri candidati; qui li vedi tutti come gestore della piattaforma.
      </p>
      <div className="co-toolbar">
        <label className="co-field co-grow">
          <span>Cerca per nome, email o azienda</span>
          <input type="search" value={qInput} onChange={(e) => setQInput(e.target.value)} placeholder="Es. Rossi" />
        </label>
        <label className="co-field">
          <span>Azienda</span>
          <select
            value={companyId}
            onChange={(e) => {
              setCompanyId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Tutte le aziende</option>
            {[...(companies.data?.companies ?? [])].sort((a, b) => a.name.localeCompare(b.name, "it")).map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </label>
        <label className="co-field">
          <span>Stato</span>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Tutti gli stati</option>
            {Object.entries(STATUS_LABEL).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </label>
        <label className="co-field">
          <span>Richieste</span>
          <select value={deletion ? "1" : ""} onChange={(e) => { setDeletion(e.target.value === "1"); setPage(1); }}>
            <option value="">Tutte</option>
            <option value="1">Cancellazione chiesta</option>
          </select>
        </label>
        <p className="co-count" role="status" aria-live="polite">
          {data ? (data.total === 1 ? "1 candidato" : `${fInt(data.total)} candidati`) : ""}
        </p>
      </div>

      {said && <p className={`co-alert ${said.ok ? "co-alert-ok" : "co-alert-err"}`} role={said.ok ? "status" : "alert"}>{said.text}</p>}
      {list.loading && !data ? (
        <Loader />
      ) : list.error || !data ? (
        <ErrorBox message={list.error ?? "Dati non disponibili."} onRetry={list.reload} />
      ) : data.candidates.length === 0 ? (
        <div className="co-card co-empty">
          <p>{q || status || companyId || deletion ? "Nessun candidato corrisponde ai filtri." : "Nessun candidato invitato finora."}</p>
        </div>
      ) : (
        <>
          <div className="co-card ad-flush" aria-busy={list.loading}>
            <div className="co-scroll">
              <table className="co-table">
                <caption className="co-sr">Candidati di tutte le aziende</caption>
                <thead>
                  <tr>
                    <th scope="col">Nome</th>
                    <th scope="col">Email</th>
                    <th scope="col">Azienda</th>
                    <th scope="col">Gioco</th>
                    <th scope="col">Stato</th>
                    <th scope="col">Stanze risolte</th>
                    <th scope="col">Linguaggio</th>
                    <th scope="col">Punteggio</th>
                    <th scope="col">Invitato il</th>
                    <th scope="col">Concluso il</th>
                    <th scope="col">Dati</th>
                  </tr>
                </thead>
                <tbody>
                  {data.candidates.map((c) => (
                    <tr key={c.id}>
                      <td>{c.name}</td>
                      <td>{c.email}</td>
                      <td><Link to={`/admin/companies/${c.companyId}`}>{c.companyName}</Link></td>
                      <td>{c.customGame?.name ?? roleName(c.role)}</td>
                      <td><span className={`co-badge co-badge-${shownStatus(c)}`}>{STATUS_LABEL[shownStatus(c)]}</span></td>
                      <td>{c.roomsTotal ? `${c.roomsSolved} su ${c.roomsTotal}` : "n.d."}</td>
                      <td>{c.language ?? "n.d."}</td>
                      <td>{fPct(c.scorePct)}</td>
                      <td>{fDate(c.createdAt)}</td>
                      <td>{fDate(c.finishedAt)}</td>
                      <td>
                        {c.deletionRequested && <span className="co-block">{c.companyClosed ? "Cancellazione chiesta" : "Cancellazione chiesta: la fa l'azienda"}</span>}
                        {c.companyClosed && <button type="button" className="co-btn co-btn-danger" disabled={busy} onClick={() => void remove(c)}>Cancella dati<span className="co-sr"> di {c.name}</span></button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="co-toolbar">
            <button type="button" className="co-btn co-btn-secondary" disabled={page <= 1 || list.loading} onClick={() => setPage(page - 1)}>
              Precedente
            </button>
            <p className="co-count">Pagina {page} di {pages} · {fInt(data.total)} in totale</p>
            <button type="button" className="co-btn co-btn-secondary" disabled={page >= pages || list.loading} onClick={() => setPage(page + 1)}>
              Successiva
            </button>
          </div>
        </>
      )}
    </div>
  );
}
