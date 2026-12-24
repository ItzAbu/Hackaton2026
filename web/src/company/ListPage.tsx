import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { api } from "./api";
import { gameKey, gameName, gameOptions } from "./customGames";
import { LIST_STATUS_LABEL, inviteExpired, listStatus, mmss, shortDate, type ListStatus } from "./format";
import { MIN_BENCHMARK, isConcluded, positions } from "./benchmark";
import { InvitePanel } from "./InvitePanel";
import { PlanNotice } from "./PlanNotice";
import { RenewButton, copyText } from "./InviteCard";
import { listTable, notStarted } from "./listCsv";
import { BulkInvite, GameSelect } from "./BulkInvite";
import { ExtraTimeField } from "./ExtraTime";
import { DECISION_FILTERS, OUTCOME_LABEL, extraTimeText, matchesDecision, openRequests, openRequestsText, type DecisionFilter } from "./followUp";
import { LIST_PATH, filterSearch, readFilters, rememberList, rememberedQuery, withFilters } from "./listUrl";
import { loadSeen } from "./localstore";
import { downloadCsv, toCsv } from "./reports/csv";
import { navigate } from "./router";
import { useGames } from "./useGames";
import type { CandidateListItem, CreatedCandidate, ExtraTime } from "./types";
import { ErrorBox, Loader, Progress, StatusBadge, latestDate, useToast } from "./ui";

const SORTS = ["recent", "score", "duration", "name", "rank", "rooms"] as const;
type SortKey = (typeof SORTS)[number];

