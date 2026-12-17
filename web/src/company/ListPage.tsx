import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, clearToken } from "./api";
import { STATUS_LABEL, mmss } from "./format";
import { navigate } from "./router";
import type { CandidateListItem, Company, CreatedCandidate } from "./types";

export function ListPage() {
  const [company, setCompany] = useState<Company | null>(null);
  const [rows, setRows] = useState<CandidateListItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedCandidate | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listCandidates();
      setRows(res.candidates);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore imprevisto.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    api.me().then((r) => setCompany(r.company)).catch(() => {});
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  function logout() {
    clearToken();
    navigate("/company/login");
  }

  async function create(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setCreated(null);
    setCopied(false);
    try {
      const c = await api.createCandidate(name, email);
      setCreated(c);
      setName("");
      setEmail("");
      void load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Errore imprevisto.");
    }
  }

  async function copy() {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(created.inviteUrl);
      setCopied(true);
    } catch {
      setFormError("Copia non riuscita: seleziona il link e copialo a mano.");
    }
  }

  return (
    <main className="co-page">
      <header className="co-header">
        <h1>{company ? company.name : "Candidati"}</h1>
        <button type="button" className="secondary" onClick={logout}>Esci</button>
      </header>

      <section className="panel">
        <h2>Nuovo candidato</h2>
        <form onSubmit={create} className="co-inline-form">
          <label>
            Nome
            <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} />
          </label>
          <label>
            Email
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          <button type="submit">Crea invito</button>
        </form>
        {formError && <p className="co-error" role="alert">{formError}</p>}
        {created && (
          <div className="co-invite">
            <p>Invito creato per {created.name}. Invia questo link al candidato:</p>
            <div className="co-invite-row">
              <input readOnly value={created.inviteUrl} onFocus={(e) => e.currentTarget.select()} aria-label="Link d'invito" />
              <button type="button" onClick={() => void copy()}>{copied ? "Copiato" : "Copia link"}</button>
            </div>
          </div>
        )}
      </section>

      <section className="panel">
        <div className="co-row-between">
          <h2>Candidati</h2>
          <button type="button" className="secondary" onClick={() => void load()} disabled={loading}>
            {loading ? "Aggiorno..." : "Aggiorna"}
          </button>
        </div>
        {error && <p className="co-error" role="alert">{error}</p>}
        {rows && rows.length === 0 && <p className="co-muted">Nessun candidato: crea il primo invito qui sopra.</p>}
        {rows && rows.length > 0 && (
          <div className="co-scroll">
            <table className="co-table co-clickable">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Email</th>
                  <th>Stato</th>
                  <th>Enigmi risolti</th>
                  <th>Durata</th>
                  <th>Punteggio</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr
                    key={c.id}
                    tabIndex={0}
                    onClick={() => navigate(`/company/candidates/${c.id}`)}
                    onKeyDown={(e) => { if (e.key === "Enter") navigate(`/company/candidates/${c.id}`); }}
                  >
                    <td>{c.name}</td>
                    <td>{c.email}</td>
                    <td>{STATUS_LABEL[c.status] ?? c.status}</td>
                    <td>{c.solvedCount == null ? "-" : `${c.solvedCount}/${c.totalPuzzles}`}</td>
                    <td>{c.durationSec == null ? "-" : mmss(c.durationSec)}</td>
                    <td>{c.score ? `${c.score.total}/${c.score.max}` : "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
