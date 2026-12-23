import { useCallback, useEffect, useRef, useState } from "react";
import type { Answer, Room } from "../types/api";
import { ApiError, api, getToken } from "./api";
import { useHistory } from "./room-editor/history";
import type { Trial } from "./room-editor/LastStep";
import { RoomEditor } from "./room-editor/RoomEditor";
import { StartChoice } from "./room-editor/StartChoice";
import type { RoomDraft, RoomEnvironment } from "./room-editor/types";
import { useDraftCheck } from "./room-editor/useDraftCheck";
import { RoomPreview } from "./room-preview/RoomPreview";
import { Link, navigate, useLeaveGuard } from "./router";
import type { CustomRoom } from "./types";
import { ErrorBox, Loader } from "./ui";

const EMPTY: RoomDraft = { title: "", environment: "", timeLimitMin: 10, items: [] };
const editPath = (id: string) => `/company/rooms/${encodeURIComponent(id)}/edit`;
const message = (e: unknown) => (e instanceof Error ? e.message : "Errore imprevisto.");

/** Id dell'azienda collegata, letto dal token (solo per non mescolare le bozze: i permessi li controlla il server). */
function companyId(): string | null {
  try {
    const part = getToken()!.split(".")[1]!.replace(/-/g, "+").replace(/_/g, "/");
    return (JSON.parse(atob(part)) as { sub?: string }).sub ?? null;
  } catch {
    return null;
  }
}

// Accesso scaduto con modifiche aperte: la bozza aspetta qui il nuovo accesso della stessa azienda, solo in questa scheda.
const stashKey = (owner: string, id?: string) => `room-draft:${owner}:${id ?? "new"}`;
function takeStash(owner: string | null, id?: string): RoomDraft | null {
  if (!owner) return null;
  try {
    const raw = sessionStorage.getItem(stashKey(owner, id));
    sessionStorage.removeItem(stashKey(owner, id));
    return raw ? (JSON.parse(raw) as RoomDraft) : null;
  } catch {
    return null;
  }
}

interface Loaded { owner: string | null; environments: RoomEnvironment[]; room: CustomRoom | null; draft: RoomDraft; recovered: RoomDraft | null }

/** Crea (senza id) o modifica una stanza dell'azienda. */
export function RoomEditorPage({ id }: { id?: string }) {
  // Salvando, l'id può cambiare con la stessa bozza aperta: si ricarica solo se l'indirizzo cambia per altri motivi
  const [open, setOpen] = useState({ id, n: 0 });
  if (open.id !== id) setOpen({ id, n: open.n + 1 });
  const follow = useCallback((next: string) => {
    setOpen((o) => ({ ...o, id: next }));
    navigate(editPath(next), true);
  }, []);
  return <LoadedRoom key={open.n} id={id} onNewId={follow} />;
}

function LoadedRoom({ id, onNewId }: { id?: string; onNewId: (id: string) => void }) {
  const [first] = useState(id); // poi l'id lo tiene l'editor
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState<{ text: string; missing: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    Promise.all([api.roomEnvironments(), first ? api.customRoom(first) : null]).then(
      ([e, r]) => { const owner = companyId(); if (alive) setData({ owner, environments: e.environments, room: r, draft: r?.draft ?? EMPTY, recovered: takeStash(owner, first) }); },
      (e: unknown) => { if (alive) setError({ text: message(e), missing: e instanceof ApiError && e.status === 404 }); },
    );
    return () => { alive = false; };
  }, [first, attempt]);

  if (error?.missing) {
    return (
      <div className="co-card co-empty">
        <h2 className="co-h2">Stanza non disponibile</h2>
        <p className="co-muted">Questa stanza non esiste o è stata archiviata.</p>
        <Link to="/company/rooms" className="co-btn co-btn-secondary">Torna alle tue stanze</Link>
      </div>
    );
  }
  if (error) return <ErrorBox message={error.text} onRetry={() => { setError(null); setAttempt((n) => n + 1); }} />;
  if (!data) return <Loader />;
  return <Editor data={data} onNewId={onNewId} />;
}