export function ListPage() {
  const [rows, setRows] = useState<CandidateListItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Dalla pagina Giochi: /company/candidates?role=<ruolo>&new=1 (o ?game=<gioco composto>) apre l'invito con il ruolo scelto.
  const params = new URLSearchParams(location.search);
  const initial = readFilters(location.search);
  const [formOpen, setFormOpen] = useState(params.has("new"));
  // Quante volte si è arrivati con ?new: ogni volta il modulo è aperto e il fuoco va sul nome
  const [asked, setAsked] = useState(params.has("new") ? 1 : 0);
  const nameRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [extraTime, setExtraTime] = useState<ExtraTime>(0);
  const { games, customGames, error: gamesError } = useGames();
  const [wantedGame, setGame] = useState(params.get("game") ?? params.get("role") ?? "sviluppatore");
  // solo giochi attivi sul server: un ruolo spento o inventato nell'indirizzo non si può scegliere
  const custom = customGames.find((g) => g.id === wantedGame);
  const role = custom?.role ?? (games?.find((g) => g.id === wantedGame) ?? games?.[0])?.id;
  const [roleFilter, setRoleFilter] = useState(initial.game ?? "all");
  const [formError, setFormError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [created, setCreated] = useState<CreatedCandidate | null>(null);

  // Filtri e ordine stanno nell'indirizzo (listUrl.ts): restano con Indietro e ricarica.
  const [query, setQuery] = useState(() => rememberedQuery(filterSearch(initial)));
  const [statusFilter, setStatusFilter] = useState<ListStatus | "all">(() => {
    const s = initial.status as ListStatus;
    return s in LIST_STATUS_LABEL ? s : "all";
  });
  const [sort, setSort] = useState<SortKey>(() => SORTS.find((s) => s === initial.sort) ?? "recent");
  const [decisionFilter, setDecisionFilter] = useState<DecisionFilter | "all">(() => {
    const d = initial.decision as DecisionFilter;
    return d in DECISION_FILTERS ? d : "all";
  });
  const [requestFilter, setRequestFilter] = useState<"open" | "all">(initial.requests === "open" ? "open" : "all");
  const [seen] = useState(loadSeen);

  const [selected, setSelected] = useState<string[]>([]);
  const toast = useToast();
  const ranks = useMemo(() => positions(rows ?? []), [rows]);

  useEffect(() => {
    if (location.pathname !== LIST_PATH) return;
    const filters = { status: statusFilter, game: roleFilter, decision: decisionFilter, requests: requestFilter, sort };
    history.replaceState(history.state, "", LIST_PATH + withFilters(location.search, filters));
    rememberList(filterSearch(filters), query);
  }, [statusFilter, roleFilter, decisionFilter, requestFilter, sort, query]);

  // "Invita candidato" del menu, premuto quando si è già in questa pagina
  useEffect(() => {
    const onNavigate = () => {
      if (location.pathname !== LIST_PATH || !new URLSearchParams(location.search).has("new")) return;
      setFormOpen(true);
      setAsked((n) => n + 1);
    };
    window.addEventListener("popstate", onNavigate);
    return () => window.removeEventListener("popstate", onNavigate);
  }, []);
  useEffect(() => {
    if (asked) nameRef.current?.focus();
  }, [asked]);

  // I selezionati restano visibili anche se i filtri nascondono le loro righe
  const picked = (rows ?? []).filter((c) => selected.includes(c.id));
  const mixedGames = new Set(picked.map(gameKey)).size > 1;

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
    if (!role) return;
    setFormError(null);
    setCreated(null);
    setSending(true);
    try {
      const c = await api.createCandidate(name, email, role, custom?.id, undefined, extraTime);
      setCreated(c);
      setName("");
      setEmail("");
      setExtraTime(0);
      toast.show(`Invito creato per ${c.name}.`);
      void load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Errore imprevisto.");
    } finally {
      setSending(false);
    }
  }

  function renewed(c: CreatedCandidate) {
    setCreated(c);
    setRows((list) => list && list.map((r) => (r.id === c.id ? { ...r, inviteUrl: c.inviteUrl, inviteExpiresAt: c.expiresAt } : r)));
  }

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = (rows ?? []).filter(
      (c) =>
        (statusFilter === "all" || listStatus(c) === statusFilter) &&
        (roleFilter === "all" || gameKey(c) === roleFilter) &&
        (decisionFilter === "all" || matchesDecision(c, decisionFilter)) &&
        (requestFilter === "all" || openRequests(c).length > 0) &&
        (!q || c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q)),
    );
    const frac = (c: CandidateListItem) => (c.score && c.score.max > 0 ? c.score.total / c.score.max : -1);
    list = [...list];
    if (sort === "recent") list.sort((a, b) => latestDate(b).localeCompare(latestDate(a)));
    else if (sort === "score") list.sort((a, b) => frac(b) - frac(a));
    else if (sort === "rooms") list.sort((a, b) => (b.roomsSolved ?? -1) - (a.roomsSolved ?? -1));
    else if (sort === "rank") list.sort((a, b) => (ranks.get(a.id)?.rank ?? 1e9) - (ranks.get(b.id)?.rank ?? 1e9));
    else if (sort === "duration") list.sort((a, b) => (a.durationSec ?? Infinity) - (b.durationSec ?? Infinity));
    else list.sort((a, b) => a.name.localeCompare(b.name, "it"));
    return list;
  }, [rows, query, statusFilter, roleFilter, decisionFilter, requestFilter, sort, ranks]);

  // giochi attivi più quelli già presenti tra i candidati (un gioco può essere stato spento dopo)
  const filterGames = gameOptions([...(games ?? []).map((g) => ({ role: g.id })), ...(rows ?? [])]);

  // un server precedente alla versione 4 non manda questi campi: niente filtri
  const v4 = (rows ?? []).some((c) => c.decision !== undefined);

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
        <PlanNotice resource="invites" refresh={rows} />
        {formOpen && (
          <form id="co-new-form" onSubmit={create} className="co-form co-form-top">
            <div className="co-form-grid">
              <label className="co-field">
                <span>Nome</span>
                <input ref={nameRef} value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} autoComplete="off" />
              </label>
              <label className="co-field">
                <span>Email</span>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="off" />
              </label>
              <GameSelect value={custom?.id ?? role ?? ""} onChange={setGame} games={games} customGames={customGames} failed={!!gamesError} />
              <ExtraTimeField value={extraTime} onChange={setExtraTime} />
            </div>
            <div>
              <button type="submit" className="co-btn co-btn-primary" disabled={sending || !role}>
                {sending ? "Creo l'invito..." : "Crea invito"}
              </button>
            </div>
          </form>
        )}
        {formOpen && gamesError && <p className="co-alert co-alert-err co-form-top" role="alert">Elenco dei giochi non caricato: {gamesError} Ricarica la pagina.</p>}
        {formError && <p className="co-alert co-alert-err co-form-top" role="alert">{formError}</p>}
        {created && <InvitePanel key={created.inviteUrl} created={created} onToast={toast.show} />}
        <BulkInvite existing={rows ?? []} games={games} customGames={customGames} gamesError={gamesError} initialGame={wantedGame} onDone={() => void load()} onToast={toast.show} />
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
          <Loader />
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
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as ListStatus | "all")}>
                  <option value="all">Tutti</option>
                  {(Object.keys(LIST_STATUS_LABEL) as ListStatus[]).map((s) => (
                    <option key={s} value={s}>{LIST_STATUS_LABEL[s]}</option>
                  ))}
                </select>
              </label>
              <label className="co-field">
                <span>Gioco</span>
                <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
                  <option value="all">Tutti</option>
                  {filterGames.map((g) => <option key={g.key} value={g.key}>{g.label}</option>)}
                </select>
              </label>
              {v4 && (
                <>
                  <label className="co-field">
                    <span>Decisione</span>
                    <select value={decisionFilter} onChange={(e) => setDecisionFilter(e.target.value as DecisionFilter | "all")}>
                      <option value="all">Tutte</option>
                      {(Object.keys(DECISION_FILTERS) as DecisionFilter[]).map((d) => <option key={d} value={d}>{DECISION_FILTERS[d]}</option>)}
                    </select>
                  </label>
                  <label className="co-field">
                    <span>Richieste</span>
                    <select value={requestFilter} onChange={(e) => setRequestFilter(e.target.value as "open" | "all")}>
                      <option value="all">Tutti i candidati</option>
                      <option value="open">Con richieste aperte</option>
                    </select>
                  </label>
                </>
              )}
              <label className="co-field">
                <span>Ordina per</span>
                <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
                  <option value="recent">Più recenti</option>
                  <option value="score">Punteggio</option>
                  <option value="rank">Posizione</option>
                  <option value="rooms">Stanze risolte</option>
                  <option value="duration">Durata</option>
                  <option value="name">Nome</option>
                </select>
              </label>
            </div>
            <p className="co-caption co-count" role="status" aria-live="polite">
              {visible.length} {visible.length === 1 ? "risultato" : "risultati"} su {rows.length}
            </p>

            {picked.length > 0 && (
              <div className="co-picked">
                <p><strong>Selezionati:</strong> {picked.map((c) => c.name).join(", ")}</p>
                <button type="button" className="co-btn co-btn-secondary" onClick={() => setSelected([])}>Deseleziona tutti</button>
              </div>
            )}
            {mixedGames && (
              <p className="co-notice co-top" role="alert">I selezionati hanno giocato a giochi diversi o con stanze diverse: punteggi e tempi non si possono confrontare.</p>
            )}

            <div className="co-actionbar">
              <button
                type="button"
                className="co-btn co-btn-primary"
                disabled={selected.length < 2 || selected.length > 4}
                onClick={() => navigate(`/company/compare?ids=${selected.join(",")}`)}
              >
                Confronta ({selected.length})
              </button>
              <button
                type="button"
                className="co-btn co-btn-secondary"
                disabled={visible.length === 0}
                onClick={() => downloadCsv("candidati.csv", toCsv(listTable(visible)))}
              >
                Scarica CSV
              </button>
              <span className="co-caption">
                Spunta da 2 a 4 candidati conclusi. La posizione confronta chi ha concluso lo stesso gioco nella tua azienda, da {MIN_BENCHMARK} candidati in su: non è una norma generale.
              </span>
            </div>

            {visible.length === 0 ? (
              <div className="co-empty">
                <p className="co-muted">Nessun candidato corrisponde ai filtri.</p>
                <button
                  type="button"
                  className="co-btn co-btn-secondary"
                  onClick={() => { setQuery(""); setStatusFilter("all"); setRoleFilter("all"); setDecisionFilter("all"); setRequestFilter("all"); }}
                >
                  Azzera i filtri
                </button>
              </div>
            ) : (
              <div className="co-scroll">
                <table className="co-table co-clickable co-list-table">
                  <thead>
                    <tr>
                      <th><span className="co-sr">Seleziona per confrontare</span></th>
                      <th scope="col">Candidato</th>
                      <th>Stato</th>
                      <th>Enigmi</th>
                      <th aria-sort={sort === "rooms" ? "descending" : "none"}>
                        <button type="button" className="co-th-btn" onClick={() => setSort("rooms")} title="Ordina per stanze risolte">Stanze risolte</button>
                      </th>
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
                              <label className="co-check-hit"><input
                                type="checkbox"
                                className="co-check"
                                checked={selected.includes(c.id)}
                                disabled={!selected.includes(c.id) && selected.length >= 4}
                                onChange={() => toggle(c.id)}
                                aria-label={`Seleziona ${c.name} per il confronto`}
                              /></label>
                            )}
                          </td>
                          <td>
                            <span className="co-person">
                              <span>
                                <strong>{c.name}</strong>
                                {isConcluded(c) && !seen.has(c.id) && <span className="co-new">nuovo</span>}
                                <span className="co-caption co-block">{c.email} · {gameName(c)}</span>
                                {openRequests(c).length > 0 && <span className="co-asks">Richiesta aperta: {openRequestsText(c).toLowerCase()}</span>}
                              </span>
                            </span>
                          </td>
                          <td data-label="Stato">
                            <StatusBadge status={c.status} endedEarly={c.endedEarly} inviteExpiresAt={c.inviteExpiresAt} />
                            {c.decision && <span className="co-caption co-block">Decisione: {OUTCOME_LABEL[c.decision].toLowerCase()}</span>}
                            {inviteExpired(c) && (
                              <span onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                                <RenewButton id={c.id} name={c.name} onRenewed={renewed} onError={toast.show} />
                              </span>
                            )}
                            {c.inviteUrl && (
                              <button
                                type="button"
                                className="co-btn co-btn-secondary co-btn-link co-noprint"
                                aria-label={`Copia il link d'invito di ${c.name}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void copyText(c.inviteUrl!).then((ok) => toast.show(ok ? "Link copiato negli appunti." : "Copia non riuscita: apri il candidato e copia il link a mano."));
                                }}
                                onKeyDown={(e) => e.stopPropagation()}
                              >
                                Copia link
                              </button>
                            )}
                          </td>
                          <td data-label="Enigmi">
                            {notStarted(c) ? "-" : (
                              <span className="co-cell-bar">
                                <Progress value={c.solvedCount ?? 0} max={c.totalPuzzles} label="Enigmi risolti" />
                                <span>{c.solvedCount ?? 0}/{c.totalPuzzles}</span>
                              </span>
                            )}
                          </td>
                          <td data-label="Stanze risolte">{notStarted(c) || c.roomsSolved == null ? "-" : `${c.roomsSolved}/${c.roomsTotal}`}</td>
                          <td data-label="Durata">{c.durationSec == null ? "-" : mmss(c.durationSec)}</td>
                          <td data-label="Punteggio">
                            {c.score ? (
                              <span className="co-cell-bar">
                                <Progress value={c.score.total} max={c.score.max} label="Punteggio" />
                                <span>{c.score.total}/{c.score.max} ({Math.round(f * 100)}%)</span>
                              </span>
                            ) : "-"}
                            {extraTimeText(c.extraTimePct) && <span className="co-caption co-block">{extraTimeText(c.extraTimePct)}</span>}
                          </td>
                          <td data-label="Posizione">{ranks.has(c.id) ? `${ranks.get(c.id)!.rank}° su ${ranks.get(c.id)!.n}` : "-"}</td>
                          <td data-label="Data">{shortDate(latestDate(c))}</td>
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
