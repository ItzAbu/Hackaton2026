import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { api } from "./api";
import { STATUS_LABEL, mmss } from "./format";
import { isConcluded, rankMap } from "./benchmark";
import { navigate } from "./router";
import type { CandidateListItem, CandidateStatus, CreatedCandidate } from "./types";
import { CandAvatar, ErrorBox, Progress, Skeleton, StatusBadge, latestDate, relDate, useToast } from "./ui";

type SortKey = "recent" | "score" | "duration" | "name" | "rank";

export function ListPage() {
  const [rows, setRows] = useState<CandidateListItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [created, setCreated] = useState<CreatedCandidate | null>(null);
  const [copied, setCopied] = useState(false);

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<CandidateStatus | "all">("all");
  const [sort, setSort] = useState<SortKey>("recent");

  const [selected, setSelected] = useState<string[]>([]);
  const toast = useToast();
  const ranks = useMemo(() => rankMap(rows ?? []), [rows]);

  function toggle(id: string) {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= 4 ? s : [...s, id]));
  }

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows((await api.listCandidates()).candidates);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore imprevisto.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function create(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setCreated(null);
    setCopied(false);
    setSending(true);
    try {
      const c = await api.createCandidate(name, email);
      setCreated(c);
      setName("");
      setEmail("");
      toast.show(`Invito creato per ${c.name}.`);
      void load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Errore imprevisto.");
    } finally {
      setSending(false);
    }
  }

  async function copy() {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(created.inviteUrl);
      setCopied(true);
      toast.show("Link copiato negli appunti.");
    } catch {
      setFormError("Copia non riuscita: seleziona il link e copialo a mano.");
    }
  }

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = (rows ?? []).filter(
      (c) =>
        (statusFilter === "all" || c.status === statusFilter) &&
        (!q || c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q)),
    );
    const frac = (c: CandidateListItem) => (c.score && c.score.max > 0 ? c.score.total / c.score.max : -1);
    list = [...list];
    if (sort === "recent") list.sort((a, b) => latestDate(b).localeCompare(latestDate(a)));
    else if (sort === "score") list.sort((a, b) => frac(b) - frac(a));
    else if (sort === "rank") list.sort((a, b) => (ranks.get(a.id) ?? Infinity) - (ranks.get(b.id) ?? Infinity));
    else if (sort === "duration") list.sort((a, b) => (a.durationSec ?? Infinity) - (b.durationSec ?? Infinity));
    else list.sort((a, b) => a.name.localeCompare(b.name, "it"));
    return list;
  }, [rows, query, statusFilter, sort, ranks]);

  const open = (id: string) => navigate(`/company/candidates/${id}`);

  return (
    <div className="co-stack">
      {toast.node}

      <section className="co-card" aria-labelledby="co-h-new">
        <div className="co-row-between">
          <div>
            <h2 className="co-h2" id="co-h-new">Nuovo candidato</h2>
            {!formOpen && <p className="co-muted">Crea un invito e invia il link al candidato.</p>}
          </div>
          <button
            type="button"
            className="co-btn co-btn-primary"
            aria-expanded={formOpen}
            aria-controls="co-new-form"
            onClick={() => setFormOpen((v) => !v)}
          >
            {formOpen ? "Chiudi" : "Invita candidato"}
          </button>
        </div>
        {formOpen && (
          <form id="co-new-form" onSubmit={create} className="co-form co-form-top">
            <div className="co-form-grid">
              <label className="co-field">
                <span>Nome</span>
                <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} autoComplete="off" />
              </label>
              <label className="co-field">
                <span>Email</span>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="off" />
              </label>
            </div>
            <div>
              <button type="submit" className="co-btn co-btn-primary" disabled={sending}>
                {sending ? "Creo l'invito..." : "Crea invito"}
              </button>
            </div>
          </form>
        )}
        {formError && <p className="co-alert co-alert-err co-form-top" role="alert">{formError}</p>}
        {created && (
          <div className="co-invite co-alert-ok co-alert" role="status">
            <p>Invito creato per {created.name}. Invia questo link al candidato:</p>
            <div className="co-invite-row">
              <input readOnly value={created.inviteUrl} onFocus={(e) => e.currentTarget.select()} aria-label="Link d'invito" />
              <button type="button" className="co-btn co-btn-secondary" onClick={() => void copy()}>
                {copied ? "Copiato" : "Copia link"}
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="co-card" aria-labelledby="co-h-list">
        <div className="co-row-between">
          <h2 className="co-h2" id="co-h-list">Candidati</h2>
          <button type="button" className="co-btn co-btn-secondary" onClick={() => void load()} disabled={loading}>
            {loading ? "Aggiorno..." : "Aggiorna"}
          </button>
        </div>

        {error && <ErrorBox message={error} onRetry={() => void load()} />}

        {!rows && !error && (
          <div className="co-stack" aria-busy="true" aria-label="Caricamento">
            {Array.from({ length: 5 }, (_, i) => <Skeleton key={i} h={44} />)}
          </div>
        )}

        {rows && rows.length === 0 && (
          <div className="co-empty">
            <p className="co-lead">Nessun candidato: usa "Invita candidato" per creare il primo invito.</p>
            {!formOpen && (
              <button type="button" className="co-btn co-btn-primary" onClick={() => setFormOpen(true)}>
                Invita candidato
              </button>
            )}
          </div>
        )}

        {rows && rows.length > 0 && (
          <>
            <div className="co-toolbar">
              <label className="co-field co-grow">
                <span>Cerca</span>
                <input
                  type="search"
                  placeholder="Nome o email"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              <label className="co-field">
                <span>Stato</span>
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as CandidateStatus | "all")}>
                  <option value="all">Tutti</option>
                  {(Object.keys(STATUS_LABEL) as CandidateStatus[]).map((s) => (
                    <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                  ))}
                </select>
              </label>
              <label className="co-field">
                <span>Ordina per</span>
                <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
                  <option value="recent">Più recenti</option>
                  <option value="score">Punteggio</option>
                  <option value="rank">Posizione</option>
                  <option value="duration">Durata</option>
                  <option value="name">Nome</option>
                </select>
              </label>
            </div>
            <p className="co-caption co-count" role="status" aria-live="polite">
              {visible.length} {visible.length === 1 ? "risultato" : "risultati"} su {rows.length}
            </p>

            <div className="co-actionbar">
              <button
                type="button"
                className="co-btn co-btn-primary"
                disabled={selected.length < 2 || selected.length > 4}
                onClick={() => navigate(`/company/compare?ids=${selected.join(",")}`)}
              >
                Confronta ({selected.length})
              </button>
              <span className="co-caption">
                Spunta da 2 a 4 candidati conclusi. La posizione è un confronto con i candidati conclusi della tua azienda, non una norma generale.
              </span>
            </div>

            {visible.length === 0 ? (
              <div className="co-empty">
                <p className="co-muted">Nessun candidato corrisponde ai filtri.</p>
                <button
                  type="button"
                  className="co-btn co-btn-secondary"
                  onClick={() => { setQuery(""); setStatusFilter("all"); }}
                >
                  Azzera i filtri
                </button>
              </div>
            ) : (
              <div className="co-scroll">
                <table className="co-table co-clickable">
                  <thead>
                    <tr>
                      <th><span className="co-sr">Seleziona per confrontare</span></th>
                      <th>Candidato</th>
                      <th>Stato</th>
                      <th>Enigmi</th>
                      <th>Durata</th>
                      <th>Punteggio</th>
                      <th aria-sort={sort === "rank" ? "ascending" : "none"}>
                        <button type="button" className="co-th-btn" onClick={() => setSort("rank")} title="Ordina per posizione">Posizione</button>
                      </th>
                      <th>Data</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((c) => {
                      const f = c.score && c.score.max > 0 ? c.score.total / c.score.max : 0;
                      return (
                        <tr
                          key={c.id}
                          tabIndex={0}
                          aria-label={`Apri il dettaglio di ${c.name}`}
                          onClick={() => open(c.id)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              open(c.id);
                            }
                          }}
                        >
                          <td onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                            {isConcluded(c) && (
                              <input
                                type="checkbox"
                                className="co-check"
                                checked={selected.includes(c.id)}
                                disabled={!selected.includes(c.id) && selected.length >= 4}
                                onChange={() => toggle(c.id)}
                                aria-label={`Seleziona ${c.name} per il confronto`}
                              />
                            )}
                          </td>
                          <td>
                            <span className="co-person">
                              <CandAvatar name={c.name} />
                              <span>
                                <strong>{c.name}</strong>
                                <span className="co-caption co-block">{c.email}</span>
                              </span>
                            </span>
                          </td>
                          <td><StatusBadge status={c.status} /></td>
                          <td>
                            <span className="co-cell-bar">
                              <Progress value={c.solvedCount ?? 0} max={c.totalPuzzles} label="Enigmi risolti" />
                              <span>{c.solvedCount ?? 0}/{c.totalPuzzles}</span>
                            </span>
                          </td>
                          <td>{c.durationSec == null ? "-" : mmss(c.durationSec)}</td>
                          <td>
                            {c.score ? (
                              <span className="co-cell-bar">
                                <Progress value={c.score.total} max={c.score.max} label="Punteggio" />
                                <span>{c.score.total}/{c.score.max} ({Math.round(f * 100)}%)</span>
                              </span>
                            ) : "-"}
                          </td>
                          <td>{ranks.has(c.id) ? `${ranks.get(c.id)}°` : "-"}</td>
                          <td>{relDate(latestDate(c))}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