type Outcome = { kind: "saved" | "published" } | { kind: "error"; text: string; conflict?: boolean };

function Editor({ data, onNewId }: { data: Loaded; onNewId: (id: string) => void }) {
  const [room, setRoom] = useState(data.room);
  const history = useHistory(data.recovered ?? data.draft);
  const { draft } = history;
  // stanza nuova: prima si sceglie se partire da vuota o da un modello
  const [choosing, setChoosing] = useState(!data.room && !data.recovered);
  const [trial, setTrial] = useState<Trial | null>(null);
  const tried = useRef({ start: 0, solved: new Set<string>() });
  const [savedDraft, setSavedDraft] = useState(data.draft);
  const [saving, setSaving] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [preview, setPreview] = useState<{ room: Room; draft: RoomDraft } | null>(null);
  const check = useDraftCheck(draft, api.checkCustomRoom);
  const dirty = draft !== savedDraft;

  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const roomId = room?.id;
  const sameDraft = useRef(false); // cambia solo l'indirizzo: niente domande
  const canLeave = useCallback(() => {
    if (sameDraft.current) return true;
    if (getToken()) return window.confirm("Ci sono modifiche non salvate. Vuoi uscire e perderle?");
    try { if (data.owner) sessionStorage.setItem(stashKey(data.owner, roomId), JSON.stringify(draft)); } catch { /* spazio finito o negato */ }
    return true;
  }, [draft, roomId, data.owner]);
  useLeaveGuard(dirty, canLeave);
  function follow(next: string) {
    if (!alive.current || next === roomId) return;
    sameDraft.current = true;
    onNewId(next);
    sameDraft.current = false;
  }

  /** Salva la bozza com'è ora e restituisce la stanza. */
  async function store(): Promise<CustomRoom> {
    if (room && !dirty) return room;
    const next = await (room ? api.updateCustomRoom(room.id, draft) : api.createCustomRoom(draft));
    if (!alive.current) return next;
    setSavedDraft(draft);
    setRoom(next);
    check.setProblems(draft, next.problems);
    return next;
  }

  /** Un'azione alla volta; se fallisce la bozza resta in pagina. */
  async function run(kind: "saved" | "published", action: () => Promise<CustomRoom>) {
    setSaving(true);
    setOutcome(null);
    try {
      await action();
      if (alive.current) setOutcome({ kind });
    } catch (e) {
      if (!alive.current) return;
      if (e instanceof ApiError && e.problems) check.setProblems(draft, e.problems);
      setOutcome({ kind: "error", text: message(e), conflict: e instanceof ApiError && e.status === 409 && !!room });
    } finally {
      if (alive.current) setSaving(false);
    }
  }

  const save = () => run("saved", async () => {
    const r = await store();
    follow(r.id);
    return r;
  });
  const publish = () => run("published", async () => {
    const r = await store();
    try {
      const done = await api.publishCustomRoom(r.id);
      if (alive.current) setRoom(done);
      return done;
    } finally {
      // il salvataggio è riuscito anche se la pubblicazione no
      follow(r.id);
    }
  });

  async function openPreview() {
    setOutcome(null);
    try {
      const r = await api.previewCustomRoom(draft);
      if (!alive.current) return;
      tried.current = { start: Date.now(), solved: new Set() };
      setTrial((t) => (t?.draft === draft ? t : { draft, solved: 0, total: r.puzzles.length, sec: 0 }));
      setPreview({ room: r, draft });
    } catch (e) {
      if (!alive.current) return;
      if (e instanceof ApiError && e.problems) check.setProblems(draft, e.problems);
      setOutcome({ kind: "error", text: message(e) });
    }
  }

  /** La risposta la giudica il server; intanto si segna il collaudo, solo in pagina. */
  async function tryAnswer(tested: RoomDraft, puzzleId: string, answer: Answer) {
    const result = await api.previewAnswer(tested, puzzleId, answer);
    if (result.correct) {
      const { solved, start } = tried.current;
      solved.add(puzzleId);
      const sec = Math.round((Date.now() - start) / 1000);
      setTrial((t) => (t?.draft === tested && solved.size > t.solved ? { ...t, solved: solved.size, sec } : t));
    }
    return result;
  }

  const others = {
    list: async () => (await api.customRooms()).rooms.filter((r) => r.rootId !== room?.rootId),
    draft: async (other: string) => (await api.customRoom(other)).draft,
  };

  async function openLatest() {
    try {
      const latest = (await api.customRooms()).rooms.find((r) => r.rootId === room?.rootId);
      if (alive.current) navigate(latest ? editPath(latest.id) : "/company/rooms");
    } catch (e) {
      if (alive.current) setOutcome({ kind: "error", text: message(e), conflict: true });
    }
  }

  const isPublished = room?.status === "published";
  const notice = (
    <>
      {check.error && (
        <div className="co-alert co-alert-err" role="alert">
          <p>Controllo non riuscito: {check.error} La bozza è ancora qui.</p>
          <div className="co-actions"><button type="button" className="co-btn co-btn-secondary" onClick={check.retry}>Riprova il controllo</button></div>
        </div>
      )}
      {outcome?.kind === "error" && (
        <div className="co-alert co-alert-err" role="alert">
          <p>{outcome.text} Le modifiche sono ancora in questa pagina.</p>
          {outcome.conflict && <div className="co-actions"><button type="button" className="co-btn co-btn-secondary" onClick={() => void openLatest()}>Apri la versione più recente</button></div>}
        </div>
      )}
      {outcome?.kind === "published" && !dirty && (
        <div className="co-alert co-alert-ok" role="status">
          <p>Stanza pubblicata. Ora la puoi mettere in un gioco.</p>
          <div className="co-actions">
            <Link to="/company/games/new?role=personalizzato" className="co-btn co-btn-secondary">Crea gioco</Link>
            <Link to="/company/rooms" className="co-btn co-btn-secondary">Le mie stanze</Link>
          </div>
        </div>
      )}
      {outcome?.kind === "saved" && !dirty && <p className="co-alert co-alert-ok" role="status">Bozza salvata.</p>}
      {dirty && !saving && <p className="co-caption">Ci sono modifiche non salvate.</p>}
    </>
  );

  if (choosing) {
    return <StartChoice onPick={(template) => { if (template) history.reset(structuredClone(template)); setChoosing(false); }} />;
  }

  return (
    <>
      <div className="co-stack">
        {data.recovered && <p className="co-notice" role="status">Abbiamo recuperato le modifiche che non avevi salvato prima del nuovo accesso.</p>}
        {isPublished && (
          <p className="co-notice" role="note">
            Questa è la versione {room.version}, già pubblicata. Se la modifichi e salvi nasce la bozza della versione {room.version + 1}: giochi e inviti restano con quella di adesso.
          </p>
        )}
        <RoomEditor environments={data.environments} draft={draft} problems={check.problems} notice={notice} saving={saving}
          published={isPublished && !dirty} history={history} others={others} trial={trial} onChange={history.change} onSave={() => void save()} onPublish={() => void publish()} onPreview={() => void openPreview()} />
      </div>
      {preview && (
        <RoomPreview room={preview.room} onClose={() => setPreview(null)}
          checkAnswer={(puzzleId: string, answer: Answer) => tryAnswer(preview.draft, puzzleId, answer)}
          hintsOf={(puzzleId) => hintsOf(preview.draft, puzzleId)} />
      )}
    </>
  );
}

/** Il server numera gli enigmi (-p1, -p2...) nell'ordine delle attività della bozza. */
function hintsOf(draft: RoomDraft, puzzleId: string): string[] {
  const activities = draft.items.flatMap((i) => i.activity ?? []);
  return activities[Number(/-p(\d+)$/.exec(puzzleId)?.[1]) - 1]?.hints ?? [];
}
